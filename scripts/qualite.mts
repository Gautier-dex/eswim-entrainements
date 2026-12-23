/**
 * Relit tout le catalogue (séances et versions courtes) comme le ferait un entraîneur, et signale :
 *
 * - « nage »      : une ligne, ou un morceau de ligne, dont on ne sait pas dans quelle nage le nager
 *                   (« 6 × 75 : 25 jb, 50 nage » : jambes de quoi ? quelle nage ?) ;
 * - « affilée »   : trop de mètres d'affilée dans une nage qui use (papillon d'abord, puis brasse, dos, 4 nages, jambes) ;
 * - « alterner »  : une série entière par nage, à la suite (« 6 × 100 pap », « 6 × 100 dos », « 6 × 100 br »),
 *                   au lieu de tours qui alternent (« 5 × 350 : » puis 100 pap, 100 dos, 100 br, 50 souple) ;
 * - « lasser »    : plus d'un kilomètre d'un trait, ou de la même série, dans une seule nage, sans rien qui change ;
 * - « tours »     : « 5 × : » sans les mètres d'un tour, au lieu de « 5 × 350 : » ;
 * - « détailler » : un découpage en trois morceaux ou plus écrit sur une seule ligne, au lieu de sous-lignes ;
 * - « repos »     : des séries, mais ni repos ni départ écrit nulle part dans la séance ;
 * - « récupérer » : une version courte qui enchaîne deux séries dures, alors que l'originale mettait du souple entre les deux
 *                   (voir recuperer.mts) ;
 * - « fiche »     : une séance sans catégorie, ou un titre qui ne dit pas ce qu'on y nage (« séance du 11/09/2017 »).
 *
 *   npm run qualite                 (sort en erreur s'il reste des défauts)
 *   npm run qualite -- --liste      (tous les défauts, un par ligne)
 *   npm run qualite -- --id 190     (une seule séance)
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { calculerBloc, JAMBES, lireDansBloc, lireLigne, metresTour, NAGES_MOTS, repetitionsBloc, titreTours } from "../src/calcul.ts";
import type { Bloc } from "../src/types.ts";
import { recuperationsPerdues } from "./recuperer.mts";

export interface Defaut {
  regle: "nage" | "affilée" | "alterner" | "lasser" | "tours" | "détailler" | "repos" | "récupérer" | "fiche";
  bloc: string;
  texte: string;
}

const nagesDe = (t: string) => Object.keys(NAGES_MOTS).filter((k) => NAGES_MOTS[k].test(t));

/**
 * Ce qui dit la nage sans la nommer : un choix laissé exprès (« nage au choix », « ta meilleure nage »), l'ordre des nages,
 * « même nage » (celle d'au-dessus), ou un geste qui n'appartient à aucune (godille, nage du chien, ondulations, sauts).
 */
