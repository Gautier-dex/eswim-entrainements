/**
 * Une séance pour une montre Garmin : un fichier d'entraînement au format FIT, le même partout.
 * Le serveur le fabrique pour l'appli de la montre (functions/_lib/garmin.ts), et la fenêtre « Montre Garmin » part des mêmes
 * étapes pour son fichier .json (garmin-connect.ts) : ici, rien qui touche à la page. `npm run verifier` (scripts/garmin.mts) écrit et relit tout le catalogue.
 *
 * Ce que la montre impose, et ce qu'on en fait :
 * - 50 étapes au plus par entraînement (la limite de Garmin Connect ; une répétition en est une) : une séance plus longue
 *   est resserrée, puis coupée en plusieurs fichiers ;
 * - pas de répétition dans une répétition (mal suivies par des montres) : les tours qui en contiennent sont écrits en entier ;
 * - les longueurs se comptent avec les bras : les jambes et la godille sont des « éducatifs », finis avec le bouton LAP ;
 * - jamais deux repos de suite, que certaines montres suivent mal.
 */
import { MATERIEL_MOTS, NAGES_MOTS } from "./calcul.ts";
import { derouler, type EtapeMontre, type SeanceMontre } from "./derouler.ts";
import type { Seance } from "./types.ts";

export type Bassin = 25 | 50;
export const ETAPES_MAX = 50;
/** Longueur des textes, en octets : un champ FIT en tient 254. */
const NOM_MAX = 40, NOM_ETAPE_MAX = 24, NOTE_MAX = 200;

// ---------- De la séance aux étapes de la montre ----------

/** Une étape : des mètres à nager, ou un repos (`s` secondes ; 0 : jusqu'au bouton LAP). */
export type Etape =
  | { type: "nage"; bloc: number; m: number; nage: number | null; allure: number; materiel: number; nom: string; note: string }
  | { type: "repos"; bloc: number; s: number; note: string };
export type Noeud = Etape | { type: "fois"; n: number; etapes: Etape[] };

export interface Fichier {
  nom: string;
  m: number;
  /** étapes au sens de Garmin, répétitions comprises */
  etapes: number;
  octets: Uint8Array<ArrayBuffer>;
}

// les numéros viennent du profil FIT de Garmin (swim_stroke, workout_equipment, intensity)
const NAGE: Record<string, number> = { crawl: 0, dos: 1, brasse: 2, pap: 3 };
const EDUCATIF = 4, NAGES_MELEES = 5, QUATRE_NAGES = 6;
const MATERIEL: [string, number][] = [["Palmes", 1], ["Plaquettes", 3], ["Pull-buoy", 4], ["Tuba", 5], ["Planche", 2]];
const ACTIF = 0, REPOS = 1, ECHAUFFEMENT = 2, RETOUR_AU_CALME = 3;

