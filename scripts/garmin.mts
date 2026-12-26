/**
 * Vérifie les fichiers pour montres Garmin (src/garmin.ts) : écrit ceux de toutes les séances et de leurs versions courtes,
 * pour un bassin de 25 m et de 50 m, puis les relit octet par octet et contrôle que
 * - le fichier est entier (taille, contrôles CRC, type « entraînement », natation en bassin) ;
 * - ses mètres, répétitions comprises, égalent ceux de la séance ;
 * - la montre peut le suivre : 50 étapes au plus, pas de répétition dans une autre, jamais deux repos de suite ;
 * - son numéro n'est qu'à lui, pour qu'une séance n'en remplace pas une autre sur la montre.
 * Le catalogue est partagé entre quatre fils, pour aller plus vite.
 *
 *   npm run verifier                          (après scripts/verifier.mts)
 *   node scripts/garmin.mts --vers dossier    écrit aussi les fichiers, pour les essayer ou les relire avec un autre outil
 *   node scripts/garmin.mts --sdk chemin      les relit aussi avec le décodeur officiel (paquet npm @garmin/fitsdk,
 *                                             installé où l'on veut : chemin vers son src/index.js)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ETAPES_MAX, crc, fichiersDe, type Bassin } from "../src/garmin.ts";
import type { Seance, Versions } from "../src/types.ts";

const option = (nom: string) => (process.argv.includes(nom) ? resolve(process.argv[process.argv.indexOf(nom) + 1]) : "");
const vers = option("--vers"), sdk = option("--sdk");
const officiel = sdk ? await import(pathToFileURL(sdk).href) : null;
const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));

// ---------- Relire un fichier FIT ----------

interface Etape {
  index: number;
  duree: number;
  valeur: number;
  cible: number;
  fois: number;
  intensite: number;
}

/** Un lecteur écrit à part de l'encodeur : il suit les définitions du fichier, sans rien supposer de leur ordre. */
function relire(o: Uint8Array) {
  const vue = new DataView(o.buffer, o.byteOffset, o.byteLength), corps = vue.getUint32(4, true);
  if (o[0] !== 14 || new TextDecoder().decode(o.subarray(8, 12)) !== ".FIT") throw new Error("en-tête");
  if (o.length !== 14 + corps + 2) throw new Error("taille");
  if (vue.getUint16(12, true) !== crc(o.subarray(0, 12)) || vue.getUint16(14 + corps, true) !== crc(o.subarray(0, 14 + corps))) throw new Error("CRC");
  const definitions: Record<number, { numero: number; champs: [number, number, number][] }> = {};
  const messages: { numero: number; v: Record<number, number | string> }[] = [];
  for (let i = 14; i < 14 + corps; ) {
    const tete = o[i++];
    if (tete & 0x40) {
      const numero = vue.getUint16(i + 2, true), n = o[i + 4];
      const champs = Array.from({ length: n }, (_, k) => [o[i + 5 + 3 * k], o[i + 6 + 3 * k], o[i + 7 + 3 * k]] as [number, number, number]);
      definitions[tete & 15] = { numero, champs };
      i += 5 + 3 * n;
      continue;
    }
    const d = definitions[tete & 15], v: Record<number, number | string> = {};
    for (const [num, taille, type] of d.champs) {
      if (type === 7) {
        if (o[i + taille - 1] !== 0) throw new Error("texte sans fin");
        v[num] = new TextDecoder("utf-8", { fatal: true }).decode(o.subarray(i, i + taille - 1));
      } else v[num] = taille === 1 ? o[i] : taille === 2 ? vue.getUint16(i, true) : vue.getUint32(i, true);
      i += taille;
    }
    messages.push({ numero: d.numero, v });
  }
  return messages;
}

/** Contrôle un fichier et rend ses mètres, répétitions déroulées, et son numéro. */
function controler(o: Uint8Array, bassin: Bassin): { m: number; numero: number } {
  const [id, seance, ...reste] = relire(o);
  if (id.numero !== 0 || id.v[0] !== 5 || !id.v[3]) throw new Error("file_id");
  if (seance.numero !== 26 || seance.v[4] !== 5 || seance.v[11] !== 17 || seance.v[14] !== bassin * 100 || !seance.v[8]) throw new Error("workout");
  if (seance.v[6] !== reste.length || reste.length > ETAPES_MAX || !reste.length) throw new Error(`${reste.length} étapes`);
  const etapes: Etape[] = reste.map(({ numero, v }) => {
    if (numero !== 27) throw new Error("message inconnu");
    return { index: v[254] as number, duree: v[1] as number, valeur: v[2] as number, cible: v[3] as number, fois: v[4] as number, intensite: v[7] as number };
  });
  const repos = (e?: Etape) => e?.intensite === 1;
  // où commence la répétition que chaque étape de répétition referme
  const libre = new Set(etapes.map((e) => e.index));
  let cm = 0;
  const deroule: Etape[] = [];
  etapes.forEach((e, i) => {
    if (e.index !== i) throw new Error("numéros des étapes");
    if (e.duree !== 6) {
      if (e.duree === 1) cm += e.valeur;
      deroule.push(e);
      return;
    }
    if (e.valeur >= i || e.fois < 2 || e.fois > 99) throw new Error("répétition");
    const tour = etapes.slice(e.valeur, i);
    if (tour.some((x) => x.duree === 6 || !libre.delete(x.index))) throw new Error("répétition dans une répétition");
    for (let k = 1; k < e.fois; k++) {
      cm += tour.reduce((s, x) => s + (x.duree === 1 ? x.valeur : 0), 0);
      deroule.push(...tour);
    }
  });
  if (deroule.some((e, i) => repos(e) && repos(deroule[i + 1]))) throw new Error("deux repos de suite");
  if (repos(deroule[0])) throw new Error("commence par un repos");
  return { m: cm / 100, numero: id.v[3] as number };
}