const NAGE_DITE =
  /au choix|sp[ée]cialit[ée]|(?:chaque|par|même|autre|1re|2e|3e|meilleure|principale|ta|sa|deux|trois|[234]) nages?|nages? (?:au choix|pr[ée]f[ée]r[ée]e|principale|de course|faible|la plus|différente)|cette nage|toutes les nages|une nage|ondul|godill|sculling|nage du chien|polo|chien|sur le dos|sur le ventre|sur le c[ôo]t[ée]|r[ée]tropédalage|ciseau|sous l['’]eau|apn[ée]e|marche|à sec|saut|water/iu;
const nageDite = (t: string) => nagesDe(t).length > 0 || NAGE_DITE.test(t);

/** Un morceau d'une distance (« 25 jb », « 50 nage »). */
interface Morceau {
  m: number;
  texte: string;
}

/** Découpe à la virgule, au « / », au « + » hors parenthèses, quand la suite commence par une distance. */
export function couper(s: string): string[] {
  const res: string[] = [];
  let prof = 0;
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") prof++;
    if (c === ")") prof--;
    const suite = s.slice(i + 1);
    const coupe = prof === 0 && (c === "," || c === "/" || c === "+" || c === ";") && /^\s*(?:puis\s+|et\s+)?(?:\d+\s*×\s*(?=\d))?\d{2,3}(?!\d|,\d)(?!\s*(?:s\b|sec|min|m\b|%|['’]))/u.test(suite) && !(c === "," && /\d/.test(s[i - 1] ?? "") && /^\d/.test(suite));
    if (coupe) {
      res.push(cur);
      cur = "";
    } else cur += c;
  }
  res.push(cur);
  return res.map((x) => x.trim().replace(/^(?:puis|et)\s+(?=\d)/u, "")).filter(Boolean);
}

export interface Decoupage {
  /** la ligne sans son découpage : « 6 × 75, départ 1'30 » */
  tete: string;
  morceaux: Morceau[];
}

/** « 6 × 75 : 25 jb, 50 nage », « 4 × 75 dos (25 jb, 25 educ, 25 nage), 15 s de récup » : la tête et les morceaux, ou null. */
export function decouper(texte: string): Decoupage | null {
  const t = texte.trim();
  const q = t.match(/^(?:(\d+)\s*[×x]\s*)?(\d{2,4})(?!\d|,\d)/u);
  if (!q) return null;
  const unite = Number(q[2]);
  const essais: [string, string, string][] = [];
  // entre parenthèses
  for (const p of t.matchAll(/\(([^()]*)\)/gu)) essais.push([t.slice(0, p.index!).trim(), p[1], t.slice(p.index! + p[0].length).trim()]);
  // après les deux-points, ou « en 50 jambes, 50 nage »
  const d = t.match(/\s:\s/u);
  if (d) essais.push([t.slice(0, d.index!).trim(), t.slice(d.index! + d[0].length), ""]);
  const en = t.match(/\sen\s(?=\d{2,3}\s)/u);
  if (en && !/\s:\s/u.test(t.slice(0, en.index!))) essais.push([t.slice(0, en.index!).trim(), t.slice(en.index! + en[0].length), ""]);
  for (const [avant, dedans, apres] of essais) {
    const parts = couper(dedans);
    const morceaux: Morceau[] = [];
    let total = 0;
    for (const p of parts) {
      const m = p.match(/^(?:(\d+)\s*×\s*)?(\d{2,4})(?!\d|,\d)(?!\s*(?:s\b|sec|min|%|['’]))/u);
      if (!m) break;
      const metres = Number(m[1] ?? 1) * Number(m[2]);
      total += metres;
      morceaux.push({ m: metres, texte: p });
    }
    if (morceaux.length === parts.length && morceaux.length >= 2 && total === unite)
      return { tete: (avant + (apres ? (/^[,;.]/.test(apres) ? "" : " ") + apres : "")).trim(), morceaux };
  }
  return null;
}

/** Les mètres d'une sous-ligne ; 0 pour une consigne. */
function metresDe(t: string): number {
  const lu = lireLigne(t);
  return lu.type === "distance" ? lu.m : 0;
}

/** Un bout de nage, dans l'ordre où on le nage. */
interface Bout {
  m: number;
  nages: string[];
  jambes: boolean;
}

const sousLignes = (b: Bloc, i: number) => {
  const res: number[] = [];
  for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > b.lignes[i].niveau; j++) res.push(j);
  return res;
};

/** Le bloc déroulé dans l'ordre où on le nage, tours et répétitions compris. */
function derouler(b: Bloc): Bout[] {
  const bouts: Bout[] = [];
  const un = (texte: string, m: number, contexte: string[], ligne = texte) => {
    let nages: string[] = [];
    let source = texte;
    for (const c of [texte, ...contexte]) {
      nages = nagesDe(c);
      source = c;
      if (nages.length || NAGE_DITE.test(c)) break;
    }
    // des ondulations sont du papillon, si aucune autre nage n'est dite
    if (!nages.length && /ondul/iu.test(texte)) nages = ["papillon"];
    // un choix laissé au nageur, ou plusieurs nages qui alternent : pas une nage imposée d'affilée
    if (/au choix|une? par nage|par nage|chaque nage/iu.test(source) || (nages.length !== 1 && /alterné|alternant|change/iu.test(source))) nages = [];
    // « jb cr / spé / cr par 25 », « impairs crawl, pairs jambes dos » ou « crawl, battements 6 temps » : pas que des jambes
    const parties = ligne.match(/\bimpairs?\b[^,;]*|\bpairs?\b[^,;]*/giu) ?? [];
    const melange =
      / \/ .*(?:\bpar (?:25|50|100)\b|nage)|puis nage|moitié nage|battements \d|bras.*\+ battements|\d jambes, \d/iu.test(ligne) ||
      (parties.length > 1 && parties.some((p) => !JAMBES.test(p) && !/ondul/iu.test(p)) && parties.some((p) => JAMBES.test(p)));
    // « 50 crawl souple, pour récupérer » dans le bloc « Jambes » n'en est pas non plus
    const herite = JAMBES.test(contexte[0] ?? "") && !(contexte.length === 1 && /nage|coul|\bet\b|\//iu.test(contexte[0])) && !/nage\b|pour récupérer/iu.test(texte);
    bouts.push({ m, nages, jambes: !melange && (JAMBES.test(ligne) || herite || (/ondul/iu.test(ligne) && nages.every((n) => n === "papillon"))) });
  };
  const parcourir = (indices: number[], contexte: string[]) => {
    if (!indices.length) return;
    const niveau = Math.min(...indices.map((i) => b.lignes[i].niveau));
    for (const i of indices) {
      const l = b.lignes[i];
      if (l.niveau !== niveau) continue;
      const sous = sousLignes(b, i);
      const lu = lireDansBloc(b, i);
      if (lu.type === "groupe" && sous.length) {
        for (let k = 0; k < lu.fois; k++) parcourir(sous, [l.texte, ...contexte]);
      } else if (lu.type === "distance" || l.metres !== undefined) {
        const m = l.metres ?? (lu.type === "distance" ? lu.m : 0);
        const q = l.texte.match(/^(\d+)\s*[×x]\s*(\d{2,4})(?!\d|,\d)/u);
        const fois = q ? Number(q[1]) : 1;
        const unite = q ? Number(q[2]) : m;
        const directes = sous.filter((j) => b.lignes[j].niveau === niveau + 1);
        const lus = directes.map((j) => metresDe(b.lignes[j].texte));
        const somme = lus.reduce((a, x) => a + x, 0);
        const d = decouper(l.texte);
        if (somme === unite) for (let k = 0; k < fois; k++) directes.forEach((j, n) => lus[n] && un(b.lignes[j].texte, lus[n], [l.texte, ...contexte]));
        else if (somme === m) directes.forEach((j, n) => lus[n] && un(b.lignes[j].texte, lus[n], [l.texte, ...contexte]));
        else if (d) for (let k = 0; k < fois; k++) for (const x of d.morceaux) un(x.texte, x.m, [d.tete, ...contexte]);
        else un([l.texte, ...sous.map((j) => b.lignes[j].texte)].join(" "), m, contexte, l.texte);
      } else if (sous.length) parcourir(sous, [l.texte, ...contexte]);
    }
  };
  for (let r = 0; r < repetitionsBloc(b); r++) parcourir(b.lignes.map((_, i) => i), [b.titre]);
  return bouts;
}

/** Mètres d'affilée à ne pas dépasser dans une même nage, sans autre nage au milieu. */
export const LIMITES: Record<string, number> = { papillon: 200, brasse: 500, dos: 600, "4 nages": 1200, jambes: 800, "jambes d'une même nage": 500 };

/** Ce qui fait passer le temps dans une longue série : l'allure, la respiration, le matériel ou la nage changent. */
const VARIE =
  /impairs?|pairs?|descendant|progressi|acc[ée]l[ée]r|n[ée]gatif|altern|croissant|\bpar (?:25|50|75|100|150|200)\b|dernier|premier|1er|2e|n°|tours?|respi|\d ?\/ ?\d|dont|chang|pyramide|[ée]chelle|\d à \d|puis/iu;
/** Au-delà, une série d'une seule nage doit proposer un changement. */
export const LONGUEUR_MONOTONE = 1000;

/** Un repos, un départ ou un enchaînement voulu : « 15 s de récup », « départ 1'45 », « sans arrêt ». */
const REPOS = /récup(?![ée]r| active)|repos|départs? (?:toutes les )?\d|sur \d+['’:]|pause|sans arrêt|enchaîn|relais|(?<!\d,)\d+ ?s(?![\p{L}])|\d['’]\d\d/iu;

/** Un titre qui n'est qu'une date ou un numéro. */
const TITRE_VIDE = /séance du \d|(?:séance|entraînement|jour|n°) ?\d+(?: \(niv\. \d\))?\s*$/iu;

/** Ce qui manque à la fiche d'une séance du catalogue : sa catégorie, un titre parlant. */
export function relireFiche(s: { titre: string; objectifs: string[] }): Defaut[] {
  const res: Defaut[] = [];
  if (!s.objectifs.some((o) => o !== "Internet" && o !== "Instagram")) res.push({ regle: "fiche", bloc: "", texte: `« ${s.titre} » n'a pas de catégorie` });
  if (TITRE_VIDE.test(s.titre)) res.push({ regle: "fiche", bloc: "", texte: `le titre « ${s.titre} » ne dit pas ce qu'on nage` });
  return res;
}

/** Les défauts d'une séance ou d'une version. */
export function relire(blocs: Bloc[]): Defaut[] {
  const res: Defaut[] = [];
  for (const b of blocs) {
    const dire = (regle: Defaut["regle"], texte: string) => res.push({ regle, bloc: b.titre, texte });
    const c = calculerBloc({ ...b, repetitions: 1 });
    const parents = (i: number) => {
      const r: string[] = [];
      for (let j = i - 1, n = b.lignes[i].niveau; j >= 0 && n > 1; j--) if (b.lignes[j].niveau < n) ((n = b.lignes[j].niveau), r.push(b.lignes[j].texte));
      return r;
    };
    // la nage
    b.lignes.forEach((l, i) => {
      const info = c.lignes[i];
      if (info.incluse || info.m <= 0 || (info.lecture?.type === "groupe" && l.metres === undefined)) return;
      const contexte = [...parents(i), b.titre].join(" ");
      const sous = sousLignes(b, i).map((j) => b.lignes[j].texte);
      const d = decouper(l.texte);
      if (d && !sous.length) {
        if (d.morceaux.length >= 3) dire("détailler", l.texte);
        if (!nageDite(d.tete) && !nageDite(contexte)) {
          const flou = d.morceaux.find((x) => !nageDite(x.texte));
          if (flou) dire("nage", `${l.texte} → « ${flou.texte} »`);
        }
      } else if (sous.length && !nageDite(l.texte) && !nageDite(contexte)) {
        const mesures = sous.filter((t) => metresDe(t) > 0);
        const flou = (mesures.length ? mesures : [sous.join(" ")]).find((t) => !nageDite(t));
        if (flou !== undefined) dire("nage", `${l.texte} → « ${flou} »`);
      } else if (!nageDite([l.texte, ...sous, contexte].join(" "))) dire("nage", l.texte);
    });
    // des tours sans leurs mètres, ou avec un nombre qui ne tombe pas juste
    b.lignes.forEach((l, i) => {
      if (!sousLignes(b, i).length || (lireLigne(l.texte).type !== "groupe" && !/^\d+\s*×\s*\d.*:\s*$/u.test(l.texte))) return;
      const juste = titreTours(l.texte, metresTour(b, i));
      if (juste !== null && juste !== l.texte) dire("tours", `${l.texte} → « ${juste} »`);
    });
    // une longue série sans rien qui change
    b.lignes.forEach((l, i) => {
      const info = c.lignes[i];
      if (info.incluse || info.lecture?.type !== "distance" || info.m <= LONGUEUR_MONOTONE || sousLignes(b, i).length) return;
      if (nagesDe(l.texte).length <= 1 && !VARIE.test(l.texte)) dire("lasser", l.texte);
    });
    // « 20 × 50, 5 par nage » : cinq fois la même nage avant de changer
    b.lignes.forEach((l, i) => {
      if (c.lignes[i].lecture?.type === "groupe") return;
      const q = l.texte.match(/^(\d+)\s*[×x]\s*(\d{2,4})(?!\d|,\d)/u);
      const n = Number(l.texte.match(/(\d+) (?:par|de chaque|dans chaque) nage/iu)?.[1] ?? 0) || Math.max(0, ...[...[l.texte, ...sousLignes(b, i).map((j) => b.lignes[j].texte)].join(", ").matchAll(/(?<![\d×x] ?)(\d+) (?:pap(?:illon)?|dos|brasse|br)(?![\p{L}])/giu)].map((x) => Number(x[1])).filter((x) => x < 25));
      if (q && n >= 3 && n < Number(q[1]) && n * Number(q[2]) >= 200) dire("alterner", l.texte);
    });
    // une série par nage
    for (let i = 0; i < b.lignes.length; ) {
      const serie = (j: number) => {
        const l = b.lignes[j];
        const q = l?.texte.match(/^(\d+)\s*[×x]\s*(\d{2,4})(?!\d|,\d)/u);
        const n = l ? nagesDe(l.texte) : [];
        return q && n.length === 1 && n[0] !== "spécialité" ? { n: Number(q[1]), u: Number(q[2]), nage: n[0], niveau: l.niveau } : null;
      };
      const a = serie(i);
      let j = i + 1;
      const lignes = [i];
      const vues = new Set(a ? [a.nage] : []);
      while (a) {
        while (j < b.lignes.length && b.lignes[j].niveau > a.niveau) j++;
        const x = serie(j);
        if (!x || x.niveau !== a.niveau || x.n !== a.n || x.u !== a.u || vues.has(x.nage)) break;
        vues.add(x.nage);
        lignes.push(j++);
      }
      if (a && lignes.length >= 2 && a.n >= 3 && a.n * a.u >= 100) dire("alterner", lignes.map((k) => b.lignes[k].texte).join(" | "));
      i = a ? Math.max(j, i + 1) : i + 1;
    }
  }
  // des séries sans aucun repos dans toute la séance
  const series = blocs.flatMap((b) => b.lignes).filter((l) => /^\d+\s*[×x]\s*\d/u.test(l.texte));
  if (series.length >= 2 && !REPOS.test(blocs.flatMap((b) => [b.titre, b.volume, ...b.lignes.map((l) => l.texte)]).join("\n"))) res.push({ regle: "repos", bloc: "", texte: series[0].texte });
  // d'affilée, sur toute la séance : un bloc de papillon peut suivre un bloc de papillon
  const bouts = blocs.flatMap((b) => derouler(b).map((x) => ({ ...x, bloc: b.titre })));
  for (const [nage, max] of Object.entries(LIMITES)) {
    let suite = 0;
    let pire = 0;
    let ou = "";
    let avant = "";
    for (const x of bouts) {
      const seule = x.nages.length === 1 ? x.nages[0] : "";
      const oui = nage.startsWith("jambes") ? x.jambes && (nage === "jambes" || seule !== "") : seule === nage;
      suite = oui ? (nage.includes("même") && seule !== avant ? 0 : suite) + x.m : 0;
      avant = seule;
      if (suite > pire) [pire, ou] = [suite, x.bloc];
    }
    if (pire > max) res.push({ regle: "affilée", bloc: ou, texte: `${pire} m ${nage.startsWith("jambes") ? `de ${nage}` : `en ${nage}`}` });
  }
  return res;
}

function principal() {
  const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));
  const args = process.argv.slice(2);
  const un = args.includes("--id") ? args[args.indexOf("--id") + 1] : null;
  const versions = lire("versions.json") as Record<string, Record<string, { blocs: Bloc[] }>>;
  const compte: Record<string, number> = {};
  const touchees = new Set<string>();
  let relues = 0;
  const liste: string[] = [];
  for (const f of ["seances.json", "seances-web.json", "seances-instagram.json"])
    for (const s of lire(f) as { id: string; titre: string; objectifs: string[]; blocs: Bloc[] }[]) {
      if (un && s.id !== un) continue;
      for (const [v, x] of [["", s], ...Object.entries(versions[s.id] ?? {})] as [string, { blocs: Bloc[] }][]) {
        relues++;
        const propres: Defaut[] = v ? recuperationsPerdues(x.blocs, s.blocs).map((d) => ({ regle: "récupérer", ...d })) : relireFiche(s);
        for (const d of [...relire(x.blocs), ...propres]) {
          compte[d.regle] = (compte[d.regle] ?? 0) + 1;
          touchees.add(s.id);
          liste.push(`${s.id}${v ? "/" + v : ""} [${d.regle}] ${d.bloc} : ${d.texte}`);
        }
      }
    }
  if (args.includes("--liste") || un) console.log(liste.join("\n"));
  if (!liste.length) return console.log(`Rien à redire : ${relues} séances et versions relues.`);
  console.error(`${liste.length} défaut(s) dans ${touchees.size} séances, sur ${relues} séances et versions relues :`, compte);
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();