const joindre = (...t: string[]) => t.filter(Boolean).join(", ");
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Remet d'aplomb les phrases que le déroulé a coupées : « départs serrés, 10 à », « en 12, 5 m », « pap, / dos », « ême nage ». */
const nettoyer = (t: string) =>
  t.replace(/\s+/gu, " ").replace(/^ême(?= )/u, "même")
    .replace(/(?<!\d)(\d{1,2}), 5 m(?!\p{L})/gu, "$1,5 m")
    .replace(/,?\s*\d+\s*(?:à|ou|puis|-)\s*(?=,|$)/gu, "")
    .replace(/, (?=après chaque)/gu, ", repos ")
    .replace(/, (?=[/(])/gu, " ")
    .replace(/[\s,;:]+$/u, "").trim();

/** Ce qui se nage sans les bras : « jambes dos », « ondulations », « godille », mais pas « 6 ondulations à chaque mur ». */
const SANS_BRAS = /(?<![\p{L}\d])(?:jambes?|jb|battements|ondulations?|godilles?|sculling|planche)(?![\p{L}\d])/iu;
const COMPTE = /(?<!\d)(?:\d|1[0-4])\s+(?:jambes?|battements|ondulations?|godilles?)|(?:avec|sans)\s+(?:battements|jambes|planche)/giu;
/** « 25 jb, 25 nage », « nage / jb par 25 » : une partie de la distance. */
const PARTIE = /(?<!\d)(?:1[5-9]|[2-9]\d|\d{3})\s+(?:m\s+)?(?:de\s+)?(?:jambes?|jb|battements|ondulations?|godille)|(?:jambes?|jb|godille)\s*\/|\/\s*(?:jambes?|jb|godille)/iu;
const sansBras = (titre: string, suite: string) => {
  // une seule remise en forme : « jambes crawl avec planche » reste des jambes, « bras, avec battements » n'en est pas
  const debut = (titre || suite.split(/[,(:]/u)[0]).replace(COMPTE, (x) => (/planche/iu.test(x) && !/^sans/iu.test(x) ? "planche" : ""));
  return SANS_BRAS.test(debut) || PARTIE.test(suite);
};

const nagesCitees = (t: string) => Object.keys(NAGES_MOTS).filter((k) => NAGES_MOTS[k].test(t));

/** Le type de nage pour la montre ; null quand la séance le laisse libre. */
function typeDeNage(nage: string, titre: string, suite: string, m: number, bassin: Bassin): number | null {
  if (sansBras(titre, suite)) return EDUCATIF;
  const citees = nagesCitees(nagesCitees(titre).length ? titre : joindre(titre, suite));
  if (nage in NAGE) return citees.length > 1 ? NAGES_MELEES : NAGE[nage];
  if (nage !== "4n") return null;
  if (citees.length === 1 && citees[0] === "4 nages") return m % (4 * bassin) === 0 ? QUATRE_NAGES : NAGES_MELEES;
  // « ta spécialité » : au nageur de choisir
  return citees.length === 1 && citees[0] === "spécialité" ? null : NAGES_MELEES;
}

function materielDe(t: string) {
  const avec = t.replace(/sans\s+(?:les?\s+)?\p{L}+(?:\s*(?:,|ni|et)\s*(?:palmes|plaquettes|pull(?:-buoy)?|tuba|planche))*/giu, "");
  return MATERIEL.find(([k]) => MATERIEL_MOTS[k].test(avec))?.[1] ?? 0;
}

/** Les nages d'une répétition, regroupées pour que chacune finisse au mur : la montre ne compte que des longueurs entières. */
function nagesDe(e: EtapeMontre, titreBloc: string, allure: number, bassin: Bassin): Etape[] {
  const enJambes = sansBras(e.titre, "");
  const nage = (m: number, cle: string, titre: string, suite: string, texte: string): Etape => {
    const note = majuscule(nettoyer(texte));
    const type = enJambes && !/\b(?:nage|bras)\b|complet/iu.test(titre) ? EDUCATIF : typeDeNage(cle, titre, suite, m, bassin);
    // « 100 crawl » : la montre le dit déjà
    const evident = type !== null && /^(?:crawl|dos|brasse|pap(?:illon)?|4 nages)$/iu.test(note);
    return {
      type: "nage", bloc: e.bloc, m, nage: type, allure, materiel: materielDe(note) || materielDe(titreBloc),
      nom: evident || /^\d/u.test(titre) ? "" : majuscule(nettoyer(titre)), note: evident ? "" : note,
    };
  };
  if (!e.parts.length) return [nage(e.m, e.nage, e.titre, e.consigne, joindre(e.titre, e.consigne))];

  const morceaux: EtapeMontre["parts"][] = [[]];
  for (const p of e.parts) {
    morceaux.at(-1)!.push(p);
    if (morceaux.at(-1)!.reduce((s, x) => s + x.m, 0) % bassin === 0) morceaux.push([]);
  }
  // un reste qui ne finit pas au mur : toute la répétition d'un coup
  const groupes = morceaux.at(-1)!.length ? [e.parts] : morceaux.slice(0, -1);
  return groupes.map((g, i) => {
    const m = g.reduce((s, p) => s + p.m, 0), suite = i ? "" : e.consigne;
    if (g.length === 1) {
      const titre = g[0].titre || e.titre;
      return nage(m, g[0].nage || e.nage, titre, "", joindre(titre, titre.toLowerCase().includes(e.titre.toLowerCase()) ? "" : e.titre, suite));
    }
    const detail = g.map((p) => `${String(p.m).replace(".", ",")} ${p.titre}`.trim()).join(", ");
    const nages = [...new Set(g.map((p) => p.nage))];
    return nage(m, nages.length === 1 ? nages[0] || e.nage : "4n", e.titre, detail, joindre(e.titre, detail, suite));
  });
}

/** « Nage du tour : 1er crawl… », « 1'00 de récup entre les tours » : une remarque sur les séries, pas une chose à faire. */
const REMARQUE = /\btours?\b|entre chaque|encha[iî]ne/iu;
const A_FAIRE = /non compt|\bsauts?\b/iu;

/** « 8 × 50 » ; Garmin ne répète pas plus de 99 fois. */
const fois = (n: number, etapes: Etape[]): Noeud[] =>
  n === 1 ? etapes : n > 99 ? [...fois(99, etapes), ...fois(n - 99, etapes)] : [{ type: "fois", n, etapes }];

/** La séance, étape par étape, avec ses séries en répétitions. */
function noeudsDe(s: SeanceMontre, bassin: Bassin): Noeud[] {
  const res: Noeud[] = [];
  const etapes = s.etapes.map((e) => ({ ...e }));
  const nagees = etapes.map((e) => e.m > 0), premiere = nagees.indexOf(true), derniere = nagees.lastIndexOf(true);
  // Les consignes sans mètres. Avant et après la nage, et les simples remarques : dans le texte de la nage voisine.
  // Au milieu (sauts, virages, gainage) : un repos qui dure jusqu'au bouton LAP.
  etapes.forEach((e, i) => {
    if (e.m || premiere < 0) return;
    const remarque = REMARQUE.test(e.consigne) && !A_FAIRE.test(e.consigne);
    if (i > premiere && i < derniere && !remarque) return;
    const voisine = i > derniere ? etapes[derniere] : etapes.slice(i).find((x) => x.m)!;
    voisine.consigne = i > derniere ? joindre(voisine.consigne, `après : ${e.consigne}`) : joindre(voisine.consigne, e.consigne);
    e.consigne = "";
  });
  const suite = etapes.filter((e) => e.m || e.consigne);

  suite.forEach((e, i) => {
    if (!e.m) {
      const avant = res.at(-1);
      if (avant?.type === "repos") avant.note = joindre(avant.note, e.consigne);
      else res.push({ type: "repos", bloc: e.bloc, s: 0, note: majuscule(nettoyer(e.consigne)) });
      return;
    }
    const titre = s.blocs[e.bloc]?.titre ?? "";
    const allure = /[ée]chauffement/iu.test(titre) ? ECHAUFFEMENT : /retour au calme|r[ée]cup[ée]ration/iu.test(titre) ? RETOUR_AU_CALME : ACTIF;
    const nages = nagesDe(e, titre, allure, bassin);
    const repos = (sec: number): Etape[] => (sec ? [{ type: "repos", bloc: e.bloc, s: sec, note: "" }] : []);
    const fin = i === suite.length - 1;
    // devant une consigne au bord du bassin, le repos est déjà dedans
    const apres = suite[i + 1] && !suite[i + 1].m ? 0 : (e.apres ?? e.repos);
    if (e.fois === 1) res.push(...nages, ...repos(fin ? 0 : apres));
    else if (!e.repos || apres === e.repos || fin) res.push(...fois(e.fois, [...nages, ...repos(e.repos)]), ...repos(e.repos || fin ? 0 : apres));
    else {
      // un autre repos après la dernière : elle s'écrit à part, et le dit
      res.push(...fois(e.fois - 1, [...nages, ...repos(e.repos)]));
      res.push(...nages.map((x, k) => (k || x.type !== "nage" ? x : { ...x, note: joindre(`${e.fois}e et dernière`, x.note) })), ...repos(apres));
    }
  });
  return res;
}

const taille = (n: Noeud) => (n.type === "fois" ? n.etapes.length + 1 : 1);
export const compter = (n: Noeud[]) => n.reduce((s, x) => s + taille(x), 0);
export const metresDe = (n: Noeud[]): number => n.reduce((s, x) => s + (x.type === "fois" ? x.n * metresDe(x.etapes) : x.type === "nage" ? x.m : 0), 0);

/** « 5 × (200, 100) » écrit cinq fois de suite → une répétition, quand le tour n'en contient pas déjà. */
function regrouper(noeuds: Noeud[]): Noeud[] {
  const cles = noeuds.map((n) => JSON.stringify(n));
  const res: Noeud[] = [];
  for (let i = 0; i < noeuds.length; ) {
    let mieux = { gain: 0, p: 1, k: 1 };
    for (let p = 1; i + 2 * p <= noeuds.length && noeuds[i + p - 1].type !== "fois"; p++) {
      let k = 1;
      while (i + (k + 1) * p <= noeuds.length && k < 99 && cles.slice(i, i + p).every((c, j) => c === cles[i + k * p + j])) k++;
      const gain = k * p - p - 1;
      if (k > 1 && gain > mieux.gain) mieux = { gain, p, k };
    }
    const { p, k } = mieux;
    if (k > 1) res.push({ type: "fois", n: k, etapes: noeuds.slice(i, i + p) as Etape[] });
    else res.push(noeuds[i]);
    i += p * k;
  }
  return res;
}

/** Trop d'étapes : tout est écrit en entier, puis on cherche les répétitions qui en laissent le moins. */
function resserrer(noeuds: Noeud[]): Noeud[] {
  const plat = noeuds.flatMap((n) => (n.type === "fois" ? Array.from({ length: n.n }, () => n.etapes).flat() : [n]));
  const cles = plat.map((n) => JSON.stringify(n));
  const n = plat.length;
  const cout: number[] = Array(n + 1).fill(Infinity), choix: [number, number][] = Array(n + 1);
  cout[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    (cout[i] = 1 + cout[i + 1]), (choix[i] = [1, 1]);
    for (let p = 1; i + 2 * p <= n && p + 1 < cout[i]; p++) {
      for (let k = 2; i + k * p <= n && k <= 99; k++) {
        let pareil = true;
        for (let j = 0; j < p && pareil; j++) pareil = cles[i + j] === cles[i + (k - 1) * p + j];
        if (!pareil) break;
        const c = p + 1 + cout[i + k * p];
        if (c < cout[i]) (cout[i] = c), (choix[i] = [p, k]);
      }
    }
  }
  const res: Noeud[] = [];
  for (let i = 0; i < n; ) {
    const [p, k] = choix[i];
    if (k > 1) res.push({ type: "fois", n: k, etapes: plat.slice(i, i + p) });
    else res.push(plat[i]);
    i += p * k;
  }
  return res;
}

const premiereDe = (n: Noeud) => (n.type === "fois" ? n.etapes[0] : n);

/** Coupe une séance encore trop longue : entre deux blocs quand c'est possible, jamais dans une répétition. */
function couper(noeuds: Noeud[]): Noeud[][] {
  // un entraînement ne commence ni ne finit par un repos
  const nagees = noeuds.map((x) => x.type !== "repos");
  noeuds = noeuds.slice(nagees.indexOf(true), nagees.lastIndexOf(true) + 1);
  if (compter(noeuds) <= ETAPES_MAX) return [noeuds];
  let ou = 0, entreBlocs = 0, vu = 0;
  noeuds.forEach((n, i) => {
    if (i && vu <= ETAPES_MAX) {
      ou = i;
      if (premiereDe(n).bloc !== premiereDe(noeuds[i - 1]).bloc) entreBlocs = i;
    }
    vu += taille(n);
  });
  const la = entreBlocs || ou;
  return [...couper(noeuds.slice(0, la)), ...couper(noeuds.slice(la))];
}

/** Les étapes de la séance, dans un fichier ou plusieurs. */
export function partiesDe(s: SeanceMontre, bassin: Bassin): Noeud[][] {
  const claire = regrouper(noeudsDe(s, bassin));
  if (compter(claire) <= ETAPES_MAX) return [claire];
  const courte = resserrer(claire);
  return couper(compter(courte) < compter(claire) ? courte : claire);
}

// ---------- Le fichier FIT ----------

/** Types de base du format FIT. */
const ENUM = 0x00, TEXTE = 0x07, U16 = 0x84, U32 = 0x86, U32Z = 0x8c;
const OCTETS: Record<number, number> = { [ENUM]: 1, [U16]: 2, [U32]: 4, [U32Z]: 4 };
type Champ = [numero: number, type: number, valeur: number | string];

/** Le FIT compte les secondes depuis le 31 décembre 1989. */
const EPOQUE_FIT = 631065600;
/** Durées (0 temps, 1 distance, 5 ouverte, 6 répétition) et cibles (2 aucune, 11 type de nage). */
const TEMPS = 0, DISTANCE = 1, OUVERTE = 5, REPETER = 6, SANS_CIBLE = 2, TYPE_DE_NAGE = 11;

/** Les montres n'ont pas tous les caractères : on reste dans ceux des langues d'Europe de l'Ouest. */
const lisible = (t: string) =>
  t.replace(/[’‘]/gu, "'").replace(/[“”]/gu, '"').replace(/…/gu, "...").replace(/[–—−]/gu, "-").replace(/→/gu, "->").replace(/≈/gu, "env. ")
    .replace(/œ/gu, "oe").replace(/Œ/gu, "OE").replace(/[\s\u00a0\u202f]+/gu, " ").replace(/[^\x20-\x7e\u00a1-\u00ff]/gu, "").trim();

const encodeur = new TextEncoder();
/** Coupe un texte à `max` octets, après un mot entier. */
export function tenir(texte: string, max: number) {
  const t = lisible(texte);
  if (encodeur.encode(t).length <= max) return t;
  let court = t;
  while (encodeur.encode(court).length > max - 3) court = court.slice(0, -1);
  const mot = court.lastIndexOf(" ");
  return (mot > court.length / 2 ? court.slice(0, mot) : court).replace(/[\s,;:(]+$/u, "") + "...";
}

/** Le contrôle de 16 bits du format FIT (CRC-16, polynôme 0xA001). */
export function crc(octets: Uint8Array) {
  let c = 0;
  for (const o of octets) {
    c ^= o;
    for (let i = 0; i < 8; i++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1;
  }
  return c;
}

/** Un numéro tiré d'un texte, toujours le même, jamais zéro (FNV-1a, 32 bits). */
const numeroDe = (t: string) => encodeur.encode(t).reduce((h, o) => Math.imul(h ^ o, 0x01000193) >>> 0, 0x811c9dc5) || 1;

/** Un message : sa définition (les champs et leur taille), puis ses valeurs, l'octet le plus faible d'abord. */
function message(local: number, numero: number, champs: Champ[]): number[] {
  const valeurs: number[] = [], definition = [0x40 | local, 0, 0, numero & 255, numero >> 8, champs.length];
  for (const [n, type, v] of champs) {
    const avant = valeurs.length;
    if (typeof v === "string") valeurs.push(...encodeur.encode(v), 0);
    else for (let i = 0; i < OCTETS[type]; i++) valeurs.push(Math.floor(v / 256 ** i) & 255);
    definition.push(n, valeurs.length - avant, type);
  }
  return [...definition, local, ...valeurs];
}

/** Les étapes à plat : dans le FIT, une répétition vient après ses étapes, et dit d'où elle repart. */
function messagesEtapes(noeuds: Noeud[]): number[][] {
  const res: number[][] = [];
  const ajouter = (champs: Champ[]) => res.push(message(2, 27, [[254, U16, res.length], ...champs]));
  const etape = (e: Etape) => {
    const nom = e.type === "nage" ? tenir(e.nom, NOM_ETAPE_MAX) : "", note = tenir(e.note, NOTE_MAX);
    const duree: Champ[] = e.type === "nage" ? [[1, ENUM, DISTANCE], [2, U32, Math.round(e.m * 100)]] : e.s ? [[1, ENUM, TEMPS], [2, U32, e.s * 1000]] : [[1, ENUM, OUVERTE], [2, U32, 0]];
    const cible: Champ[] = e.type === "nage" && e.nage !== null ? [[3, ENUM, TYPE_DE_NAGE], [4, U32, e.nage]] : [[3, ENUM, SANS_CIBLE], [4, U32, 0]];
    ajouter([
      ...(nom ? [[0, TEXTE, nom] as Champ] : []), ...duree, ...cible, [5, U32, 0], [6, U32, 0],
      [7, ENUM, e.type === "nage" ? e.allure : REPOS],
      ...(note ? [[8, TEXTE, note] as Champ] : []),
      ...(e.type === "nage" && e.materiel ? [[9, ENUM, e.materiel] as Champ] : []),
    ]);
  };
  for (const n of noeuds) {
    if (n.type !== "fois") etape(n);
    else {
      const depart = res.length;
      n.etapes.forEach(etape);
      ajouter([[1, ENUM, REPETER], [2, U32, depart], [3, ENUM, SANS_CIBLE], [4, U32, n.n]]);
    }
  }
  return res;
}

/** Un entraînement de natation en bassin. `serie` : son numéro à lui, pour qu'un autre ne prenne pas sa place. */
export function encoder(noeuds: Noeud[], nom: string, bassin: Bassin, serie: number, quand: number): Uint8Array<ArrayBuffer> {
  const etapes = messagesEtapes(noeuds);
  const corps = [
    // file_id : un entraînement (5), d'un fabricant « en développement » (255)
    ...message(0, 0, [[0, ENUM, 5], [1, U16, 255], [2, U16, 0], [3, U32Z, serie], [4, U32, Math.floor(quand / 1000) - EPOQUE_FIT]]),
    // workout : natation (5) en bassin (17), et la longueur du bassin en centimètres, affichée en mètres
    ...message(1, 26, [[4, ENUM, 5], [6, U16, etapes.length], [8, TEXTE, nom], [11, ENUM, 17], [14, U16, bassin * 100], [15, ENUM, 0]]),
    ...etapes.flat(),
  ];
  const octets = new Uint8Array(14 + corps.length + 2), vue = new DataView(octets.buffer);
  // en-tête : sa taille, le protocole 1.0, la version du profil, la taille du corps, « .FIT »
  octets.set([14, 0x10]);
  vue.setUint16(2, 2140, true);
  vue.setUint32(4, corps.length, true);
  octets.set(encodeur.encode(".FIT"), 8);
  vue.setUint16(12, crc(octets.subarray(0, 12)), true);
  octets.set(corps, 14);
  vue.setUint16(14 + corps.length, crc(octets.subarray(0, 14 + corps.length)), true);
  return octets;
}

/** Les fichiers d'une séance (un seul, sauf pour les plus longues). `version` : "originale", "2000" ou "1000". */
export const fichiersDe = (s: Seance, version: string, bassin: Bassin, quand = Date.now()) =>
  fichiersMontre(derouler(s, version === "originale" ? String(s.id) : `${s.id}:${version}`), bassin, quand);

/** Pareil, pour une séance déjà déroulée : c'est ainsi que le serveur garde celles des montres. */
export function fichiersMontre(s: SeanceMontre, bassin: Bassin, quand = Date.now()): Fichier[] {
  const parties = partiesDe(s, bassin), [id, v = ""] = s.id.split(":");
  return parties.map((noeuds, i) => {
    const partie = parties.length > 1 ? i + 1 : 0;
    const devant = partie ? `${partie}/${parties.length} ` : "", derriere = v ? ` ${v} m` : "";
    const serie = numeroDe(`eswim ${id}/${v}/${bassin}/${partie}`);
    return {
      nom: `eswim-${id}${v && `-${v}m`}${bassin === 50 ? "-bassin50" : ""}${partie ? `-partie${partie}` : ""}.fit`,
      m: metresDe(noeuds),
      etapes: compter(noeuds),
      octets: encoder(noeuds, devant + tenir(s.titre, NOM_MAX - devant.length - derriere.length) + derriere, bassin, serie, quand + i * 1000),
    };
  });
}
