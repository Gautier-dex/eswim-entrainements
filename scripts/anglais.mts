/**
 * Tient à jour l'anglais des séances (public/data/en.json et en-versions.json ; voir src/anglais.ts).
 *
 *   npm run anglais                            vérifie : phrases sans anglais, nombres perdus, mots restés en français
 *   npm run anglais -- --en-ligne              pareil, avec les séances corrigées ou ajoutées sur le vrai site
 *   npm run anglais -- --manque fichier.json   écrit les phrases à traduire : { "{a} dos souple": "", … }
 *   npm run anglais -- --ajouter fichier.json  ajoute ce fichier, une fois rempli, aux dictionnaires
 *
 * Dans une phrase, {a}, {b}… sont les nombres : ils doivent tous se retrouver dans l'anglais, dans l'ordre qu'on veut.
 * Sort en erreur s'il manque des phrases des fichiers du site ou si une traduction est mauvaise.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { modele, traduire, type Dictionnaire } from "../src/anglais.ts";
import type { Bloc, Seance } from "../src/types.ts";

const SITE = "https://eswim.pages.dev";
const adresse = (f: string) => new URL(`../public/data/${f}`, import.meta.url);
const lire = (f: string) => JSON.parse(readFileSync(adresse(f), "utf8"));
const lireDico = (f: string): Dictionnaire => (existsSync(adresse(f)) ? lire(f) : {});

type Textes = { titre?: string; notes: string[]; materielTexte?: string; blocs: Bloc[] };

/** Chaque phrase d'une séance, là où la fiche la montre. */
function* phrases(s: Textes): Generator<string> {
  if (s.titre) yield s.titre;
  yield* s.notes;
  if (s.materielTexte) yield s.materielTexte;
  for (const b of s.blocs) {
    yield b.titre;
    yield b.volume;
    for (const l of b.lignes) yield l.texte;
  }
}
/** Les phrases à traduire (celles qui ont au moins un mot), avec le nombre de fois qu'elles servent. */
function modeles(seances: Iterable<Textes>): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of seances)
    for (const p of phrases(s)) {
      const { cle } = modele(p);
      if (/\p{L}/u.test(cle.replace(/\{\w\}/g, "")) && !/^(?:\{a\} × )?\{\w\}(?: \{\w\})? m$/.test(cle)) m.set(cle, (m.get(cle) ?? 0) + 1);
    }
  return m;
}

const catalogue = modeles(["seances.json", "seances-instagram.json", "seances-web.json"].flatMap((f) => lire(f) as Seance[]));
const versions = modeles(Object.values(lire("versions.json") as Record<string, Record<string, Textes>>).flatMap((v) => Object.values(v)));
const enLigne = new Map<string, number>();
if (process.argv.includes("--en-ligne")) {
  const modifs = (await (await fetch(`${SITE}/api/modifs`)).json()) as Record<string, { donnees: Textes }>;
  for (const [k, n] of modeles(Object.values(modifs).map((m) => m.donnees))) enLigne.set(k, n);
}

const en = lireDico("en.json"), enVersions = lireDico("en-versions.json");
const connue = (k: string) => k in en || k in enVersions;
const toutes = new Set([...catalogue.keys(), ...versions.keys(), ...enLigne.keys()]);
const manque = [...toutes].filter((k) => !connue(k));

const nombresDe = (s: string) => (s.match(/\{\w\}/g) ?? []).sort().join("");
/** Des mots du français des séances qui n'existent pas en anglais : s'il en reste, la traduction est incomplète. */
const FRANCAIS = /(?<!\p{L})(?:nages?|dos|brasse|pap|papillon|jambes?|bras|souples?|récup|départs?|avec|sans|puis|tours?|palmes|plaquettes|planche|tuba|éducatifs?|vite|rapides?|lente?|séries?|respirations? tous|chaque|toutes|impairs|(?<!stroke |in )pairs|allure|seuil|coulées?|virages?|du|des|les|une|et|au|aux|sur|dans|cr|br|jb|educ|spé)(?!\p{L})|[àâçéèêëîïôùûœ]/iu;
function defaut(fr: string, anglais: string): string | null {
  if (typeof anglais !== "string" || !anglais.trim()) return "vide";
  if (nombresDe(fr) !== nombresDe(anglais)) return "nombres différents";
  const reste = anglais.match(FRANCAIS);
  return reste ? `« ${reste[0]} » est resté` : null;
}

const option = (nom: string) => (process.argv.includes(nom) ? process.argv[process.argv.indexOf(nom) + 1] : undefined);

const ajouter = option("--ajouter");
if (ajouter) {
  const neuf = JSON.parse(readFileSync(ajouter, "utf8")) as Dictionnaire;
  let refusees = 0;
  for (const [fr, anglais] of Object.entries(neuf)) {
    const d = defaut(fr, anglais);
    if (d) refusees++, console.log(`  refusée (${d}) : ${fr}  →  ${anglais}`);
    // les phrases des seules versions courtes vont à part : la liste n'attend pas leur dictionnaire
    else if (versions.has(fr) && !catalogue.has(fr) && !enLigne.has(fr)) enVersions[fr] = anglais;
    else en[fr] = anglais;
  }
  // une phrase qui ne sert plus s'en va ; un dictionnaire trié change le moins possible dans git
  const ranger = (d: Dictionnaire, garder: (k: string) => boolean) => Object.fromEntries(Object.entries(d).filter(([k]) => garder(k)).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(adresse("en.json"), JSON.stringify(ranger(en, () => true), null, 0).replace(/","/g, '",\n"') + "\n");
  writeFileSync(adresse("en-versions.json"), JSON.stringify(ranger(enVersions, (k) => versions.has(k) && !(k in en)), null, 0).replace(/","/g, '",\n"') + "\n");
  console.log(`${Object.keys(neuf).length - refusees} phrases ajoutées, ${refusees} refusées.`);
  process.exit(refusees ? 1 : 0);
}

const fichier = option("--manque");
if (fichier) {
  // les plus utilisées d'abord
  const n = (k: string) => (catalogue.get(k) ?? 0) + (versions.get(k) ?? 0) + (enLigne.get(k) ?? 0);
  writeFileSync(fichier, JSON.stringify(Object.fromEntries(manque.sort((a, b) => n(b) - n(a)).map((k) => [k, ""])), null, 1));
  console.log(`${manque.length} phrases à traduire dans ${fichier}`);
  process.exit(0);
}

const mauvaises = [...Object.entries(en), ...Object.entries(enVersions)].flatMap(([fr, a]) => (defaut(fr, a) ? [`${defaut(fr, a)} : ${fr}  →  ${a}`] : []));
console.log(`${toutes.size} phrases dans les séances, ${toutes.size - manque.length} ont leur anglais.`);
for (const k of manque.slice(0, 40)) {
  // le dictionnaire n'est pas chargé ici : traduire() ne donne que ce que la page dira par morceaux
  const secours = traduire(k);
  console.log(`  sans anglais : ${k}${secours === k ? "" : `  (la page dira : ${secours})`}`);
}
if (manque.length > 40) console.log(`  … et ${manque.length - 40} autres (voir --manque)`);
for (const m of mauvaises.slice(0, 40)) console.log(`  ${m}`);
if (mauvaises.length > 40) console.log(`  … et ${mauvaises.length - 40} autres`);
process.exit(manque.length || mauvaises.length ? 1 : 0);
