/**
 * Les séances au format .json de Garmin Connect (src/garmin-connect.ts). Contrôle tout le catalogue : chaque séance, chaque
 * version, en bassin de 25 m et de 50 m, relue étape par étape. Sort en erreur si un fichier est mauvais ou n'a pas les bons mètres.
 *
 *   node scripts/garmin-connect.mts                    contrôle, sans rien écrire (fait aussi par npm run verifier)
 *   node scripts/garmin-connect.mts --vers dossier     écrit aussi tous les fichiers, rangés par bassin et par version, avec leur liste
 *   … --en-ligne                                       avec les séances corrigées ou ajoutées par les entraîneurs sur le vrai site
 *   … --seance 67                                      cette séance seulement
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ETAPES_MAX, type Bassin } from "../src/fit.ts";
import { fichiersConnect } from "../src/garmin-connect.ts";
import type { Seance, Versions, VersionSeance } from "../src/types.ts";

const SITE = "https://eswim.pages.dev";
const option = (nom: string) => (process.argv.includes(nom) ? (process.argv[process.argv.indexOf(nom) + 1] ?? "") : "");
const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));

const seances = new Map<string, Seance>(["seances.json", "seances-web.json", "seances-instagram.json"].flatMap(lire).map((s: Seance) => [String(s.id), s]));
const versions: Versions = lire("versions.json");
if (process.argv.includes("--en-ligne")) {
  const modifs = (await (await fetch(`${SITE}/api/modifs`)).json()) as Record<string, { donnees: unknown }>;
  for (const [cle, m] of Object.entries(modifs)) {
    const [type, id, version] = cle.split(":");
    if (type === "s") seances.set(id, m.donnees as Seance);
    else if (type === "v" && (version === "2000" || version === "1000")) (versions[id] ??= {})[version] = m.donnees as VersionSeance;
  }
  console.log(`${Object.keys(modifs).length} corrections prises sur ${SITE}`);
}

/** Relit un fichier comme Garmin le ferait et rend ses mètres. */
function controler(texte: string): number {
  const w = JSON.parse(texte), ordres: number[] = [];
  if (!w.workoutName || new TextEncoder().encode(w.workoutName).length > 40 || w.workoutSegments.length !== 1) throw new Error("séance");
  const metres = (etapes: any[], dedans = false): number =>
    etapes.reduce((m, e, i) => {
      ordres.push(e.stepOrder);
      if (e.type === "RepeatGroupDTO") {
        if (dedans || !(e.numberOfIterations >= 2 && e.numberOfIterations <= 99) || !e.workoutSteps.length) throw new Error("répétition");
        return m + e.numberOfIterations * metres(e.workoutSteps, true);
      }
      for (const cle of ["stepType", "endCondition", "targetType"]) if (!e[cle]) throw new Error(`${cle} manquant`);
      const nage = e.endCondition.conditionTypeKey === "distance";
      if (nage !== !!e.strokeType || nage === (e.stepType.stepTypeKey === "rest")) throw new Error("nage ou repos");
      if (!nage && etapes[i + 1]?.stepType.stepTypeKey === "rest") throw new Error("deux repos de suite");
      if (nage && !(e.endConditionValue > 0)) throw new Error("distance");
      if ((e.strokeType?.strokeTypeKey === "drill") !== !!e.drillType || ("equipmentType" in e && !e.equipmentType)) throw new Error("éducatif ou matériel");
      return m + (nage ? e.endConditionValue : 0);
    }, 0);
  const m = metres(w.workoutSegments[0].workoutSteps);
  if (ordres.some((o, i) => o !== i + 1) || ordres.length > ETAPES_MAX) throw new Error("ordre ou nombre d'étapes");
  if (Math.abs(m - w.estimatedDistanceInMeters) > 0.01) throw new Error("mètres annoncés");
  return m;
}

const NOMS_VERSIONS = { originale: "originale", 2000: "version 2000 m", 1000: "version 1000 m" } as const;
const vers = option("--vers") && resolve(option("--vers")), seule = option("--seance");
if (vers && existsSync(vers) && readdirSync(vers).length) throw new Error(`${vers} n'est pas vide`);
if (seule && !seances.has(seule)) throw new Error(`pas de séance ${seule}`);

const ecarts: string[] = [], vus = new Set<string>(), liste = [["Numéro", "Titre", "Version", "Mètres", "Bassin", "Fichier"]];
let n = 0, vues = 0;
for (const o of seule ? [seances.get(seule)!] : seances.values())
  for (const version of ["originale", "2000", "1000"] as const) {
    const v = version === "originale" ? undefined : versions[o.id]?.[version];
    if (version !== "originale" && !v) continue;
    const s: Seance = v ? { ...o, ...v, titre: v.titre ?? o.titre } : o;
    vues++;
    for (const bassin of [25, 50] as Bassin[])
      try {
        const fichiers = fichiersConnect(s, version, bassin), dossier = `bassin de ${bassin} m/${NOMS_VERSIONS[version]}`;
        const m = fichiers.reduce((t, f) => t + controler(f.texte), 0);
        if (Math.round(m) !== Math.round(s.distance)) throw new Error(`${m} m au lieu de ${s.distance}`);
        if (vers) mkdirSync(resolve(vers, dossier), { recursive: true });
        for (const f of fichiers) {
          if (vus.has(f.nom)) throw new Error(`${f.nom} existe déjà`);
          vus.add(f.nom);
          n++;
          if (vers) writeFileSync(resolve(vers, dossier, f.nom), f.texte);
          liste.push([o.id, s.titre, NOMS_VERSIONS[version], String(f.m), `${bassin} m`, `${dossier}/${f.nom}`]);
        }
      } catch (e) {
        ecarts.push(`${o.id}, ${version}, bassin de ${bassin} m : ${(e as Error).message}`);
      }
  }
// une liste qui s'ouvre dans Excel : point-virgule entre les colonnes, et la marque UTF-8 pour les accents
if (vers) writeFileSync(resolve(vers, "LISTE.csv"), "\ufeff" + liste.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n"));
console.log(ecarts.slice(0, 40).join("\n") || `Garmin Connect : ${vues} versions de ${seule ? 1 : seances.size} séances, ${n} fichiers .json relus, aux bons mètres.`);
if (ecarts.length) process.exit(1);
