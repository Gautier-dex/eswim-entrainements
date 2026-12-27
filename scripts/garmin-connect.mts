/**
 * Essai : écrit une séance au format .json de Garmin Connect, pour l'y importer sans câble avec l'extension Chrome
 * « Share your Garmin Connect workout » (https://github.com/fulippo/share-your-garmin-workout). Le site ne s'en sert pas encore.
 * Garmin ne documente pas ce format. Les numéros viennent de projets qui l'ont relevé dans l'éditeur de Garmin Connect :
 * DynamicsNinja/garminconnect-js, pablo-albaladejo/kaiord et gabrieldonadel/swim2garmin.
 *
 *   node scripts/garmin-connect.mts 67 1000 25 dossier    la séance 67, version 1 000 m (ou « originale »), bassin de 25 m
 *   node scripts/garmin-connect.mts                       contrôle tout le catalogue, sans rien écrire
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ETAPES_MAX, metresDe, partiesDe, type Bassin, type Etape, type Noeud } from "../src/fit.ts";
import { derouler } from "../src/derouler.ts";
import type { Seance, Versions } from "../src/types.ts";

/** Une référence de Garmin : son numéro, son nom, et sa place dans la liste. */
const ref = (quoi: string, id: number, cle: string) => ({ [`${quoi}Id`]: id, [`${quoi}Key`]: cle, displayOrder: id });

const NATATION = { sportTypeId: 4, sportTypeKey: "swimming", displayOrder: 3 };
const METRE = { unitId: 1, unitKey: "meter", factor: 100 };
const SANS_CIBLE = ref("workoutTargetType", 1, "no.target");
const DISTANCE = ref("conditionType", 3, "distance"), FOIS = ref("conditionType", 7, "iterations");
const REPOS_FIXE = ref("conditionType", 8, "fixed.rest"), BOUTON_LAP = ref("conditionType", 1, "lap.button");
const REPOS = ref("stepType", 5, "rest"), REPETER = ref("stepType", 6, "repeat");
// dans l'ordre des numéros de src/fit.ts, qui sont ceux du format FIT
const ALLURES = [ref("stepType", 3, "interval"), REPOS, ref("stepType", 1, "warmup"), ref("stepType", 2, "cooldown")];
const NAGES = ([[6, "free"], [2, "backstroke"], [3, "breaststroke"], [5, "fly"], [4, "drill"], [8, "mixed"], [7, "individual_medley"]] as const).map(([id, cle]) => ref("strokeType", id, cle));
const NAGE_LIBRE = ref("strokeType", 1, "any_stroke");
const MATERIELS = ["fins", "kickboard", "paddles", "pull_buoy", "snorkel"].map((cle, i) => ref("equipmentType", i + 1, cle));
const JAMBES = ref("drillType", 1, "kick"), EDUCATIF = ref("drillType", 3, "drill");

/** Une séance pour Garmin Connect. Le numéro d'ordre court sur toutes les étapes, y compris dans les répétitions. */
function connectDe(noeuds: Noeud[], nom: string, bassin: Bassin) {
  let ordre = 0;
  const etape = (e: Etape) => ({
    type: "ExecutableStepDTO",
    stepId: null,
    stepOrder: ++ordre,
    ...(e.note && { description: e.note }),
    targetType: SANS_CIBLE,
    ...(e.type === "repos"
      ? { stepType: REPOS, endCondition: e.s ? REPOS_FIXE : BOUTON_LAP, endConditionValue: e.s || null }
      : {
          stepType: ALLURES[e.allure],
          endCondition: DISTANCE,
          endConditionValue: e.m,
          strokeType: e.nage === null ? NAGE_LIBRE : NAGES[e.nage],
          ...(e.nage === 4 && { drillType: /jambes?|jb|battements|ondulations?|planche/iu.test(e.note) ? JAMBES : EDUCATIF }),
          ...(e.materiel && { equipmentType: MATERIELS[e.materiel - 1] }),
        }),
  });
  const workoutSteps = noeuds.map((n) =>
    n.type !== "fois"
      ? etape(n)
      : {
          type: "RepeatGroupDTO", stepId: null, stepOrder: ++ordre, stepType: REPETER, numberOfIterations: n.n, smartRepeat: false,
          endCondition: FOIS, endConditionValue: n.n, skipLastRestStep: false, workoutSteps: n.etapes.map(etape),
        },
  );
  const bassinDe = { poolLength: bassin, poolLengthUnit: METRE };
  return {
    workoutName: nom, sportType: NATATION, ...bassinDe, estimatedDistanceInMeters: metresDe(noeuds),
    workoutSegments: [{ segmentOrder: 1, sportType: NATATION, ...bassinDe, workoutSteps }],
  };
}