/** Le même compte, avec le décodeur de Garmin. */
function controlerOfficiel(o: Uint8Array): number {
  const { Decoder, Stream } = officiel, flux = Stream.fromByteArray(o), d = new Decoder(flux);
  if (!d.isFIT() || !d.checkIntegrity()) throw new Error("décodeur officiel : fichier refusé");
  const { messages, errors } = d.read();
  if (errors.length) throw new Error(`décodeur officiel : ${errors[0]}`);
  const [w] = messages.workoutMesgs, pas = messages.workoutStepMesgs;
  if (messages.fileIdMesgs[0].type !== "workout" || w.sport !== "swimming" || w.subSport !== "lapSwimming" || w.numValidSteps !== pas.length) throw new Error("décodeur officiel : workout");
  let m = 0;
  pas.forEach((e: any, i: number) => {
    if (e.durationType === "distance") m += e.durationDistance;
    if (e.durationType === "repeatUntilStepsCmplt")
      for (const x of pas.slice(e.durationStep, i)) if (x.durationType === "distance") m += x.durationDistance * (e.repeatSteps - 1);
  });
  return m;
}

// ---------- Tout le catalogue ----------

const originales: Record<string, Seance> = {};
const aVerifier: { version: string; seance: Seance }[] = [];
for (const f of ["seances.json", "seances-web.json", "seances-instagram.json"])
  for (const s of lire(f) as Seance[]) (originales[s.id] = s), aVerifier.push({ version: "originale", seance: s });
for (const [id, vs] of Object.entries(lire("versions.json") as Versions))
  for (const [version, v] of Object.entries(vs)) if (v) aVerifier.push({ version, seance: { ...originales[id], ...v, titre: v.titre ?? originales[id].titre } });

interface Bilan {
  ecarts: string[];
  numeros: number[];
  coupees: number;
  plusLong: number;
}

/** Une part du catalogue : une séance sur `fils`, à partir de la `fil`-ième. */
function verifier(fil: number, fils: number, quand: number): Bilan {
  const b: Bilan = { ecarts: [], numeros: [], coupees: 0, plusLong: 0 };
  for (let i = fil; i < aVerifier.length; i += fils) {
    const { version, seance } = aVerifier[i];
    for (const bassin of [25, 50] as Bassin[]) {
      const nom = `${seance.id} « ${seance.titre} », ${version}, bassin de ${bassin} m`;
      try {
        const faits = fichiersDe(seance, version, bassin, quand);
        if (faits.length > 1 && bassin === 25) b.coupees++;
        let m = 0, mOfficiel = 0;
        for (const f of faits) {
          const lu = controler(f.octets, bassin);
          m += lu.m;
          b.numeros.push(lu.numero);
          b.plusLong = Math.max(b.plusLong, f.octets.length);
          if (officiel) mOfficiel += controlerOfficiel(f.octets);
          if (vers) writeFileSync(resolve(vers, f.nom), f.octets);
        }
        if (Math.round(m) !== Math.round(seance.distance)) b.ecarts.push(`${nom} : ${m} m dans le fichier, au lieu de ${seance.distance} m`);
        if (officiel && Math.abs(m - mOfficiel) > 0.01) b.ecarts.push(`${nom} : ${mOfficiel} m avec le décodeur officiel, ${m} m ici`);
      } catch (e) {
        b.ecarts.push(`${nom} : ${(e as Error).message}`);
      }
    }
  }
  return b;
}

if (!isMainThread) parentPort!.postMessage(verifier(workerData.fil, workerData.fils, workerData.quand));
else {
  if (vers) mkdirSync(vers, { recursive: true });
  const fils = Math.min(4, availableParallelism()), quand = Date.now();
  const bilans = await Promise.all(
    Array.from({ length: fils }, (_, fil) =>
      new Promise<Bilan>((oui, non) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { fil, fils, quand }, argv: process.argv.slice(2) });
        w.once("message", oui).once("error", non).once("exit", (code) => non(new Error(`un fil s'est arrêté (${code})`)));
      }),
    ),
  );
  const ecarts = bilans.flatMap((b) => b.ecarts), numeros = bilans.flatMap((b) => b.numeros);
  const pareils = numeros.length - new Set(numeros).size;
  if (pareils) ecarts.push(`${pareils} fichier(s) avec le numéro d'un autre`);
  if (ecarts.length) {
    console.error(ecarts.slice(0, 40).join("\n"));
    console.error(`\n${ecarts.length} écart(s) dans les fichiers Garmin.`);
    process.exit(1);
  }
  const coupees = bilans.reduce((n, b) => n + b.coupees, 0), plusLong = Math.max(...bilans.map((b) => b.plusLong));
  console.log(
    `Montres Garmin : ${numeros.length} fichiers relus${officiel ? ", aussi avec le décodeur officiel" : ""}, aux bons mètres (${aVerifier.length} séances et versions, bassins de 25 et 50 m ; ${coupees} en plusieurs parties ; ${plusLong} octets au plus).`,
  );
}
