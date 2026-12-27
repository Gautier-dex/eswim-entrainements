/**
 * Vérifie que chaque séance tombe juste : pour chaque bloc, les mètres que le site lit dans ses lignes
 * (src/calcul.ts, ceux du mode bassin, de l'éditeur et des pourcentages par nage) égalent le volume écrit
 * du bloc ; et le total affiché de la séance égale la somme de ses blocs. Pareil pour les versions courtes.
 * Une fois déroulée pour la montre (src/derouler.ts), chaque séance doit faire les mêmes mètres.
 *
 *   npm run verifier
 *
 * À lancer avant chaque mise en ligne qui touche aux séances (public/data/) ou à la lecture des lignes
 * (src/calcul.ts). Sort en erreur, avec la liste des écarts, si une séance ne tombe pas juste. Quand une ligne
 * ne peut pas se lire (« puis redescendre de 175 à 25 »), on lui donne ses mètres à la main : champ « metres »
 * de la ligne, ou la case des mètres dans l'éditeur.
 */
import { readFileSync } from "node:fs";
import { calculerBloc, repetitionsBloc, volumeBloc } from "../src/calcul.ts";
import { derouler } from "../src/derouler.ts";
import type { Bloc, Seance } from "../src/types.ts";

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));

interface AVerifier {
  nom: string;
  distance: number;
  blocs: Bloc[];
  /** la séance entière : une version courte remplace des champs de l'originale */
  seance: Seance;
}

const originales: Record<string, Seance> = {};
const aVerifier: AVerifier[] = [];
for (const f of ["seances.json", "seances-web.json", "seances-instagram.json"]) {
  for (const s of lire(f)) {
    originales[s.id] = s;
    aVerifier.push({ nom: `${s.id} « ${s.titre} »`, distance: s.distance, blocs: s.blocs, seance: s });
  }
}
const versions = lire("versions.json") as Record<string, Record<string, { distance: number; blocs: Bloc[] }>>;
for (const [id, vs] of Object.entries(versions)) {
  for (const [v, s] of Object.entries(vs)) if (s) aVerifier.push({ nom: `${id}, version vers ${v} m`, distance: s.distance, blocs: s.blocs, seance: { ...originales[id], ...s } });
}

const ecarts: string[] = [];
let blocs = 0;
for (const s of aVerifier) {
  let total = 0;
  const avant = ecarts.length;
  for (const b of s.blocs) {
    blocs++;
    const c = calculerBloc({ ...b, repetitions: repetitionsBloc(b) });
    total += c.m;
    const ecrit = volumeBloc(b.volume);
    if (ecrit && Math.round(c.m) !== Math.round(ecrit)) {
      ecarts.push(`${s.nom}, bloc « ${b.titre} » : écrit ${b.volume}, lu ${Math.round(c.m)} m`);
    }
  }
  if (ecarts.length === avant && Math.round(total) !== Math.round(s.distance)) {
    ecarts.push(`${s.nom} : total affiché ${s.distance} m, somme des blocs ${Math.round(total)} m`);
  }
  const montre = derouler(s.seance).etapes.reduce((m, e) => m + e.fois * e.m, 0);
  if (Math.round(montre) !== Math.round(s.distance)) ecarts.push(`${s.nom} : ${Math.round(montre)} m une fois déroulée pour la montre, au lieu de ${s.distance} m`);
}

if (ecarts.length) {
  console.error(ecarts.join("\n"));
  console.error(`\n${ecarts.length} écart(s), sur ${aVerifier.length} séances et versions (${blocs} blocs).`);
  process.exit(1);
}
console.log(`Tout tombe juste : ${aVerifier.length} séances et versions, ${blocs} blocs.`);