function fichiersConnect(s: Seance, version: string, bassin: Bassin) {
  const parties = partiesDe(derouler(s), bassin), v = version === "originale" ? "" : version;
  return parties.map((noeuds, i) => {
    const partie = parties.length > 1 ? i + 1 : 0;
    const titre = `${partie ? `${partie}/${parties.length} ` : ""}${s.titre}${v && ` ${v} m`}`;
    const nom = `eswim-${s.id}${v && `-${v}m`}${bassin === 50 ? "-bassin50" : ""}${partie ? `-partie${partie}` : ""}.json`;
    return { nom, texte: JSON.stringify(connectDe(noeuds, titre, bassin), null, 1) };
  });
}

/** Relit un fichier comme Garmin le ferait et rend ses mètres. */
function controler(texte: string): number {
  const w = JSON.parse(texte), ordres: number[] = [];
  if (!w.workoutName || w.workoutSegments.length !== 1) throw new Error("séance");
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
      if ((e.description ?? "").length > 500) throw new Error("texte trop long");
      return m + (nage ? e.endConditionValue : 0);
    }, 0);
  const m = metres(w.workoutSegments[0].workoutSteps);
  if (ordres.some((o, i) => o !== i + 1) || ordres.length > ETAPES_MAX) throw new Error("ordre ou nombre d'étapes");
  if (Math.abs(m - w.estimatedDistanceInMeters) > 0.01) throw new Error("mètres annoncés");
  return m;
}

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));
const seances: Seance[] = ["seances.json", "seances-web.json", "seances-instagram.json"].flatMap(lire);
const versions: Versions = lire("versions.json");
const versionDe = (s: Seance, v: string): Seance => {
  const autre = (versions as any)[s.id]?.[v];
  if (v !== "originale" && !autre) throw new Error(`pas de version ${v} pour la séance ${s.id}`);
  return autre ? { ...s, ...autre, titre: autre.titre ?? s.titre } : s;
};

const [id, version = "originale", bassin = "25", dossier = "."] = process.argv.slice(2);
if (id) {
  const s = seances.find((x) => String(x.id) === id);
  if (!s) throw new Error(`pas de séance ${id}`);
  mkdirSync(dossier, { recursive: true });
  for (const f of fichiersConnect(versionDe(s, version), version, Number(bassin) as Bassin)) {
    writeFileSync(resolve(dossier, f.nom), f.texte);
    console.log(`${f.nom} : ${controler(f.texte)} m`);
  }
} else {
  const ecarts: string[] = [];
  let n = 0;
  for (const s of seances)
    for (const v of ["originale", ...Object.keys((versions as any)[s.id] ?? {}).filter((k) => (versions as any)[s.id][k])])
      for (const b of [25, 50] as Bassin[])
        try {
          const vue = versionDe(s, v), faits = fichiersConnect(vue, v, b), m = faits.reduce((t, f) => t + controler(f.texte), 0);
          n += faits.length;
          if (Math.round(m) !== Math.round(vue.distance)) ecarts.push(`${s.id}, ${v}, ${b} m : ${m} m au lieu de ${vue.distance}`);
        } catch (e) {
          ecarts.push(`${s.id}, ${v}, ${b} m : ${(e as Error).message}`);
        }
  console.log(ecarts.slice(0, 40).join("\n") || `Garmin Connect : ${n} fichiers .json relus, aux bons mètres.`);
  if (ecarts.length) process.exit(1);
}
