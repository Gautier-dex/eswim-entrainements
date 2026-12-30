import "./style.css";
import type { Bloc, Seance, VersionSeance, Versions } from "./types";
import { dureeEstimee, lireLigne, repetitionsBloc, texteDuree, volumeBloc, type SeanceCalculee } from "./calcul";
import { TERMES, termesDe, texteAvecTermes } from "./lexique";
import { ANGLAIS, bi, brancherTraducteur, titreEn, tx } from "./langue";
import { bassinOuvert, fermerBassin, ouvrirBassin } from "./bassin";
import {
  DIFFICULTES, DIFFICULTES_SLUG, ICONE_CROIX, NAGE_CLASSE, NAGE_INFO, NIVEAUX,
  barreNages, barresDifficulte, difficulteParDefaut, esc, escTexte, legendeNages, metres, nombre, nomme, pour100, quand, slugNiveau, svg, typo,
} from "./commun";
import { editeurOuvert, fermerEditeur, ouvrirEditeur, peutQuitterEditeur, type Brouillon } from "./editeur";
import { api, brancherCompte, compteActuel, htmlFenetres } from "./compte";
import {
  CARNET, aLire, codePerso, corriger, creer, maSeance, mesSeances, noterLue, oublierCarnet, ouvrirCarnet, prendreVersion, rafraichirCarnet,
  relireCarnet, reprendre, soumettre, supprimer, type Perso,
} from "./carnet";
import {
  ICONE_CARNET, ICONE_ENVOYER, annonceSoumises, bandeauCode, changements, demanderNom, demanderRaison, deuxVersions, nomEtat, panneauAuteur, fileSoumises, reponseAvant,
  pastilleEtat, saisirCode, type Soumise,
} from "./perso";
import type { Piscine } from "./pool";
import {
  ICONE_AFFUTAGE, ICONE_ALLURE, ICONE_DEPARTS, ICONE_ENDURANCE, ICONE_JAMBES, ICONE_RECUPERATION,
  ICONE_SEUIL, ICONE_TECHNIQUE, ICONE_TOUTES, ICONE_VITESSE,
} from "./icones";
import { ADRESSE } from "./adresse";
import { ambianceActuelle, suivreAmbiance } from "./ambiance";
import { ordreRecommande } from "./selection";

// ---------- Icônes (SVG dessinés, un seul trait) ----------

const ICONE_LOUPE = svg(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/>`, 18);
const ICONE_FILTRES = svg(`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`, 18);
/** Le logo de GitHub, plein (il ne se dessine pas au trait comme les autres). */
const ICONE_GITHUB = `<svg viewBox="0 0 16 16" width="1.25rem" height="1.25rem" aria-hidden="true" focusable="false" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`;
const DEPOT = "https://github.com/Gautier-dex/swimming-workouts";
const ICONE_COMPTE = svg(`<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5"/>`, 20);
const ICONE_CHEVRON = svg(`<path d="M6 9l6 6 6-6"/>`, 16);
const ICONE_PRECEDENT = svg(`<path d="M15 6l-6 6 6 6"/>`, 18);
const ICONE_SUIVANT = svg(`<path d="M9 6l6 6-6 6"/>`, 18);
const ICONE_IMPRIMER = svg(`<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/>`, 18);
const ICONE_SAC = svg(`<path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9.5 6.5V5a2.5 2.5 0 0 1 5 0v1.5M9 15h6"/>`, 16);
const ICONE_LIEN = svg(`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`, 18);
const ICONE_CRAYON = svg(`<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>`, 18);
const ICONE_PLUS = svg(`<path d="M12 5v14M5 12h14"/>`, 20);
const ICONE_PAUSE = svg(`<path d="M9 6v12M15 6v12"/>`, 18).replace("<svg", '<svg class="ic-pause"');
const ICONE_LECTURE = svg(`<path d="M8 5.5v13l10.5-6.5z"/>`, 18).replace("<svg", '<svg class="ic-lecture"');
const ICONE_CHRONO = svg(`<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.2 1.6M10 3h4M12 3v3.5"/>`, 15);
const ICONE_SUIVRE = svg(`<path d="M8 5.5v13l10.5-6.5z"/>`, 18);
const ICONE_PARTAGER = svg(`<path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12"/>`, 18);
const ICONE_MONTRE = svg(`<rect x="6.5" y="7" width="11" height="10" rx="3"/><path d="M9 7l.6-3.5h4.8L15 7M9 17l.6 3.5h4.8L15 17M12 10v2.2l1.4 1"/>`, 18);
const ICONE_FAVORI = svg(`<path d="M7 3.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V4.5a1 1 0 0 1 1-1z"/>`, 18);
const ICONE_LIVRE = svg(`<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>`, 18);

/** La page /admin/ (avec connexion) est le même catalogue, avec de quoi modifier et ajouter des séances. */
const ENTRAINEUR = document.body.dataset.mode === "entraineur";

// le requin du club, détouré (fond transparent) ; le lien qui l'entoure porte déjà le nom
const LOGO = `<img class="logo-mark" src="${import.meta.env.BASE_URL}logo-eswim.webp" alt="" width="58" height="58" decoding="async">`;

// ---------- Référentiels ----------

/** Barre de catégories : on choisit d'abord ce qu'on veut travailler. */
const CATEGORIES: { val: string; label: string; icone: string }[] = [
  { val: "", label: bi("Toutes", "All"), icone: ICONE_TOUTES },
  { val: "Endurance", label: "Endurance", icone: ICONE_ENDURANCE },
  { val: "Vitesse / sprint", label: bi("Vitesse", "Speed"), icone: ICONE_VITESSE },
  { val: "Technique", label: "Technique", icone: ICONE_TECHNIQUE },
  { val: "Jambes", label: bi("Jambes", "Kick"), icone: ICONE_JAMBES },
  { val: "Départs, virages, coulées", label: bi("Départs, virages", "Starts, turns"), icone: ICONE_DEPARTS },
  { val: "Allure course", label: bi("Allure course", "Race pace"), icone: ICONE_ALLURE },
  { val: "Seuil / lactique", label: bi("Seuil", "Threshold"), icone: ICONE_SEUIL },
  { val: "Affûtage", label: bi("Affûtage", "Taper"), icone: ICONE_AFFUTAGE },
  { val: "Récupération", label: bi("Récupération", "Recovery"), icone: ICONE_RECUPERATION },
];

/** Tranches de distance : celles du club font surtout 3 000 à 4 500 m, celles d'Internet souvent moins de 3 000 m. */
const TRANCHES = [
  { val: "moins-2000", label: bi("Moins de 2 000 m", "Under 2,000 m"), tuile: bi("Moins de 2 000", "Under 2,000"), a: 0, b: 2000 },
  { val: "2000-3000", label: bi("2 000 à 3 000 m", "2,000 to 3,000 m"), tuile: bi("2 000 – 3 000", "2,000 – 3,000"), a: 2000, b: 3000 },
  { val: "3000-3500", label: bi("3 000 à 3 500 m", "3,000 to 3,500 m"), tuile: bi("3 000 – 3 500", "3,000 – 3,500"), a: 3000, b: 3500 },
  { val: "3500-4000", label: bi("3 500 à 4 000 m", "3,500 to 4,000 m"), tuile: bi("3 500 – 4 000", "3,500 – 4,000"), a: 3500, b: 4000 },
  { val: "4000-plus", label: bi("4 000 m et plus", "4,000 m and up"), tuile: bi("4 000 et plus", "4,000 and up"), a: 4000, b: Infinity },
];
const tranche = (d: number) => TRANCHES.find((t) => d >= t.a && d < t.b)!.val;

/** Durée estimée, en minutes arrondies à 5 (comme affichée) : un entraîneur cherche souvent une séance pour son créneau. */
const CRENEAUX = [
  { val: "moins-90", label: bi("Moins d'1 h 30", "Under 1h 30m"), tuile: bi("Moins d'1 h 30", "Under 1h 30m"), a: 0, b: 90 },
  { val: "90-120", label: bi("1 h 30 à 2 h", "1h 30m to 2h"), tuile: bi("1 h 30 – 2 h", "1h 30m – 2h"), a: 90, b: 120 },
  { val: "120-150", label: bi("2 h à 2 h 30", "2h to 2h 30m"), tuile: bi("2 h – 2 h 30", "2h – 2h 30m"), a: 120, b: 150 },
  { val: "150-180", label: bi("2 h 30 à 3 h", "2h 30m to 3h"), tuile: bi("2 h 30 – 3 h", "2h 30m – 3h"), a: 150, b: 180 },
  { val: "180-plus", label: bi("3 h et plus", "3h and up"), tuile: bi("3 h et plus", "3h and up"), a: 180, b: Infinity },
];
const arrondi5 = (min: number) => Math.max(5, Math.round(min / 5) * 5);
const creneau = (min: number) => CRENEAUX.find((t) => arrondi5(min) >= t.a && arrondi5(min) < t.b)!.val;

const NAGES = ["Crawl", "Dos", "Brasse", "Papillon", "4 nages", "Spécialité", "Mixte"];
const MATERIEL = ["Palmes", "Plaquettes", "Pull-buoy", "Planche"];
const SANS_MATERIEL = "Sans matériel";

type Groupe = "distances" | "durees" | "niveaux" | "nages" | "materiel";
const GROUPES: Groupe[] = ["distances", "durees", "niveaux", "nages", "materiel"];
const NOM_GROUPE: Record<Groupe, string> = bi(
  { distances: "Distance", durees: "Durée", niveaux: "Niveau", nages: "Nage", materiel: "Matériel" },
  { distances: "Distance", durees: "Duration", niveaux: "Level", nages: "Stroke", materiel: "Gear" },
);
const TITRE_GROUPE: Record<Groupe, string> = {
  distances: "Distance",
  durees: bi("Durée estimée", "Estimated duration"),
  niveaux: NOM_GROUPE.niveaux,
  nages: bi("Nage principale", "Main stroke"),
  materiel: NOM_GROUPE.materiel,
};
/** Le paramètre d'adresse de chaque critère. */
const PARAM: Record<Groupe, string> = { distances: "distance", durees: "duree", niveaux: "niveau", nages: "nage", materiel: "materiel" };

// ---------- État (reflété dans l'URL) ----------

interface Etat {
  q: string;
  objectif: string;
  distances: string[];
  durees: string[];
  niveaux: string[];
  nages: string[];
  materiel: string[];
  /** Seulement les séances mises en favori sur cet appareil. */
  favoris: boolean;
  /** Une page à part, sans filtres : « Mes séances » (nageur), ou les séances soumises (entraîneur). */
  vue: "" | "mes" | "soumises";
  /** « recommandees » par défaut : une sélection variée, qui change chaque jour (selection.ts). */
  tri: "recommandees" | "populaires" | "distance" | "distance-desc" | "niveau";
  page: number;
}

/** 24 cartes par page : six rangées de quatre sur ordinateur, et un compte rond à deux ou trois colonnes. */
const PAR_PAGE = 24;

const etatVide = (): Etat => ({ q: "", objectif: "", distances: [], durees: [], niveaux: [], nages: [], materiel: [], favoris: false, vue: "", tri: "recommandees", page: 1 });

function lireUrl(): Etat {
  const p = new URLSearchParams(location.search);
  const liste = (k: string) => (p.get(k) ? p.get(k)!.split("|") : []);
  const e = etatVide();
  e.q = p.get("q") ?? "";
  const obj = p.get("objectif") ?? "";
  e.objectif = CATEGORIES.some((c) => c.val === obj) ? obj : "";
  e.distances = liste("distance").filter((v) => TRANCHES.some((t) => t.val === v));
  e.durees = liste("duree").filter((v) => CRENEAUX.some((t) => t.val === v));
  e.niveaux = liste("niveau").filter((v) => DIFFICULTES_SLUG.includes(v));
  e.nages = liste("nage");
  e.materiel = liste("materiel");
  e.vue = !ENTRAINEUR && p.has("mes") ? "mes" : ENTRAINEUR && (p.has("soumises") || location.hash.startsWith("#/soumise/")) ? "soumises" : "";
  e.favoris = !e.vue && p.has("favoris");
  const tri = p.get("tri");
  if (tri === "populaires" || tri === "distance" || tri === "distance-desc" || tri === "niveau") e.tri = tri;
  e.page = Math.max(1, Math.floor(Number(p.get("page"))) || 1);
  return e;
}

function ecrireUrl(e: Etat) {
  const p = new URLSearchParams();
  if (e.vue) p.set(e.vue, "1");
  else {
    if (e.q) p.set("q", e.q);
    if (e.objectif) p.set("objectif", e.objectif);
    for (const g of GROUPES) if (e[g].length) p.set(PARAM[g], e[g].join("|"));
    if (e.favoris) p.set("favoris", "1");
    if (e.tri !== "recommandees") p.set("tri", e.tri);
  }
  if (e.page > 1) p.set("page", String(e.page));
  const qs = p.toString(), quittee = e.vue !== "soumises" && location.hash.startsWith("#/soumise/");
  history.replaceState(null, "", (qs ? "?" + qs : location.pathname) + (quittee ? "" : location.hash));
}

// ---------- Utilitaires ----------

/** Texte cherchable : sans accents, en minuscules, et « 4 × 100 », « 4x100 », « 4*100 » écrits pareil (« 4x100 »). */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/(\d)\s*[×x*]\s*(?=\d)/g, "$1x");

/** Les mots qu'on écrit en entier dans la recherche, et leurs abréviations dans les séances (« jambes » trouve « jb »). */
const ABREVIATIONS: Record<string, string[]> = bi<Record<string, string[]>>({
  crawl: ["cr", "nl"],
  "nage libre": ["nl", "crawl"],
  brasse: ["br"],
  papillon: ["pap"],
  jambes: ["jb"],
  "4 nages": ["4n"],
  "quatre nages": ["4n", "4 nages"],
  educatif: ["educ"],
  educatifs: ["educ"],
  recuperation: ["recup"],
  specialite: ["spe"],
}, {
  // en anglais, les séances écrivent la forme courte : « free », « back », « fly », « kick »
  freestyle: ["free"],
  "front crawl": ["free", "freestyle"],
  crawl: ["free", "freestyle"],
  backstroke: ["back"],
  breaststroke: ["breast"],
  butterfly: ["fly"],
  kicking: ["kick"],
  legs: ["kick"],
  drills: ["drill"],
  medley: ["im"],
  "individual medley": ["im"],
  flippers: ["fins"],
  recovery: ["easy"],
});

const echapper = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Une recherche : des mots, chacun avec ses façons de l'écrire. Le mot tapé se cherche n'importe où
 * (on peut taper le début d'un mot), un nombre se cherche entier (« 100 » ne trouve pas « 1000 »),
 * une abréviation se cherche en mot entier (« cr » ne trouve pas « cran »).
 */
function motsRecherche(q: string): RegExp[][] {
  let t = norm(q);
  const groupes: RegExp[][] = [];
  const abrev = (a: string) => new RegExp(`(?<![a-z0-9])${echapper(a)}(?![a-z])`);
  // les expressions de plusieurs mots d'abord (« 4 nages »)
  for (const [k, v] of Object.entries(ABREVIATIONS))
    if (k.includes(" ") && t.includes(k)) {
      groupes.push([new RegExp(echapper(k)), ...v.map(abrev)]);
      t = t.replace(k, " ");
    }
  for (const w of t.split(/[\s,;/]+/).filter(Boolean)) {
    // « 100 » ou « 4x100 » : le nombre entier, pas « 1000 » ni « 14x100 »
    const tape = /^\d+(?:x\d+)?$/.test(w) ? new RegExp(`(?<!\\d)${w}(?!\\d)`) : new RegExp(echapper(w));
    groupes.push([tape, ...(ABREVIATIONS[w] ?? []).map(abrev)]);
  }
  return groupes;
}
let recherche: { q: string; mots: RegExp[][] } = { q: "", mots: [] };
const motsDe = (q: string) => (recherche.q === q ? recherche.mots : (recherche = { q, mots: motsRecherche(q) }).mots);

/** Durée estimée de chaque séance (minutes), calculée une fois. */
const durees = new Map<string, number>();
const dureeDe = (s: Seance) => {
  let d = durees.get(s.id);
  if (d === undefined) durees.set(s.id, (d = dureeEstimee(s)));
  return d;
};

/** Les blocs d'une séance qui ont une distance, pour le résumé « Déroulé » de la fiche. */
function blocsMesures(s: Seance) {
  const blocs = s.blocs.map((b, i) => ({ i, titre: titreEn(b.titre), m: volumeBloc(b.volume) })).filter((b) => b.titre && b.m > 0);
  return blocs.length ? blocs : [{ i: 0, titre: bi("Séance", "Workout"), m: s.distance }];
}

/** Ce que la séance travaille, avec l'icône de sa catégorie. */
const objectifsHtml = (s: Seance, cls: string) =>
  s.objectifs
    .map((o) => CATEGORIES.find((c) => c.val === o))
    .filter((c) => c !== undefined)
    .map((c) => `<span class="${cls}">${c.icone}${esc(c.label)}</span>`)
    .join("");

/** « Palmes, tuba » : le premier en majuscule, les suivants en minuscules. */
const listeMateriel = (m: string[]) => m.map((x, i) => (i ? nomme(x).toLowerCase() : nomme(x))).join(", ");
/** Le matériel de la fiche : ce qu'un entraîneur a écrit, sinon la liste calculée. */
const materielEcrit = (s: Seance) => (s.materielTexte ? tx(s.materielTexte) : s.materiel.map(nomme).join(", ").toLowerCase());

/** Difficulté de la séance : celle choisie par un entraîneur, sinon celle calculée au chargement. */
const difficulte = (s: Seance) => s.difficulte ?? difficulteParDefaut(s);
const slugDifficulte = (s: Seance) => DIFFICULTES_SLUG[difficulte(s)];

/** « Intermédiaire », et pour les séances du Word le groupe SwimSwam pour lequel elles ont été écrites. */
const libelleNiveau = (s: Seance) => DIFFICULTES[difficulte(s)] + (s.niveauIndex < 4 ? ` · ${nomme(s.niveau)}` : "");

// ---------- Données et filtres ----------

let seances: Seance[] = [];
/** Les versions courtes (vers 2 000 m et vers 1 000 m), chargées à part : la liste n'en a pas besoin. */
let versions: Versions = {};
type Version = "originale" | "2000" | "1000";
const index = new Map<string, string>();
let etat = lireUrl();

// ---------- Modifications des entraîneurs ----------

/** Les séances et versions telles que publiées (Word, Instagram, Internet), avant les modifications des entraîneurs. */
let seancesOriginales: Seance[] = [];
let versionsOriginales: Versions = {};
/** Clé « s:<id> » (séance) ou « v:<id>:2000 » (version) → la séance modifiée, qui l'a modifiée et quand. */
let modifs: Record<string, { donnees: unknown; auteur: string; date: string }> = {};

// ---------- Recommandées ----------

/** Les séances ouvertes sur cet appareil (ids, la plus récente d'abord) : elles ne quittent jamais l'appareil. */
const VUES = "eswim-vues";
const lireVues = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(VUES) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
/** Lues une fois, à l'ouverture du site : l'ordre ne bouge pas pendant la visite quand on ouvre des fiches. */
const vuesAuDemarrage = lireVues();
function noterVue(id: string) {
  try {
    localStorage.setItem(VUES, JSON.stringify([id, ...lireVues().filter((x) => x !== id)].slice(0, 30)));
  } catch {
    // stockage refusé (navigation privée) : tant pis
  }
}
/** Le rang de chaque séance dans l'ordre « Recommandées ». */
let rangs = new Map<string, number>();
/** Le compteur anonyme du serveur (GET /api/vues) : à peu près le nombre de vues de chaque séance ces dernières semaines. */
let popularite: Record<string, number> = {};
/** « Les plus vues » n'apparaît dans le menu qu'à partir de ce nombre de séances vues : avant, ce serait un classement au hasard. */
const POPULAIRES_MIN = 10;
/** Les séances déjà comptées aujourd'hui sur cet appareil, pour ne compter chaque séance qu'une fois par jour. */
const COMPTEES = "eswim-vues-comptees";
const compteesIci = new Set<string>();

/** Compte la séance ouverte pour « Les plus vues » : anonyme, une fois par jour et par appareil, jamais depuis l'espace entraîneurs. */
function compterVue(id: string) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (ENTRAINEUR || nav.globalPrivacyControl || nav.doNotTrack === "1" || compteesIci.has(id)) return;
  compteesIci.add(id);
  const jour = jourLocal();
  try {
    const d = JSON.parse(localStorage.getItem(COMPTEES) ?? "null");
    const ids: string[] = d?.jour === jour && Array.isArray(d.ids) ? d.ids : [];
    if (ids.includes(id)) return;
    localStorage.setItem(COMPTEES, JSON.stringify({ jour, ids: [...ids, id] }));
  } catch {
    // stockage refusé : la séance n'est comptée qu'une fois pendant cette visite
  }
  fetch(`/api/vues/${encodeURIComponent(id)}`, { method: "POST", keepalive: true }).catch(() => {});
}

/** Ajoute « Les plus vues » au menu de tri quand il y a assez de vues pour que ce classement veuille dire quelque chose. */
function proposerLesPlusVues() {
  if (Object.keys(popularite).length >= POPULAIRES_MIN) {
    if (!document.querySelector('#tri option[value="populaires"]'))
      document.querySelector('#tri option[value="recommandees"]')!.insertAdjacentHTML("afterend", `<option value="populaires">${bi("Les plus vues", "Most viewed")}</option>`);
  } else if (etat.tri === "populaires") etat.tri = "recommandees";
}
const jourLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function classerRecommandees() {
  // une séance qu'un entraîneur a ajoutée il y a moins de 60 jours passe devant
  const originales = new Set(seancesOriginales.map((s) => s.id));
  const limite = Date.now() - 60 * 24 * 3600 * 1000;
  const nouveautes = new Set(
    Object.entries(modifs)
      .filter(([cle, m]) => cle.startsWith("s:") && !originales.has(cle.slice(2)) && Date.parse(m.date) > limite)
      .map(([cle]) => cle.slice(2)),
  );
  rangs = ordreRecommande(seances, { jour: jourLocal(), vues: vuesAuDemarrage, nouveautes, popularite, difficulte });
}

/**
 * Les blocs « 6 × 50 m » du Word n'ont pas leur nombre de tours (seulement le volume écrit) : sans lui,
 * l'éditeur ne comptait qu'un tour et affichait un total faux. On le déduit du volume, une fois pour toutes.
 */
function completerRepetitions(blocs: Bloc[]) {
  for (const b of blocs)
    if (!b.repetitions) {
      const n = repetitionsBloc(b);
      if (n > 1) b.repetitions = n;
    }
}

/** Recompose le catalogue : les originales, remplacées ou complétées par les modifications. */
function appliquerModifs() {
  const parId = new Map(seancesOriginales.map((s) => [s.id, s]));
  const v: Versions = structuredClone(versionsOriginales);
  for (const [cle, m] of Object.entries(modifs)) {
    const [type, id, version] = cle.split(":");
    if (type === "s") parId.set(id, m.donnees as Seance);
    else if (type === "v" && (version === "2000" || version === "1000")) (v[id] ??= {})[version] = m.donnees as VersionSeance;
  }
  seances = [...parId.values()];
  versions = v;
  for (const s of seances) completerRepetitions(s.blocs);
  for (const x of Object.values(versions)) for (const ver of Object.values(x)) if (ver) completerRepetitions(ver.blocs);
  index.clear();
  durees.clear();
  valeursPresentes = null;
  construireIndex();
  classerRecommandees();
  rendreFavori();
}

/** Les objectifs qu'un entraîneur peut cocher (pas « Toutes », ni l'origine Instagram / Internet). */
const OBJECTIFS_CHOIX = () => CATEGORIES.filter((c) => c.val && c.val !== "Instagram" && c.val !== "Internet");

function brouillonDepuis(s: Seance, v?: VersionSeance): Brouillon {
  return {
    titre: v?.titre ?? s.titre,
    niveau: s.niveau,
    difficulte: difficulte(s),
    objectifs: s.objectifs,
    notes: v ? v.notes : s.notes,
    materielTexte: v ? (v.materielTexte ?? v.materiel.join(", ").toLowerCase()) : (s.materielTexte ?? s.materiel.join(", ").toLowerCase()),
    blocs: v ? v.blocs : s.blocs,
  };
}

/** La séance complète à enregistrer, à partir du brouillon et du calcul. */
function seanceDepuis(b: Brouillon, calc: SeanceCalculee, base?: Seance): Seance {
  const origine = (base?.objectifs ?? []).filter((o) => o === "Instagram" || o === "Internet");
  const objectifs = b.objectifs.filter((o) => o !== "Instagram" && o !== "Internet");
  return {
    ...base,
    id: base?.id ?? "",
    numero: base?.numero ?? 0,
    titre: b.titre,
    niveau: b.niveau,
    niveauIndex: Math.max(0, NIVEAUX.indexOf(b.niveau)),
    niveauSlug: slugNiveau(b.niveau),
    difficulte: b.difficulte,
    tranche: base?.tranche ?? "",
    distance: calc.distance,
    notes: b.notes,
    materielTexte: b.materielTexte || undefined,
    blocs: b.blocs,
    objectifs: [...(objectifs.length ? objectifs : ["Endurance"]), ...origine],
    materiel: calc.materiel,
    nages: calc.nages,
    nagePrincipale: calc.nagePrincipale,
  };
}

/** Après un enregistrement : catalogue à jour, puis retour sur la fiche. */
function apresEnregistrement(cle: string, m: { donnees: unknown; auteur: string; date: string } | null, hash: string) {
  fermerEditeur();
  if (m) modifs[cle] = m;
  else delete modifs[cle];
  appliquerModifs();
  maj(false, true);
  history.replaceState(null, "", hash || location.pathname + location.search);
  route();
}

const brouillonVide = (): Brouillon => ({
  titre: "", niveau: NIVEAUX[NIVEAUX.length - 1], difficulte: 1, objectifs: [], notes: [], materielTexte: "",
  blocs: ["Échauffement", "Corps de séance", "Retour au calme"].map((titre) => ({ titre, volume: "", lignes: [{ niveau: 1, texte: "" }] })),
});

/** Ouvre l'éditeur : nouvelle séance (`o` absent), séance originale, ou une de ses versions courtes. */
function ouvrirEdition(o: Seance | undefined, version: Version) {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const quitter = () => {
    history.replaceState(null, "", o ? `#/seance/${o.id}${version === "originale" ? "" : "/" + version}` : location.pathname + location.search);
    route();
  };
  if (!o) {
    ouvrirEditeur({
      dlg,
      entete: "Nouvelle séance",
      brouillon: brouillonVide(),
      version: false,
      objectifsChoix: OBJECTIFS_CHOIX(),
      quitter,
      enregistrer: async (b, calc) => {
        const r = await api<{ cle: string; donnees: Seance; auteur: string; date: string }>("POST", "/admin/api/nouvelle", seanceDepuis(b, calc));
        apresEnregistrement(r.cle, r, `#/seance/${r.donnees.id}`);
      },
    });
    document.title = "Nouvelle séance · ESWIM";
    return;
  }
  const v = version === "originale" ? undefined : versions[o.id]?.[version];
  if (version !== "originale" && !v) return quitter();
  const cle = v ? `v:${o.id}:${version}` : `s:${o.id}`;
  const hash = `#/seance/${o.id}${v ? "/" + version : ""}`;
  const ajoutee = !seancesOriginales.some((s) => s.id === o.id);
  const retablir = modifs[cle]
    ? ajoutee && !v
      ? {
          libelle: "Supprimer la séance",
          question: `Supprimer définitivement la séance « ${o.titre} » ? Elle disparaîtra du site pour tout le monde.`,
          action: async () => {
            await api("DELETE", `/admin/api/modifs/${encodeURIComponent(cle)}`);
            apresEnregistrement(cle, null, "");
          },
        }
      : {
          libelle: "Revenir au texte d'origine",
          question: "Effacer les modifications de toutes les personnes et revenir au texte d'origine ?",
          action: async () => {
            await api("DELETE", `/admin/api/modifs/${encodeURIComponent(cle)}`);
            apresEnregistrement(cle, null, hash);
          },
        }
    : undefined;
  ouvrirEditeur({
    dlg,
    entete: v ? `Modifier la version ${version === "2000" ? "2 000" : "1 000"} m` : "Modifier la séance",
    brouillon: brouillonDepuis(o, v),
    version: !!v,
    objectifsChoix: OBJECTIFS_CHOIX(),
    retablir,
    quitter,
    enregistrer: async (b, calc) => {
      const donnees: Seance | VersionSeance = v
        ? {
            ...(b.titre !== o.titre ? { titre: b.titre } : {}),
            distance: calc.distance,
            notes: b.notes,
            blocs: b.blocs,
            materiel: calc.materiel,
            ...(b.materielTexte ? { materielTexte: b.materielTexte } : {}),
            nages: calc.nages,
          }
        : seanceDepuis(b, calc, o);
      const r = await api<{ cle: string; donnees: unknown; auteur: string; date: string }>("PUT", `/admin/api/modifs/${encodeURIComponent(cle)}`, donnees);
      apresEnregistrement(cle, r, hash);
    },
  });
  document.title = `Modifier · ${o.titre} · ESWIM`;
}

/** Le texte où l'on cherche, dans la langue de la page. */
function construireIndex() {
  for (const s of seances) {
    const texte = [
      titreEn(s.titre),
      s.notes.map(tx).join(" "),
      tx(s.materielTexte ?? ""),
      s.source ? `${s.source.site ?? "instagram"} ${s.source.compte}` : "",
      ...s.blocs.map((b) => titreEn(b.titre) + " " + b.lignes.map((l) => tx(l.texte)).join(" ")),
    ].join(" ");
    index.set(s.id, norm(texte));
  }
}

/** Une séance passe-t-elle les filtres ? `sauf` ignore un critère, pour compter les options de ce critère. */
function correspond(s: Seance, sauf?: Groupe | "objectif"): boolean {
  if (etat.favoris && !favori(s.id)) return false;
  if (sauf !== "objectif" && etat.objectif && !s.objectifs.includes(etat.objectif)) return false;
  if (sauf !== "distances" && etat.distances.length && !etat.distances.includes(tranche(s.distance))) return false;
  if (sauf !== "durees" && etat.durees.length && !etat.durees.includes(creneau(dureeDe(s)))) return false;
  if (sauf !== "niveaux" && etat.niveaux.length && !etat.niveaux.includes(slugDifficulte(s))) return false;
  if (sauf !== "nages" && etat.nages.length && !etat.nages.includes(s.nagePrincipale)) return false;
  if (sauf !== "materiel" && etat.materiel.length) {
    const ok = etat.materiel.some((m) => (m === SANS_MATERIEL ? s.materiel.length === 0 : s.materiel.includes(m)));
    if (!ok) return false;
  }
  const mots = motsDe(etat.q);
  if (mots.length) {
    const t = index.get(s.id)!;
    if (!mots.every((alternatives) => alternatives.some((re) => re.test(t)))) return false;
  }
  return true;
}

/** Avec une recherche, les séances dont le titre contient tous les mots passent devant. */
const titreTrouve = (s: Seance) => {
  const t = norm(titreEn(s.titre));
  return motsDe(etat.q).every((alternatives) => alternatives.some((re) => re.test(t)));
};

/** Les séances soumises par les nageurs, pour les entraîneurs ; null tant qu'on n'est pas connecté. */
let soumises: Soumise[] | null = null;

/** Une séance personnelle ou soumise, affichable comme celles du catalogue. Sa durée est recalculée : elle a pu être corrigée. */
function affichable(x: { id: string; seance: Seance }): Seance {
  durees.delete(x.id);
  return { ...x.seance, id: x.id };
}

function filtrer(): Seance[] {
  if (etat.vue) return mesSeances().map(affichable);
  const res = seances.filter((s) => correspond(s));
  const cmp: Record<Etat["tri"], (a: Seance, b: Seance) => number> = {
    recommandees: (a, b) => (rangs.get(a.id) ?? Infinity) - (rangs.get(b.id) ?? Infinity) || a.numero - b.numero,
    // à égalité de vues (et pour les séances jamais vues), l'ordre « Recommandées »
    populaires: (a, b) => (popularite[b.id] ?? 0) - (popularite[a.id] ?? 0) || cmp.recommandees(a, b),
    distance: (a, b) => a.distance - b.distance || a.numero - b.numero,
    "distance-desc": (a, b) => b.distance - a.distance || a.numero - b.numero,
    niveau: (a, b) => difficulte(a) - difficulte(b) || a.distance - b.distance,
  };
  if (!etat.q) return res.sort(cmp[etat.tri]);
  const dansTitre = new Map(res.map((s) => [s.id, titreTrouve(s) ? 0 : 1]));
  return res.sort((a, b) => dansTitre.get(a.id)! - dansTitre.get(b.id)! || cmp[etat.tri](a, b));
}

function compterOptions(g: Groupe | "objectif"): Map<string, number> {
  const c = new Map<string, number>();
  const add = (k: string) => c.set(k, (c.get(k) ?? 0) + 1);
  for (const s of seances) {
    if (!correspond(s, g)) continue;
    if (g === "objectif") s.objectifs.forEach(add);
    else if (g === "distances") add(tranche(s.distance));
    else if (g === "durees") add(creneau(dureeDe(s)));
    else if (g === "niveaux") add(slugDifficulte(s));
    else if (g === "nages") add(s.nagePrincipale);
    else {
      s.materiel.forEach(add);
      if (!s.materiel.length) add(SANS_MATERIEL);
    }
  }
  return c;
}

const nbFiltres = () => GROUPES.reduce((n, g) => n + etat[g].length, 0);

/** Les valeurs que prend au moins une séance du catalogue, pour chaque critère (recalculées après une modification). */
let valeursPresentes: Record<Groupe, Set<string>> | null = null;
function existe(g: Groupe, v: string) {
  if (!valeursPresentes) {
    const vp = Object.fromEntries(GROUPES.map((x) => [x, new Set<string>()])) as Record<Groupe, Set<string>>;
    for (const s of seances) {
      vp.distances.add(tranche(s.distance));
      vp.durees.add(creneau(dureeDe(s)));
      vp.niveaux.add(slugDifficulte(s));
      vp.nages.add(s.nagePrincipale);
      s.materiel.forEach((m) => vp.materiel.add(m));
      if (!s.materiel.length) vp.materiel.add(SANS_MATERIEL);
    }
    valeursPresentes = vp;
  }
  return valeursPresentes[g].has(v);
}

// ---------- Squelette ----------

const app = document.querySelector<HTMLDivElement>("#app")!;

const ARRETER_ANIMATION = bi("Arrêter l'animation du fond", "Stop the background animation");
const FAVORIS_TEXTE = bi("Favoris", "Favorites");
const SUIVRE = bi("Suivre la séance", "Follow the workout");
const AUCUNE_SEANCE = bi("Aucune séance", "No workouts");
const MES_SEANCES = bi("Mes séances", "My workouts");
/** L'éditeur est en français, comme toutes les séances : sur /en/, écrire une séance mène à la page française. */
const PAGE_EDITEUR = ANGLAIS ? "/" : "";
const motSeance = (n: number) => bi(n > 1 ? "séances" : "séance", n === 1 ? "workout" : "workouts");

/**
 * La page française d'où l'on vient : un entraîneur passé par EN retrouve son espace avec FR, pas le site public.
 * Gardée pour cet onglet seulement.
 */
function pageFrancaise(): string {
  try {
    if (!ANGLAIS) sessionStorage.setItem("eswim-page-fr", ENTRAINEUR ? "/admin/" : "/");
    return sessionStorage.getItem("eswim-page-fr") === "/admin/" ? "/admin/" : "/";
  } catch {
    return "/"; // stockage refusé
  }
}

/** Les deux langues, côte à côte dans la barre du haut : chacune est une vraie page, avec son adresse. L'espace entraîneurs n'existe qu'en français : son EN mène au site public anglais. */
const LANGUES = [
  { code: "fr", href: pageFrancaise(), nom: "Version française" },
  { code: "en", href: "/en/", nom: "English version" },
];
const choixLangue = () =>
  `<nav class="langues" aria-label="${bi("Langue", "Language")}">${LANGUES.map(
    (l) =>
      `<a href="${l.href}" lang="${l.code}" hreflang="${l.code}" title="${l.nom}"${(l.code === "en") === ANGLAIS ? ' aria-current="true"' : ""}>${l.code.toUpperCase()}<span class="visually-hidden">, ${l.nom}</span></a>`,
  ).join("")}</nav>`;

/** Changer de langue garde la séance ouverte et les filtres ; pas la recherche, tapée dans l'autre langue. */
function garderSaPlace(e: Event) {
  const lien = (e.target as HTMLElement).closest<HTMLAnchorElement>(".langues a");
  if (!lien) return;
  const p = new URLSearchParams(location.search);
  p.delete("q");
  lien.href = new URL(lien.href).pathname + (p.size ? `?${p}` : "") + location.hash;
}

function rendreSquelette() {
  app.innerHTML = `
    <a class="evitement" href="#resultats">${bi("Aller aux séances", "Skip to the workouts")}</a>
    <div class="pool" id="piscine" aria-hidden="true"></div>

    <header class="topbar">
      <div class="bar-gauche">
        <button type="button" class="anim-btn" id="anim-btn" aria-pressed="false">
          ${ICONE_PAUSE}${ICONE_LECTURE}<span class="visually-hidden">${ARRETER_ANIMATION}</span>
        </button>
        <a class="logo" href="./" aria-label="${bi("ESWIM, retour à l'accueil", "ESWIM, back to home")}">
          ${LOGO}
          <span class="logo-text">
            <span class="logo-name">ESWIM</span>
            <span class="logo-sub">${bi("Pôle natation Efrei", "Efrei swim club")}</span>
          </span>
        </a>
      </div>
      <div class="recherche" role="search">
        <label class="search">
          <span class="visually-hidden">${bi("Rechercher une séance", "Search workouts")}</span>
          ${ICONE_LOUPE}
          <input type="search" id="q" placeholder="${bi("Rechercher une séance", "Search workouts")}" autocomplete="off" enterkeyhint="search" />
          <kbd class="search-key" aria-hidden="true">/</kbd>
        </label>
      </div>
      ${
        ENTRAINEUR
          ? `<div class="topbar-actions">
               ${choixLangue()}
               <a class="login" href="#/nouvelle" id="nouvelle">${ICONE_PLUS}<span class="login-text">Nouvelle séance</span></a>
               <button type="button" class="profil-bouton" id="profil-bouton" data-ouvrir="profil" aria-haspopup="dialog" hidden></button>
             </div>`
          : `<div class="topbar-actions">
               ${choixLangue()}
               <a class="login" href="/admin/" rel="nofollow">${ICONE_COMPTE}<span class="login-text">${bi("Espace entraîneurs", "Coaches")}</span></a>
             </div>`
      }
    </header>

    <section class="hero" aria-labelledby="titre-page">
      <div class="hero-card">
        <h1 class="hero-title" id="titre-page" tabindex="-1">${bi("Entraînements", "Workouts")}</h1>
        <p class="hero-sub" id="hero-sub">${bi("Les séances du club, à choisir par objectif, distance, niveau et nage.", "The club's swim workouts, by goal, distance, level and stroke.")}</p>
        ${
          ENTRAINEUR
            ? `<p class="hero-coach" id="hero-coach">Espace entraîneurs : ouvre une séance puis « Modifier », ou ajoute une séance.
                <span id="moi"></span> <a href="/">Voir le site public</a></p>
              <a class="annonce" id="a-relire" href="?soumises=1" data-vue-lien="soumises" hidden></a>`
            : ""
        }
        ${ENTRAINEUR ? `<button type="button" class="btn btn-ghost hero-creer hero-retour" data-vue-lien="">${ICONE_PRECEDENT}<span>Toutes les séances</span></button>` : `<a class="btn btn-ghost hero-creer" href="${PAGE_EDITEUR}#/creer">${ICONE_PLUS}<span>${bi("Créer une séance", "Write a workout (in French)")}</span></a>`}
        <div class="favori" id="favori" hidden></div>
      </div>
    </section>

    <nav class="cats" aria-label="${bi("Objectif de la séance", "Workout goal")}">
      <div class="cats-inner">
        <div class="cats-scroll" id="categories">
          ${CATEGORIES.map(
            (c) =>
              `<button type="button" class="cat" data-obj="${esc(c.val)}" aria-pressed="false">${c.icone}<span>${esc(c.label)}</span></button>`,
          ).join("")}
        </div>
        <button type="button" class="filters-btn" id="ouvrir-filtres" aria-haspopup="dialog">
          ${ICONE_FILTRES}<span class="filters-btn-text">${bi("Filtres", "Filters")}</span><span class="badge" id="nb-filtres"></span>
        </button>
      </div>
    </nav>

    <main class="catalogue" id="resultats">
      <div class="catalogue-inner">
        <div class="toolbar">
          <div class="pills" role="group" aria-label="${bi("Filtres rapides", "Quick filters")}">
            <button type="button" class="pill pill-retour" data-vue-lien="">${ICONE_PRECEDENT}<span class="pill-label">${bi("Toutes les séances", "All the workouts")}</span></button>
            ${GROUPES.map(
              (g) =>
                `<button type="button" class="pill" data-groupe="${g}" aria-expanded="false" aria-controls="pop"><span class="pill-label">${NOM_GROUPE[g]}</span>${ICONE_CHEVRON}</button>`,
            ).join("")}
            <button type="button" class="pill pill-favoris" id="voir-favoris" aria-pressed="false">${ICONE_FAVORI}<span class="pill-label">${FAVORIS_TEXTE}</span></button>
            <button type="button" class="pill pill-vue" id="voir-vue" data-vue-lien="${ENTRAINEUR ? "soumises" : "mes"}" aria-pressed="false">${ENTRAINEUR ? ICONE_ENVOYER : ICONE_CARNET}<span class="pill-label"></span><span class="pill-neuf" hidden></span></button>
            <button type="button" class="link" id="effacer" hidden>${bi("Tout effacer", "Clear all")}</button>
          </div>
          <div class="toolbar-end">
            <h2 class="count" id="compte" aria-live="polite"></h2>
            <label class="sort">
              <span class="visually-hidden">${bi("Trier les séances", "Sort the workouts")}</span>
              <select id="tri">
                <option value="recommandees">${bi("Recommandées", "Recommended")}</option>
                <option value="distance">${bi("Plus courtes d'abord", "Shortest first")}</option>
                <option value="distance-desc">${bi("Plus longues d'abord", "Longest first")}</option>
                <option value="niveau">${bi("Par niveau", "By level")}</option>
              </select>
            </label>
          </div>
          <div class="montre" id="montre" hidden></div>
          <div class="montre" id="carnet" hidden></div>
        </div>
        ${ENTRAINEUR ? '<section class="relecture" id="relecture" aria-label="Séances à valider" hidden></section>' : ""}
        <ul class="cards" id="liste" tabindex="-1"></ul>
        <nav class="pager" id="pages" aria-label="${bi("Pages des séances", "Workout pages")}" hidden></nav>
      </div>
    </main>

    <footer class="pied-page">
      <button type="button" class="pied-lien" id="pied-montre" aria-haspopup="dialog">${ICONE_MONTRE}<span>${bi("L'appli pour Galaxy Watch", "The Galaxy Watch app")}</span></button>
      <a class="pied-lien" href="${DEPOT}" target="_blank" rel="noopener">${ICONE_GITHUB}<span>${bi("Le code du site sur GitHub", "The site's code on GitHub")}</span><span class="visually-hidden"> ${bi("(nouvel onglet)", "(new tab)")}</span></a>
    </footer>

    <div class="pop" id="pop" hidden></div>

    <dialog id="filtres" class="filters-dialog" aria-labelledby="filtres-titre">
      <div class="fd">
        <header class="fd-head">
          <button type="button" class="fd-close" data-action="fermer-filtres" aria-label="${bi("Fermer les filtres", "Close the filters")}">${ICONE_CROIX}</button>
          <h2 id="filtres-titre">${bi("Filtres", "Filters")}</h2>
        </header>
        <div class="fd-body">
          ${GROUPES.map((g) => `<section class="fd-section" id="fs-${g}" aria-labelledby="fst-${g}"><h3 id="fst-${g}">${TITRE_GROUPE[g]}</h3>${options(g)}</section>`).join("")}
        </div>
        <footer class="fd-foot">
          <button type="button" class="link" data-action="effacer-filtres">${bi("Tout effacer", "Clear all")}</button>
          <button type="button" class="btn" data-action="fermer-filtres" id="voir-n">${bi("Afficher les séances", "Show the workouts")}</button>
        </footer>
      </div>
    </dialog>

    <dialog id="detail" class="sheet-dialog" aria-labelledby="detail-titre"></dialog>
    ${ENTRAINEUR ? htmlFenetres() : ""}
  `;
  for (const quand of ["pointerdown", "click"]) app.querySelector(".langues")?.addEventListener(quand, garderSaPlace);
  document.getElementById("pied-montre")!.addEventListener("click", installerMontre);
  // la fiche papier, hors de #app : à l'impression, elle est seule sur la page
  const imp = document.createElement("div");
  imp.id = "impression";
  imp.setAttribute("aria-hidden", "true");
  document.body.append(imp);
  addEventListener("beforeprint", ajusterImpression);
}

/** Les options d'un critère, avec le nombre de séances qu'elles donneraient. Mises à jour sur place. */
function options(g: Groupe) {
  const opt = (val: string, contenu: string, cls = "") =>
    `<button type="button" class="opt${cls}" data-cle="${g}" data-val="${esc(val)}" aria-pressed="false">${contenu}<span class="opt-n"></span></button>`;
  if (g === "distances" || g === "durees")
    return `<div class="tiles">${(g === "distances" ? TRANCHES : CRENEAUX)
      .map((t) => opt(t.val, `<span class="tile-big">${esc(t.tuile)}</span>`, " tile"))
      .join("")}</div>`;
  if (g === "niveaux")
    return `<div class="opts-col">${DIFFICULTES_SLUG.map((v, i) => opt(v, `${barresDifficulte(i)}<span class="opt-text">${DIFFICULTES[i]}</span>`, " opt-row")).join("")}</div>`;
  if (g === "nages")
    return `<div class="opts">${NAGES.map((n) => opt(n, `<i class="dot ${NAGE_CLASSE[n]}"></i>${esc(nomme(n))}`)).join("")}</div>`;
  return `<div class="opts">${[SANS_MATERIEL, ...MATERIEL].map((m) => opt(m, esc(nomme(m)))).join("")}</div>`;
}

// ---------- Cartes ----------

/** Une carte : en haut ce que la séance travaille, en bas ce qu'il faut apporter. */
function carte(s: Seance) {
  // « Mes séances » : leur état à la place du marque-page, et leur fiche à elles
  const mienne = etat.vue === "mes" ? maSeance(s.id) : undefined;
  const adresse = mienne ? `#/ma-seance/${s.id}` : `#/seance/${s.id}`;
  const materiel = s.materiel.length ? esc(listeMateriel(s.materiel)) : nomme(SANS_MATERIEL);
  const titre = titreEn(s.titre);
  const duree = texteDuree(dureeDe(s));
  const objectifs = s.objectifs
    .map((o) => CATEGORIES.find((c) => c.val === o)?.label)
    .filter(Boolean)
    .join(", ");
  // le lecteur d'écran entend d'abord le titre, puis l'essentiel (la carte reste un seul lien)
  const nom = [
    titre,
    mienne ? nomEtat(mienne) : "",
    `${nombre(s.distance)} ${bi("mètres, environ", "meters, about")} ${duree}`,
    `${bi("niveau", "level:")} ${DIFFICULTES[difficulte(s)].toLowerCase()}`,
    nomme(s.nagePrincipale),
    objectifs,
    s.materiel.length ? `${bi("matériel :", "gear:")} ${listeMateriel(s.materiel)}` : nomme(SANS_MATERIEL),
  ]
    .filter(Boolean)
    .join(". ");
  return `
    <li>
      <a href="${adresse}" class="card" aria-label="${esc(nom)}">
        <span class="card-top">${mienne ? pastilleEtat(mienne) : ""}${objectifsHtml(s, "goal")}</span>
        <span class="card-body">
          <span class="card-level">${barresDifficulte(difficulte(s))}${DIFFICULTES[difficulte(s)]}</span>
          <span class="card-title">${escTexte(titre)}</span>
          <span class="card-foot">
            <span class="card-dist-wrap"><span class="card-dist">${nombre(s.distance)}<small>m</small></span><span class="card-time">${ICONE_CHRONO}${duree}</span></span>
            <span class="card-stroke"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(nomme(s.nagePrincipale))}</span>
          </span>
          <span class="card-kit">${ICONE_SAC}<span class="visually-hidden">${bi("Matériel :", "Gear:")} </span>${materiel}</span>
        </span>
      </a>
      ${mienne ? "" : `<button type="button" class="card-favori" data-favori="${esc(s.id)}" aria-pressed="${!!favori(s.id)}" aria-label="${bi("Mettre en favori :", "Add to favorites:")} ${esc(titre)}" title="${titreFavori(!!favori(s.id))}">${ICONE_FAVORI}</button>`}
    </li>`;
}

/** Les numéros à montrer, 0 pour « … » : toujours sept places au plus, pour que la barre ne saute pas. */
function numerosPages(n: number, c: number): number[] {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  if (c <= 4) return [1, 2, 3, 4, 5, 0, n];
  if (c >= n - 3) return [1, 0, n - 4, n - 3, n - 2, n - 1, n];
  return [1, 0, c - 1, c, c + 1, 0, n];
}

function barrePages(n: number, c: number) {
  const nav = document.getElementById("pages")!;
  nav.hidden = n <= 1;
  if (n <= 1) {
    nav.innerHTML = "";
    return;
  }
  const numeros = numerosPages(n, c)
    .map((p) =>
      p === 0
        ? `<li class="pager-gap" aria-hidden="true">…</li>`
        : `<li><button type="button" class="pager-n" data-page="${p}" aria-label="Page ${p}"${p === c ? ` aria-current="page"` : ""}>${p}</button></li>`,
    )
    .join("");
  nav.innerHTML = `
    <button type="button" class="pager-step" data-page="${c - 1}"${c === 1 ? " disabled" : ""} aria-label="${bi("Page précédente", "Previous page")}">${ICONE_PRECEDENT}<span class="pager-word">${bi("Précédente", "Previous")}</span></button>
    <ol class="pager-nums">${numeros}</ol>
    <span class="pager-where">Page ${c} ${bi("sur", "of")} ${n}</span>
    <button type="button" class="pager-step" data-page="${c + 1}"${c === n ? " disabled" : ""} aria-label="${bi("Page suivante", "Next page")}"><span class="pager-word">${bi("Suivante", "Next")}</span>${ICONE_SUIVANT}</button>`;
}

function rendreListe() {
  rendreRelecture();
  if (etat.vue === "soumises") return; // une page à elle, sans cartes
  const res = filtrer();
  const nbPages = Math.max(1, Math.ceil(res.length / PAR_PAGE));
  etat.page = Math.min(Math.max(1, etat.page), nbPages);
  const debut = (etat.page - 1) * PAR_PAGE;
  const page = res.slice(debut, debut + PAR_PAGE);
  // réécrit seulement s'il change : sinon le lecteur d'écran réannonce le même nombre à chaque frappe
  const compte = document.getElementById("compte")!;
  const texteCompte = res.length
    ? `<span class="count-n">${nombre(res.length)}</span> ${motSeance(res.length)}`
    : AUCUNE_SEANCE;
  if (compte.dataset.texte !== texteCompte) {
    compte.innerHTML = texteCompte;
    compte.dataset.texte = texteCompte;
  }
  document.getElementById("voir-n")!.textContent =
    res.length === 0 ? AUCUNE_SEANCE
    : res.length === 1 ? bi("Afficher la séance", "Show the workout")
    : bi(`Afficher les ${nombre(res.length)} séances`, `Show ${nombre(res.length)} workouts`);
  barrePages(nbPages, etat.page);
  document.getElementById("liste")!.innerHTML = res.length ? page.map(carte).join("") : etatVideHtml();
}

/** Rien ne correspond : on dit pourquoi (la recherche, les filtres, la catégorie) et on propose d'en retirer. */
function etatVideHtml() {
  if (etat.vue === "mes")
    return `<li class="empty">
      <p class="empty-title">${bi("Tu n'as pas encore écrit de séance.", "You haven't written a workout yet.")}</p>
      <p>${bi("Écris-la comme sur une feuille, « 4 × 50 dos » : les mètres et la durée se comptent tout seuls. Elle reste privée tant que tu ne la soumets pas aux coachs.", "Write it as you would on paper: the meters and the duration add up by themselves. It stays private until you submit it to the coaches.")}</p>
      <div class="empty-actions"><a class="btn" href="${PAGE_EDITEUR}#/creer">${bi("Créer une séance", "Write a workout (in French)")}</a></div>
    </li>`;
  if (etat.favoris && !favorisPresents().length)
    return `<li class="empty">
      <p class="empty-title">${bi("Tu n'as pas encore de favori.", "You don't have any favorites yet.")}</p>
      <p>${bi("Appuie sur le marque-page d'une séance : elle t'attendra ici, sur cet appareil.", "Tap the bookmark on a workout: it will be waiting for you here, on this device.")}</p>
      <div class="empty-actions"><button type="button" class="btn" data-action="tout-effacer">${bi("Voir toutes les séances", "See all the workouts")}</button></div>
    </li>`;
  const filtres = nbFiltres();
  const categorie = CATEGORIES.find((c) => c.val === etat.objectif && c.val);
  const raisons: string[] = [];
  if (etat.q) raisons.push(bi(`la recherche « ${esc(etat.q)} »`, `the search “${esc(etat.q)}”`));
  if (filtres) raisons.push(filtres > 1 ? `${filtres} ${bi("filtres", "filters")}` : bi("un filtre", "one filter"));
  if (categorie) raisons.push(bi(`la catégorie « ${esc(categorie.label)} »`, `the category “${esc(categorie.label)}”`));
  if (etat.favoris) raisons.push(bi("tes favoris seulement", "your favorites only"));
  const actions = [
    etat.q ? `<button type="button" class="btn btn-ghost" data-action="effacer-recherche">${bi("Effacer la recherche", "Clear the search")}</button>` : "",
    filtres ? `<button type="button" class="btn btn-ghost" data-action="effacer-filtres">${bi("Retirer les filtres", "Remove the filters")}</button>` : "",
    raisons.length > 1 || categorie || etat.favoris ? `<button type="button" class="btn" data-action="tout-effacer">${bi("Tout effacer", "Clear all")}</button>` : "",
  ].join("");
  const conseil = etat.q
    ? bi("Essaie un autre mot : « jambes », « pyramide », « 10x100 », « palmes »…", "Try another word: “kick”, “pyramid”, “10x100”, “fins”…")
    : bi("Retire un critère pour voir plus de séances.", "Remove a filter to see more workouts.");
  return `<li class="empty">
      <p class="empty-title">${bi("Aucune séance avec", "No workouts with")} ${raisons.join(", ").replace(/, ([^,]*)$/, bi(" et $1", " and $1")) || bi("ces critères", "these filters")}.</p>
      <p>${conseil}</p>
      <div class="empty-actions">${actions}</div>
    </li>`;
}

function resumePastille(g: Groupe) {
  const v = etat[g];
  if (!v.length) return NOM_GROUPE[g];
  if (v.length > 1) return `${NOM_GROUPE[g]} · ${v.length}`;
  if (g === "distances") return TRANCHES.find((t) => t.val === v[0])!.label;
  if (g === "durees") return CRENEAUX.find((t) => t.val === v[0])!.label;
  if (g === "niveaux") return DIFFICULTES[DIFFICULTES_SLUG.indexOf(v[0])] ?? v[0];
  return nomme(v[0]);
}

/** Met à jour, sans les reconstruire, tous les contrôles : catégories, pastilles, options et leurs nombres. */
function synchroniserControles() {
  const q = document.getElementById("q") as HTMLInputElement;
  if (document.activeElement !== q) q.value = etat.q;
  (document.getElementById("tri") as HTMLSelectElement).value = etat.tri;

  const parObjectif = compterOptions("objectif");
  document.querySelectorAll<HTMLButtonElement>(".cat").forEach((b) => {
    const v = b.dataset.obj!;
    b.setAttribute("aria-pressed", String(v === etat.objectif));
    const vide = v !== "" && !parObjectif.get(v);
    b.toggleAttribute("data-vide", vide);
    if (vide) b.setAttribute("aria-description", bi("aucune séance avec ces filtres", "no workouts with these filters"));
    else b.removeAttribute("aria-description");
  });

  for (const g of GROUPES) {
    const c = compterOptions(g);
    document.querySelectorAll<HTMLButtonElement>(`.opt[data-cle="${g}"]`).forEach((b) => {
      const n = c.get(b.dataset.val!) ?? 0;
      const actif = etat[g].includes(b.dataset.val!);
      b.querySelector(".opt-n")!.textContent = b.classList.contains("tile") ? `${nombre(n)} ${motSeance(n)}` : nombre(n);
      b.setAttribute("aria-pressed", String(actif));
      b.disabled = n === 0 && !actif;
      // une option qu'aucune séance du catalogue n'a (« Spécialité ») n'est pas proposée
      b.hidden = !actif && !existe(g, b.dataset.val!);
    });
    const pill = document.querySelector<HTMLButtonElement>(`.pill[data-groupe="${g}"]`)!;
    pill.querySelector(".pill-label")!.textContent = resumePastille(g);
    pill.toggleAttribute("data-actif", etat[g].length > 0);
  }

  const n = nbFiltres();
  document.getElementById("nb-filtres")!.textContent = n ? String(n) : "";
  document.getElementById("effacer")!.hidden = n === 0 && !etat.q && !etat.objectif;
  const pastille = document.getElementById("voir-favoris")!;
  pastille.setAttribute("aria-pressed", String(etat.favoris));
  pastille.toggleAttribute("data-actif", etat.favoris);
  const nb = favorisPresents().length;
  pastille.querySelector(".pill-label")!.textContent = nb ? `${FAVORIS_TEXTE} · ${nb}` : FAVORIS_TEXTE;
  majVue();
  void majMontre();
}

/** Ce qui dépend de la page ouverte (catalogue, « Mes séances », séances soumises) : titre, pastille, bandeau du code. */
function majVue() {
  if (etat.vue) document.documentElement.dataset.vue = etat.vue;
  else delete document.documentElement.dataset.vue;
  const pastille = document.getElementById("voir-vue")!, neuf = pastille.querySelector<HTMLElement>(".pill-neuf")!;
  pastille.setAttribute("aria-pressed", String(!!etat.vue));
  pastille.toggleAttribute("data-actif", !!etat.vue);
  const nb = ENTRAINEUR ? (soumises?.length ?? 0) : mesSeances().length, nom = ENTRAINEUR ? "À valider" : MES_SEANCES;
  pastille.querySelector(".pill-label")!.textContent = nb ? `${nom} · ${nb}` : nom;
  // un point jaune : un coach a répondu, ou des séances attendent l'entraîneur
  const reponses = ENTRAINEUR ? 0 : mesSeances().filter(aLire).length;
  neuf.hidden = ENTRAINEUR ? !nb : !reponses;
  neuf.innerHTML = reponses ? `<span class="visually-hidden">${bi("Un coach a répondu", "A coach has answered")}</span>` : "";
  const relire = document.getElementById("a-relire");
  if (relire) {
    relire.hidden = !nb || etat.vue === "soumises";
    const annonce = annonceSoumises(soumises ?? []);
    if (relire.dataset.dessin !== annonce) relire.innerHTML = relire.dataset.dessin = annonce;
  }
  document.querySelector(".hero-creer")?.classList.toggle("btn-ghost", etat.vue !== "mes");
  const place = document.getElementById("carnet")!, contenu = etat.vue === "mes" ? bandeauCode() : "";
  place.hidden = !contenu;
  // redessiné seulement s'il change : un code à moitié tapé reste là
  if (place.dataset.dessin !== contenu) {
    place.innerHTML = contenu;
    place.dataset.dessin = contenu;
  }
  majSousTitre();
}

function ouvrirVue(vue: Etat["vue"]) {
  etat.vue = vue;
  if (vue) etat.favoris = false;
  fermerPop(false);
  maj();
  document.title = titrePage();
}
const titrePage = () =>
  etat.vue === "mes" ? `${MES_SEANCES} · ESWIM`
  : etat.vue ? "À valider · ESWIM"
  : ENTRAINEUR ? "Espace entraîneurs · ESWIM"
  : bi("ESWIM · Entraînements", "ESWIM · Swim workouts");

/** Après un changement de filtre, de recherche ou de tri : on repart de la première page. */
function maj(remonter = true, garderPage = false) {
  if (!garderPage) etat.page = 1;
  synchroniserControles();
  rendreListe();
  ecrireUrl(etat);
  if (remonter && !document.querySelector("dialog[open]")) remonterAuxResultats();
}

/** Change de page sans toucher aux filtres, remonte en haut de la liste et y place le focus du clavier. */
function allerPage(p: number) {
  etat.page = p;
  rendreListe();
  ecrireUrl(etat);
  remonterAuxResultats();
  document.getElementById("liste")!.focus({ preventScroll: true });
}

/** Après un changement, si le haut de la liste est passé sous les barres collantes, on y revient. */
function remonterAuxResultats() {
  const barres =
    document.querySelector<HTMLElement>(".topbar")!.offsetHeight + document.querySelector<HTMLElement>(".cats")!.offsetHeight;
  const haut = document.getElementById("resultats")!.getBoundingClientRect().top + scrollY - barres;
  if (scrollY > haut + 1) window.scrollTo({ top: haut });
}

// ---------- Fiche d'une séance ----------

/** Les trois cartes en haut de la fiche : l'originale, la version vers 2 000 m et celle vers 1 000 m. */
function cartesVersions(o: Seance, active: Version) {
  const v = versions[o.id] ?? {};
  const carteV = (cle: Version, nom: string, dist: number | undefined, absente: string) => {
    if (dist === undefined)
      return `<li><span class="version version-off"><span class="version-nom">${nom}</span><span class="version-dist version-absente">${absente}</span></span></li>`;
    const href = cle === "originale" ? `#/seance/${o.id}` : `#/seance/${o.id}/${cle}`;
    const blocsV = cle === "originale" ? o.blocs : v[cle]!.blocs;
    const duree = texteDuree(dureeEstimee({ distance: dist, blocs: blocsV }));
    return `<li><a class="version" href="${href}" data-version${cle === active ? ` aria-current="page"` : ""}>
      <span class="version-nom">${nom}</span><span class="version-dist">${nombre(dist)}<small>m</small></span><span class="version-time">≈ ${duree}</span></a></li>`;
  };
  // pas de version 2 000 m quand l'originale en est déjà proche, ni de version 1 000 m pour une séance déjà courte
  const absente = (seuil: number) => (o.distance < seuil ? bi("Déjà proche de l'originale", "Already close to the original") : bi("Pas encore écrite", "Not written yet"));
  return `<ul class="versions" aria-label="${bi("Versions de la séance", "Workout versions")}">
    ${carteV("originale", bi("Originale", "Original"), o.distance, "")}
    ${carteV("2000", bi("Version 2\u00a0000\u00a0m", "2,000\u00a0m version"), v["2000"]?.distance, o.distance < 2000 ? bi("Plus courte que 2 000 m", "Shorter than 2,000 m") : absente(2400))}
    ${carteV("1000", bi("Version 1\u00a0000\u00a0m", "1,000\u00a0m version"), v["1000"]?.distance, absente(1250))}
  </ul>`;
}

/** Une ligne de série : les mots expliqués, et la quantité du début (« 4 × 150 », « 400 », « 5 × ») en gras. */
function ligneHtml(texte: string) {
  const html = typo(texteAvecTermes(tx(texte)));
  const lu = lireLigne(texte).type;
  if (lu === "groupe") return html.replace(/^(\d+\s*(?:[×x]|tours?|fois|séries?|rounds?|times|sets?))/, `<b class="serie">$1</b>`);
  return lu === "distance" ? html.replace(/^(\d+(?:\s*[×x]\s*\d+)?)/, `<b class="serie">$1</b>`) : html;
}

/** Les mots du lexique présents dans la séance, rappelés sous le total. */
function lexiqueHtml(s: Seance) {
  const termes = termesDe([...s.notes, ...s.blocs.flatMap((b) => [b.volume, ...b.lignes.map((l) => l.texte)])].map(tx));
  if (!termes.length) return "";
  return `
    <details class="lexique">
      <summary>${ICONE_LIVRE}<span>${bi("Les mots de cette séance", "Swim terms in this workout")} (${termes.length})</span>${ICONE_CHEVRON}</summary>
      <dl>${termes.map((t) => `<dt>${esc(t.mot)}</dt><dd>${esc(t.definition)}</dd>`).join("")}</dl>
    </details>`;
}

/** Partager (téléphone) ou copier le lien (ordinateur). */
const peutPartager = () => typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;

/**
 * Les montres Garmin sont à l'essai (« Montre Garmin » sur une fiche, et leur nom dans le bandeau des favoris) : rien ne
 * s'en voit avant une visite par `/?montre`, que l'appareil retient. Pour les ouvrir à tous, retirer cette fonction.
 * Les Galaxy Watch, elles, sont proposées à tout le monde.
 */
function garminProposee(): boolean {
  const oui = import.meta.env.DEV || ADRESSE.has("montre");
  try {
    if (oui) localStorage.setItem("eswim-montre-essai", "1");
    return oui || !!localStorage.getItem("eswim-montre-essai");
  } catch {
    return oui; // stockage refusé
  }
}

/** La séance de la fiche ouverte (l'originale) et la version affichée : pour « Montre Garmin ». */
let affichee: { originale: Seance; version: Version } | undefined;

/** Ce que la fiche d'une séance personnelle a de différent. */
interface Particularite {
  chemin: string;
  panneau: string;
  versions?: string;
  actions: string;
  /** Les lignes à surligner (« bloc:ligne ») : celles que le coach a changées. */
  neuves?: Set<string>;
}

/** Les séries, bloc par bloc. `ancre` : le début des identifiants où mène le déroulé de la fiche. */
const blocsHtml = (s: Seance, ancre = "", neuves?: Set<string>) => `
        <div class="blocs">
          ${s.blocs
            .map(
              (b, i) => `
            <section class="bloc"${ancre ? ` id="${ancre}${i}"` : ""}>
              ${b.titre ? `<h3><span class="bloc-name">${esc(titreEn(b.titre))}</span>${/\d/.test(b.volume) ? `<span class="bloc-vol">${esc(tx(b.volume))}</span>` : ""}</h3>` : ""}
              ${b.volume && !/\d/.test(b.volume) ? `<p class="bloc-note">${texteAvecTermes(tx(b.volume))}</p>` : ""}
              ${b.lignes.length ? `<ul>${b.lignes.map((l, j) => `<li style="--d:${l.niveau}"${neuves?.has(`${i}:${j}`) ? ' class="ligne-neuve"' : ""}>${ligneHtml(l.texte)}</li>`).join("")}</ul>` : ""}
            </section>`,
            )
            .join("")}
        </div>`;
/** Le matériel et les consignes, écrits au-dessus des séries. */
const consignesHtml = (s: Seance) => `
        ${
          s.materiel.length || s.materielTexte
            ? `<p class="sheet-note"><b>${bi("Matériel :", "Gear:")}</b> ${esc(materielEcrit(s))}</p>`
            : ""
        }
        ${s.notes.map((n) => `<p class="sheet-note">${typo(texteAvecTermes(tx(n)))}</p>`).join("")}`;

function rendreDetail(o: Seance, version: Version = "originale", x?: Particularite) {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  fermerBassin();
  dlg.classList.remove("bassin-dialog");
  const v = version === "originale" ? undefined : versions[o.id]?.[version];
  const s: Seance = v ? { ...o, ...v, titre: v.titre ?? o.titre, materielTexte: v.materielTexte } : o;
  affichee = { originale: o, version: v ? version : "originale" };
  const blocs = blocsMesures(s);
  const legende = legendeNages(s.nages);
  const modif = ENTRAINEUR && !x ? modifs[v ? `v:${o.id}:${version}` : `s:${o.id}`] : undefined;
  const ajoutee = !seancesOriginales.some((x) => x.id === o.id);
  const chemin = x?.chemin ?? `#/seance/${o.id}${v ? "/" + version : ""}`;
  const lien = peutPartager() ? bi("Partager", "Share") : bi("Copier le lien", "Copy link");
  dlg.innerHTML = `
    <article class="sheet">
      <header class="sheet-head">
        <div class="sheet-head-top">
          <span class="sheet-level">${barresDifficulte(difficulte(s))}${esc(libelleNiveau(s))}</span>
          <button type="button" class="sheet-close" data-action="fermer" aria-label="${bi("Fermer la séance", "Close the workout")}">${ICONE_CROIX}</button>
        </div>
        <h2 id="detail-titre" tabindex="-1">${escTexte(titreEn(s.titre))}</h2>
        <div class="sheet-facts">
          <span class="sheet-dist">${nombre(s.distance)}<small>m</small></span>
          <span class="sheet-fact" title="${TITRE_GROUPE.durees}">${ICONE_CHRONO}<span class="visually-hidden">${bi("Durée estimée :", "Estimated duration:")} </span>≈ ${texteDuree(dureeEstimee(s))}</span>
          <span class="sheet-fact"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(nomme(s.nagePrincipale))}</span>
          ${objectifsHtml(s, "sheet-fact")}
        </div>
        ${x ? (x.versions ?? "") : cartesVersions(o, v ? version : "originale")}
      </header>

      <div class="sheet-body">
        ${x?.panneau ?? ""}
        ${
          modif
            ? `<p class="sheet-modif">${ajoutee && !v ? "Ajoutée" : "Modifiée"} par ${esc(modif.auteur)} ${quand(modif.date)}.</p>`
            : ""
        }
        <div class="sheet-overview">
          <div>
            <h3 class="sheet-h">${bi("Déroulé", "Outline")}</h3>
            <ol class="legend legend-plan">
              ${blocs
                .map(
                  (b) =>
                    `<li><button type="button" class="plan-lien" data-bloc="${b.i}"><span>${esc(b.titre)}</span><b>${metres(Math.round(b.m))}</b></button></li>`,
                )
                .join("")}
            </ol>
          </div>
          <div>
            <h3 class="sheet-h">${bi("Nages", "Strokes")}</h3>
            ${barreNages(s.nages)}
            ${legende ? `<ul class="legend">${legende}</ul>` : `<p class="legend-empty">${bi("Nage au choix ou non précisée.", "Choice of stroke, or not specified.")}</p>`}
          </div>
        </div>

        ${consignesHtml(s)}
        ${
          s.source
            ? `<p class="sheet-note"><b>${bi("Source :", "Source:")}</b> ${bi("d'après une séance de", "adapted from a workout by")} <a href="${esc(s.source.url)}" target="_blank" rel="noopener">${
              s.source.site ? `${esc(s.source.compte)} (${esc(s.source.site)})` : `@${esc(s.source.compte)} ${bi("sur", "on")} Instagram`
            }</a>.</p>`
            : ""
        }
        ${s.proposee ? `<p class="sheet-note"><b>${bi("Proposée par", "Submitted by")}</b> ${s.proposee.par ? esc(s.proposee.par) : bi("un nageur du club", "a swimmer from the club")}.</p>` : ""}

${blocsHtml(s, "bloc-", x?.neuves)}

        <div class="sheet-total"><span>Total</span><span>${metres(s.distance)}</span></div>
        ${lexiqueHtml(s)}
      </div>

      <footer class="sheet-actions${x ? " sheet-actions-perso" : ""}">
        ${x ? x.actions : `<button type="button" class="btn btn-ghost" data-action="lien" title="${lien}">${peutPartager() ? ICONE_PARTAGER : ICONE_LIEN}<span>${lien}</span></button>
        <button type="button" class="btn btn-ghost" data-action="imprimer" title="${bi("Imprimer", "Print")}">${ICONE_IMPRIMER}<span>${bi("Imprimer", "Print")}</span></button>
        ${garminProposee() ? `<button type="button" class="btn btn-ghost btn-garmin" data-action="garmin" title="${bi("Montre Garmin", "Garmin watch")}" aria-haspopup="dialog">${ICONE_MONTRE}<span>${bi("Montre Garmin", "Garmin watch")}</span></button>` : ""}
        ${ENTRAINEUR ? `<a class="btn btn-ghost btn-modifier" href="${chemin}/modifier">${ICONE_CRAYON}<span>Modifier</span></a>` : ""}
        ${boutonFavori(o.id, v ? version : "originale")}
        <a class="btn btn-suivre" href="${chemin}/bassin" data-action="bassin">${ICONE_SUIVRE}<span>${SUIVRE}</span></a>`}
      </footer>
    </article>`;
  if (!dlg.open) {
    dlg.showModal();
    document.getElementById("detail-titre")?.focus({ preventScroll: true });
  }
  dlg.scrollTop = 0;
  rendreImpression(s, o, v ? version : "originale");
}

// ---------- Mode bassin ----------

/** Vrai quand on est entré dans le mode bassin depuis la fiche : « Quitter » revient alors en arrière dans l'historique. */
let bassinPousse = false;

function ouvrirSuivi(o: Seance, version: Version, fiche = `#/seance/${o.id}${version !== "originale" && versions[o.id]?.[version] ? "/" + version : ""}`) {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const v = version === "originale" ? undefined : versions[o.id]?.[version];
  const s: Seance = v ? { ...o, ...v, titre: v.titre ?? o.titre } : o;
  document.getElementById("impression")!.replaceChildren();
  ouvrirBassin({
    dlg,
    cle: `eswim-bassin:${o.id}:${v ? version : "originale"}`,
    titre: titreEn(s.titre),
    distance: s.distance,
    duree: texteDuree(dureeEstimee(s)),
    blocs: s.blocs,
    quitter: () => {
      if (bassinPousse) {
        bassinPousse = false;
        history.back();
      } else {
        history.replaceState(history.state, "", fiche);
        route();
      }
    },
  });
  document.title = `${titreEn(s.titre)} · ${bi("au bassin", "at the pool")} · ESWIM`;
}

// ---------- Séances personnelles et séances soumises ----------

const IMPRIMER = () => `<button type="button" class="btn btn-ghost" data-action="imprimer" title="${bi("Imprimer", "Print")}">${ICONE_IMPRIMER}<span>${bi("Imprimer", "Print")}</span></button>`;

/** La liste, la fiche ouverte et l'adresse, après un changement dans le carnet ou une réponse. */
function apresChangement(hash: string, message = "") {
  fermerEditeur();
  maj(false, true);
  history.replaceState(null, "", hash || location.pathname + location.search);
  route();
  // une fois la petite fenêtre fermée (« Refuser », « Soumettre ») : le message ne disparaît pas avec elle
  if (message) setTimeout(() => annoncer(message));
}

/** La fiche, l'éditeur ou le mode bassin d'une séance personnelle ou soumise. Faux si elle n'est pas là. */
function ouvrirParticuliere([, genre, id, quoi, fin]: string[], hashAvant: string): boolean {
  const mienne = genre === "ma-seance" && !ENTRAINEUR ? maSeance(id) : undefined;
  const soumise = genre === "soumise" && ENTRAINEUR ? soumises?.find((x) => x.id === id) : undefined;
  if (!mienne && !soumise) return false;
  fermerPop(false);
  if (soumise && etat.vue !== "soumises") {
    etat.vue = "soumises";
    etat.favoris = false;
    maj(false);
  }
  if (fin === "bassin" && mienne) {
    fermerEditeur();
    ouvrirSuivi(affichable(mienne), "originale", `#/ma-seance/${id}`);
    return true;
  }
  fermerBassin();
  if (mienne && fin === "modifier" && !ANGLAIS && mienne.etat !== "soumise" && mienne.etat !== "publique") {
    if (!editeurOuvert()) ecrireLaMienne(mienne);
    return true;
  }
  if (soumise && quoi === "proposer") {
    if (!editeurOuvert()) proposerModifs(soumise);
    return true;
  }
  fermerEditeur();
  if (soumise) {
    const dlg = document.getElementById("detail") as HTMLDialogElement;
    if (dlg.open) dlg.close();
    rendreRelecture();
    retenirDepart(hashAvant);
    document.title = `${soumise.seance.titre} · À valider · ESWIM`;
    // sur un écran étroit, la séance prend la place de la liste
    if (!cote.matches) document.getElementById("rel-titre")?.focus({ preventScroll: true });
    return true;
  }
  if (mienne) {
    const duCoach = quoi === "coach" && !!mienne.proposition;
    const libre = mienne.etat !== "soumise" && mienne.etat !== "publique";
    rendreDetail(duCoach ? { ...mienne.proposition!, id } : affichable(mienne), "originale", {
      chemin: `#/ma-seance/${id}`,
      panneau: panneauAuteur(mienne, duCoach),
      versions: deuxVersions(mienne, duCoach),
      neuves: duCoach ? changements(mienne.seance, mienne.proposition!).neuves : undefined,
      actions: duCoach
        ? IMPRIMER()
        : `${IMPRIMER()}
        ${libre ? `<a class="btn btn-ghost" href="${PAGE_EDITEUR}#/ma-seance/${id}/modifier">${ICONE_CRAYON}<span>${bi("Modifier", "Edit (in French)")}</span></a>` : ""}
        <a class="btn btn-suivre" href="#/ma-seance/${id}/bassin" data-action="bassin">${ICONE_SUIVRE}<span>${SUIVRE}</span></a>`,
    });
    if (aLire(mienne)) {
      noterLue(mienne);
      majVue();
    }
  }
  document.title = `${document.getElementById("detail-titre")!.textContent} · ESWIM`;
  retenirDepart(hashAvant);
  return true;
}

// ---------- « À valider » ----------

/** La place d'avoir la liste et la séance côte à côte ; sinon, l'une puis l'autre. Même seuil que dans style.css. */
const cote = matchMedia("(min-width: 901px)");
const enLecture = () => location.hash.match(/^#\/soumise\/([0-9a-f]{16})$/)?.[1];

/** La séance à lire : ses chiffres, ses séries, et les trois réponses qui restent sous les yeux. */
function relireHtml(x: Soumise, n: number) {
  const s = affichable(x), legende = legendeNages(s.nages);
  return `
    <article class="rel-fiche" data-soumise="${x.id}" aria-labelledby="rel-titre">
      <div class="rel-corps">
        <button type="button" class="link rel-retour" data-rel="liste">${ICONE_PRECEDENT}<span>${n > 1 ? `Les ${n} séances à valider` : "La liste"}</span></button>
        <h2 id="rel-titre" class="rel-titre" tabindex="-1">${escTexte(s.titre)}</h2>
        <p class="rel-auteur">Proposée par ${x.nom ? `<b>${esc(x.nom)}</b>` : "un nageur qui n'a pas donné son nom"}, reçue ${quand(x.soumise)}.</p>
        <div class="rel-faits">
          <span class="rel-dist">${nombre(s.distance)}<small>m</small></span>
          <span class="rel-fait" title="${TITRE_GROUPE.durees}">${ICONE_CHRONO}<span class="visually-hidden">Durée estimée : </span>≈ ${texteDuree(dureeEstimee(s))}</span>
          <span class="rel-fait">${barresDifficulte(difficulte(s))}${DIFFICULTES[difficulte(s)]}</span>
          ${objectifsHtml(s, "rel-fait")}
        </div>
        ${reponseAvant(x)}
        <div class="rel-nages">${barreNages(s.nages)}${legende ? `<ul class="legend">${legende}</ul>` : '<p class="legend-empty">Nage au choix ou non précisée.</p>'}</div>
        ${consignesHtml(s)}
        ${blocsHtml(s)}
        ${lexiqueHtml(s)}
      </div>
      <footer class="rel-reponse">
        <p>Acceptée, elle est publique tout de suite${x.nom ? `, au nom de ${esc(x.nom.replace(/\.$/, ""))}` : ""}.</p>
        <button type="button" class="btn btn-ghost" data-perso="refuser">Refuser</button>
        <a class="btn btn-ghost" href="#/soumise/${x.id}/proposer">${ICONE_CRAYON}<span>Proposer des modifications</span></a>
        <button type="button" class="btn" data-perso="accepter">Accepter et publier</button>
      </footer>
    </article>`;
}

/** Toute la page « À valider » : la file à gauche, la séance à droite (la première, tant qu'on n'en a pas choisi). */
function rendreRelecture() {
  const place = document.getElementById("relecture");
  if (!place) return;
  const ici = etat.vue === "soumises", choisie = ici ? soumises?.find((x) => x.id === enLecture()) : undefined;
  if (!ici && !place.hidden) document.getElementById("impression")!.replaceChildren();
  place.hidden = !ici;
  const quittee = choisie ? undefined : place.dataset.ouverte;
  place.dataset.ouverte = choisie?.id ?? "";
  document.documentElement.toggleAttribute("data-lecture", !!choisie);
  if (!ici) return;
  const lue = choisie ?? soumises?.[0];
  place.toggleAttribute("data-vide", !lue);
  const contenu = lue
    ? `<nav class="rel-file" aria-label="Séances à valider">${fileSoumises(soumises!, choisie || cote.matches ? lue.id : "")}</nav>${relireHtml(lue, soumises!.length)}`
    : `<div class="rel-rien">
        <p class="empty-title">${soumises ? "Rien à valider." : "Chargement des séances à valider…"}</p>
        <p>${soumises ? "Quand un nageur soumet une séance, elle arrive ici." : "Si rien n'arrive, vérifie que tu es connecté et que tu as du réseau."}</p>
      </div>`;
  // redessiné seulement s'il change : la place dans la page et le mot ouvert du lexique restent
  if (place.dataset.dessin !== contenu) {
    const dansLaFile = document.activeElement?.closest(".rel-file");
    fermerBulle();
    place.innerHTML = contenu;
    place.dataset.dessin = contenu;
    if (dansLaFile) place.querySelector<HTMLElement>(".rel-lien[aria-current]")?.focus({ preventScroll: true });
  }
  if (lue) rendreImpression(affichable(lue), affichable(lue), "originale");
  // revenu à la liste : au clavier, on repart de la séance qu'on vient de lire
  if (quittee && !cote.matches) place.querySelector<HTMLElement>(`.rel-lien[href$="${quittee}"]`)?.focus({ preventScroll: true });
}

/** En haut de la séance qu'on vient d'ouvrir, si on avait descendu la page. */
function remonterRelecture() {
  const haut = document.getElementById("relecture")!.getBoundingClientRect().top + scrollY - document.querySelector<HTMLElement>(".topbar")!.offsetHeight;
  if (scrollY > haut) window.scrollTo({ top: haut });
}

function brancherRelecture() {
  // fenêtre élargie ou tablette tournée : la séance lue est marquée dans la file, ou ne l'est plus
  cote.addEventListener("change", rendreRelecture);
  document.getElementById("relecture")?.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const terme = el.closest<HTMLElement>(".terme");
    if (terme) return montrerBulle(terme);
    if (!el.closest("#bulle")) fermerBulle();
    const reponse = el.closest<HTMLElement>(".rel-reponse .btn");
    if (reponse && performance.now() < pasAvant) return e.preventDefault();
    if (reponse?.dataset.perso) return void agir(reponse as HTMLButtonElement);
    if (el.closest("[data-rel=liste]")) return fermerDetail();
    const lien = el.closest<HTMLAnchorElement>(".rel-lien");
    // côte à côte, passer d'une séance à l'autre ne s'empile pas dans l'historique : « Retour » quitte la page
    if (lien && cote.matches && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
      e.preventDefault();
      history.replaceState(history.state, "", lien.getAttribute("href"));
      route();
      remonterRelecture();
    } else if (lien) requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  });
}

/** La suivante prend la place de celle qui vient de recevoir sa réponse : un double-clic ne doit pas y répondre aussi. */
let pasAvant = 0;

/** Après une réponse : la séance suivante s'ouvre, ou la liste revient quand elles ne sont pas côte à côte. */
function apresReponse(rang: number, message: string) {
  pasAvant = performance.now() + 1000;
  const suivante = cote.matches ? (soumises?.[rang] ?? soumises?.at(-1)) : undefined;
  apresChangement(suivante ? `#/soumise/${suivante.id}` : "", message);
  remonterRelecture();
  // la fenêtre du refus et celle de l'éditeur se ferment d'abord
  setTimeout(() => document.getElementById(suivante ? "rel-titre" : "titre-page")!.focus({ preventScroll: true }));
}

/** Le matériel n'est rempli que s'il a été écrit : sinon le calcul le trouve dans les lignes. */
const brouillonPerso = (s: Seance): Brouillon => ({ ...brouillonDepuis(s), materielTexte: s.materielTexte ?? "" });

/** L'éditeur du nageur : une nouvelle séance, ou une des siennes. */
function ecrireLaMienne(p?: Perso) {
  let base = p;
  ouvrirEditeur({
    dlg: document.getElementById("detail") as HTMLDialogElement,
    entete: p ? "Modifier ma séance" : "Ma séance · visible par toi seulement",
    brouillon: p ? brouillonPerso(p.seance) : brouillonVide(),
    version: false,
    objectifsChoix: OBJECTIFS_CHOIX(),
    quitter: () => {
      history.replaceState(null, "", p ? `#/ma-seance/${p.id}` : location.pathname + location.search);
      route();
    },
    retablir: p && {
      libelle: "Supprimer la séance",
      question: `Supprimer définitivement « ${p.seance.titre} » de ton carnet ?`,
      action: async () => {
        await supprimer(p);
        apresChangement("", "Séance supprimée.");
      },
    },
    enregistrer: async (b, calc) => {
      const seance = seanceDepuis(b, calc);
      if (!base) {
        const premiere = !codePerso(), s = await creer(seance);
        etat.vue = "mes";
        etat.favoris = false;
        apresChangement(`#/ma-seance/${s.id}`, premiere ? "Enregistrée. Ton code personnel est dans « Mes séances »." : "Enregistrée, visible par toi seulement.");
        return;
      }
      try {
        await corriger(base, seance);
      } catch (e) {
        const actuelle = maSeance(base.id);
        // modifiée ailleurs : le texte tapé ici reste à l'écran, et un deuxième clic le garde en connaissance de cause
        if (actuelle && actuelle.version !== base.version) {
          base = actuelle;
          throw new Error("Cette séance a changé sur un autre appareil. Enregistre encore une fois pour garder ce texte-ci.");
        }
        throw e;
      }
      apresChangement(`#/ma-seance/${base.id}`, "Enregistrée.");
    },
  });
  document.title = `${p ? `Modifier · ${p.seance.titre}` : "Créer une séance"} · ESWIM`;
}

/** L'entraîneur corrige la séance d'un nageur, qui prendra cette version ou gardera la sienne. */
function proposerModifs(s: Soumise) {
  ouvrirEditeur({
    dlg: document.getElementById("detail") as HTMLDialogElement,
    entete: "Proposer des modifications",
    brouillon: brouillonPerso(s.seance),
    version: false,
    objectifsChoix: OBJECTIFS_CHOIX(),
    mot: { etiquette: `Un mot ${s.nom ? `à ${s.nom}` : "à l'auteur"}`, placeholder: "Ex. : j'ai ajouté du souple entre les deux séries de sprint." },
    bouton: "Envoyer la proposition",
    quitter: () => {
      history.replaceState(null, "", `#/soumise/${s.id}`);
      route();
    },
    enregistrer: async (b, calc, message) => {
      const rang = soumises!.indexOf(s);
      await repondre(s, "proposer", { message, seance: seanceDepuis(b, calc) });
      apresReponse(rang, "Proposition envoyée. L'auteur la verra dans « Mes séances ».");
    },
  });
  document.title = `Proposer des modifications · ${s.seance.titre} · ESWIM`;
}

/** Envoie la réponse d'un entraîneur ; la séance quitte la liste. */
async function repondre<T>(s: Soumise, action: "accepter" | "refuser" | "proposer", corps: object = {}): Promise<T> {
  try {
    const r = await api<T>("POST", `/admin/api/soumises/${s.id}/${action}`, { version: s.version, ...corps });
    soumises = soumises?.filter((x) => x.id !== s.id) ?? null;
    return r;
  } catch (e) {
    // un autre entraîneur a pu répondre avant : la liste, et la fiche derrière, se remettent à jour
    await chargerSoumises();
    throw e;
  }
}

async function chargerSoumises() {
  if (!compteActuel()) return;
  const cle = () => soumises?.map((s) => `${s.id}:${s.version}`).join(), avant = cle();
  try {
    soumises = await api<Soumise[]>("GET", "/admin/api/soumises");
  } catch {
    return; // sans réseau, ou plus connecté : la liste reste telle quelle
  }
  if (editeurOuvert() || cle() === avant) return;
  maj(false, true);
  // un lien direct vers une séance soumise attendait la liste ; une fiche ouverte a pu changer, ou recevoir sa réponse ailleurs
  if (location.hash.startsWith("#/soumise/")) route();
}

/** Les boutons de la fiche d'une séance personnelle ou soumise. */
async function agir(bouton: HTMLButtonElement) {
  const id = bouton.closest<HTMLElement>("[data-soumise]")?.dataset.soumise ?? location.hash.split("/")[2];
  const action = bouton.dataset.perso, hash = `#/ma-seance/${id}`;
  const p = maSeance(id), rang = soumises?.findIndex((x) => x.id === id) ?? -1, s = soumises?.[rang];
  if (action === "soumettre" && p) return demanderNom(p, async (nom) => {
    await soumettre(p, nom);
    apresChangement(hash, bi("Envoyée. Un coach va la lire.", "Sent. A coach will read it."));
  });
  if (action === "refuser" && s) return demanderRaison(s, async (message) => {
    await repondre(s, "refuser", { message });
    apresReponse(rang, "Séance refusée. L'auteur verra ta réponse.");
  });
  bouton.disabled = true;
  try {
    if (action === "reprendre" && p) {
      await reprendre(p);
      apresChangement(hash, bi("Elle est de nouveau privée.", "It's private again."));
    } else if (action === "prendre" && p) {
      await prendreVersion(p);
      apresChangement(hash, bi("Publiée : tout le monde la voit.", "Published: everyone can see it."));
      void rafraichirModifs(true);
    } else if (action === "accepter" && s) {
      const r = await repondre<{ cle: string; donnees: unknown; auteur: string; date: string }>(s, "accepter");
      modifs[r.cle] = r;
      appliquerModifs();
      apresReponse(rang, "Publiée : tout le monde la voit.");
    }
  } catch (e) {
    // la page était en retard : on montre où en est la séance
    if (p) {
      maj(false, true);
      route();
    }
    annoncer((e as Error).message);
  } finally {
    bouton.disabled = false;
  }
}

/** Le bandeau du code : copier, ouvrir un autre carnet, retirer celui-ci de l'appareil. */
function brancherCarnet() {
  const place = document.getElementById("carnet")!;
  const redessiner = (oui: boolean) => {
    saisirCode(oui);
    majVue();
    if (oui) document.getElementById("code-perso")?.focus();
  };
  place.addEventListener("click", async (e) => {
    const quoi = (e.target as HTMLElement).closest<HTMLElement>("button[data-code]")?.dataset.code;
    if (quoi === "copier")
      try {
        await navigator.clipboard.writeText(codePerso());
        annoncer(bi("Code copié", "Code copied"));
      } catch {
        annoncer(bi("Copie impossible : note le code à la main.", "Couldn't copy: write the code down."));
      }
    else if (quoi === "autre") redessiner(true);
    else if (quoi === "annuler") redessiner(false);
    else if (quoi === "oublier" && confirm(bi(`Retirer tes séances de cet appareil ? Tu les retrouveras avec ton code : ${codePerso()}. Note-le avant.`, `Remove your workouts from this device? You can get them back with your code: ${codePerso()}. Write it down first.`))) {
      oublierCarnet();
      maj();
    }
  });
  place.addEventListener("submit", async (e) => {
    e.preventDefault();
    const champ = document.getElementById("code-perso") as HTMLInputElement, erreur = place.querySelector(".montre-erreur")!, bouton = place.querySelector<HTMLButtonElement>("form .btn")!;
    erreur.textContent = "";
    champ.removeAttribute("aria-invalid");
    if (codePerso() && mesSeances().length && !confirm(bi(`Cet appareil a déjà ${mesSeances().length} ${motSeance(mesSeances().length)}, avec le code ${codePerso()}. Note ce code avant de continuer : il faudra le retaper pour les revoir.`, `This device already has ${mesSeances().length} ${motSeance(mesSeances().length)}, with the code ${codePerso()}. Write that code down before you go on: you'll need it to see them again.`))) return;
    bouton.disabled = true;
    try {
      await ouvrirCarnet(champ.value);
      saisirCode(false);
      maj();
      annoncer(bi("Voilà tes séances.", "Here are your workouts."));
    } catch (err) {
      erreur.textContent = (err as Error).message;
      champ.setAttribute("aria-invalid", "true");
      bouton.disabled = false;
      champ.focus();
    }
  });
}

/** Redemande le carnet : un coach a pu répondre, ou une séance changer sur un autre appareil. */
async function relireLeCarnet() {
  const avant = new Set(mesSeances().filter(aLire).map((p) => p.id));
  try {
    if (!(await rafraichirCarnet()) || editeurOuvert()) return;
  } catch {
    return; // sans réseau : on garde la copie de l'appareil
  }
  maj(false, true);
  const fiche = location.hash.match(/^#\/ma-seance\/([0-9a-f]{16})(\/coach)?$/);
  if (fiche && !document.querySelector(".login-dialog[open]")) route();
  if (mesSeances().some((p) => aLire(p) && !avant.has(p.id))) annoncer(bi("Un coach a répondu à ta séance.", "A coach has answered about your workout."));
}

/** La piscine du fond ne tourne pas pour rien derrière une fenêtre (mode bassin, et toutes les fenêtres sur téléphone). */
function majFond() {
  const petit = telephone.matches || "telephone" in document.documentElement.dataset;
  const plein = bassinOuvert() || (petit && !!document.querySelector("dialog[open]"));
  piscine?.masquer(plein);
}

// ---------- Mots expliqués ----------

function fermerBulle() {
  document.getElementById("bulle")?.remove();
}

function montrerBulle(terme: HTMLElement) {
  const hote = terme.closest<HTMLElement>("#detail, #relecture")!;
  const deja = document.getElementById("bulle");
  fermerBulle();
  if (deja?.dataset.pour === terme.dataset.terme + ":" + terme.textContent) return;
  const t = TERMES[Number(terme.dataset.terme)];
  if (!t) return;
  const b = document.createElement("div");
  b.className = "bulle";
  b.id = "bulle";
  b.dataset.pour = terme.dataset.terme + ":" + terme.textContent;
  b.setAttribute("role", "status");
  b.innerHTML = `<b>${esc(terme.textContent ?? t.mot)}</b>${esc(t.definition)}`;
  hote.append(b);
  const rd = hote.getBoundingClientRect();
  const rt = terme.getBoundingClientRect();
  b.style.left = `${Math.max(8, Math.min(rt.left - rd.left, rd.width - b.offsetWidth - 8))}px`;
  b.style.top = `${rt.bottom - rd.top + hote.scrollTop + 6}px`;
}

// ---------- Fiche imprimée ----------

/** La fiche papier : ce qu'il faut au bord du bassin (type, matériel, nages, séries), toujours sur une page A4. */
function rendreImpression(s: Seance, o: Seance, version: Version) {
  const el = document.getElementById("impression")!;
  const nages = Object.entries(s.nages)
    .filter(([, p]) => p > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, p]) => `<span class="imp-nage"><i class="dot ${NAGE_INFO[k]?.cls ?? ""}"></i>${esc(NAGE_INFO[k]?.label ?? k)} ${pour100(p)}</span>`)
    .join("");
  const types = s.objectifs
    .map((x) => CATEGORIES.find((c) => c.val === x))
    .filter((c) => c !== undefined)
    .map((c) => `<span class="imp-type">${c.icone}${esc(nomme(c.val))}</span>`)
    .join("");
  const materiel = materielEcrit(s);
  const info = (label: string, contenu: string) => `<div class="imp-info"><dt>${label}</dt><dd>${contenu}</dd></div>`;
  el.innerHTML = `
    <header class="imp-head">
      <div class="imp-head-txt">
        <p class="imp-kicker"><img src="${import.meta.env.BASE_URL}logo-eswim.webp" alt="" width="28" height="28">ESWIM · ${bi("Entraînement", "Workout")}${
          version === "originale" ? "" : ` · version ${metres(Number(version))} (${bi("originale :", "original:")} ${metres(o.distance)})`
        }</p>
        <h1>${escTexte(titreEn(s.titre))}</h1>
      </div>
      <p class="imp-dist">${nombre(s.distance)}<small>m</small></p>
    </header>
    <dl class="imp-infos">
      ${info(NOM_GROUPE.niveaux, `${barresDifficulte(difficulte(s))}${esc(libelleNiveau(s))}`)}
      ${info(bi("Type d'entraînement", "Workout type"), types || bi("Non précisé", "Not specified"))}
      ${info(NOM_GROUPE.materiel, materiel ? esc(materiel[0].toUpperCase() + materiel.slice(1)) : bi("Aucun", "None"))}
      ${info(bi("Nages", "Strokes"), nages || esc(nomme(s.nagePrincipale)))}
    </dl>
    ${s.notes.length ? `<div class="imp-notes">${s.notes.map((n) => `<p>${escTexte(tx(n))}</p>`).join("")}</div>` : ""}
    <div class="imp-blocs">
      ${s.blocs
        .map(
          (b) => `
        <section class="imp-bloc">
          ${b.titre ? `<h2><span>${esc(titreEn(b.titre))}</span>${/\d/.test(b.volume) ? `<b>${esc(tx(b.volume))}</b>` : ""}</h2>` : ""}
          ${b.volume && !/\d/.test(b.volume) ? `<p class="imp-bloc-note">${esc(tx(b.volume))}</p>` : ""}
          ${b.lignes.length ? `<ul>${b.lignes.map((l) => `<li style="--d:${l.niveau}">${escTexte(tx(l.texte))}</li>`).join("")}</ul>` : ""}
        </section>`,
        )
        .join("")}
    </div>
    <p class="imp-total"><span>Total</span><b>${nombre(s.distance)} m</b></p>`;
  ajusterImpression();
  document.fonts?.ready.then(ajusterImpression);
}

/** Hauteur utile d'une page A4 avec les marges de @page (297 − 2 × 12 mm), moins une petite réserve. */
const HAUTEUR_PAGE_MM = 268;

/**
 * Choisit la plus grande taille de texte qui fait tenir la fiche sur une page : d'abord sur une colonne,
 * ou sur deux si cela permet un texte nettement plus grand ; en dernier recours, la fiche entière est réduite.
 */
function ajusterImpression() {
  const el = document.getElementById("impression")!;
  if (!el.firstElementChild) return;
  el.classList.add("imp-mesure");
  const regle = document.createElement("div");
  regle.style.cssText = `position:absolute;height:${HAUTEUR_PAGE_MM}mm;width:1px`;
  el.append(regle);
  const max = regle.offsetHeight;
  regle.remove();
  el.style.removeProperty("zoom");
  /** La plus grande taille (en pt) qui tient sur `cols` colonnes, ou 0. */
  const meilleure = (cols: number, de: number, a: number) => {
    el.dataset.colonnes = String(cols);
    for (let t = de; t >= a; t -= 0.25) {
      el.style.fontSize = `${t}pt`;
      if (el.offsetHeight <= max) return t;
    }
    return 0;
  };
  const une = meilleure(1, 12, 9.5);
  // deux colonnes seulement quand une seule obligerait à écrire nettement plus petit
  const deux = une >= 11 ? 0 : meilleure(2, 12.5, 6.5);
  const [cols, taille] = une && une >= deux - 1 ? [1, une] : [2, deux || 6.5];
  el.dataset.colonnes = String(cols);
  el.style.fontSize = `${taille}pt`;
  if (el.offsetHeight > max) el.style.setProperty("zoom", String(Math.floor((max / el.offsetHeight) * 1000) / 1000));
  el.classList.remove("imp-mesure");
}

/** La piscine du fond (montée au démarrage). */
let piscine: Piscine | null = null;

/** L'adresse affichée en dernier : on y revient si l'entraîneur refuse de quitter l'éditeur. */
let hashCourant = location.hash;

/** Fiche ouverte depuis la liste : la fermer reviendra en arrière dans l'historique, pour que « Retour » ne la rouvre pas. */
function retenirDepart(hashAvant: string) {
  if (!/^#\/(seance|nouvelle|ma-seance|creer|soumise)/.test(hashAvant) && !history.state) history.replaceState({ depuisListe: true }, "");
}

function route() {
  // quitter l'éditeur (bouton retour du navigateur…) avec des changements : on demande d'abord
  if (editeurOuvert() && location.hash !== hashCourant && !peutQuitterEditeur()) {
    history.pushState(null, "", hashCourant || location.pathname + location.search);
    return;
  }
  const hashAvant = hashCourant;
  hashCourant = location.hash;
  document.getElementById("impression")!.replaceChildren();
  fermerBulle();
  const m = location.hash.match(/^#\/seance\/(\d+)(?:\/(2000|1000))?(?:\/(modifier|bassin))?$/);
  const particuliere = location.hash.match(/^#\/(ma-seance|soumise)\/([0-9a-f]{16})(?:\/(coach|proposer))?(?:\/(modifier|bassin))?$/);
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const s = m ? seances.find((x) => x.id === m[1]) : undefined;
  if (m?.[3] !== "bassin" && particuliere?.[4] !== "bassin") bassinPousse = false;
  if (ENTRAINEUR && location.hash === "#/nouvelle") {
    fermerBassin();
    fermerPop(false);
    if (!editeurOuvert()) ouvrirEdition(undefined, "originale");
  } else if (!ENTRAINEUR && !ANGLAIS && location.hash === "#/creer") {
    fermerBassin();
    fermerPop(false);
    if (!editeurOuvert()) ecrireLaMienne();
  } else if (particuliere && ouvrirParticuliere(particuliere, hashAvant)) {
    // la fiche, l'éditeur ou le mode bassin est ouvert
  } else if (ENTRAINEUR && s && m![3] === "modifier") {
    fermerBassin();
    fermerPop(false);
    if (!editeurOuvert()) ouvrirEdition(s, (m![2] as Version | undefined) ?? "originale");
  } else if (s && m![3] === "bassin") {
    fermerEditeur();
    fermerPop(false);
    ouvrirSuivi(s, (m![2] as Version | undefined) ?? "originale");
  } else if (s) {
    fermerEditeur();
    fermerPop(false);
    rendreDetail(s, (m![2] as Version | undefined) ?? "originale");
    noterVue(s.id);
    compterVue(s.id);
    document.title = `${document.getElementById("detail-titre")!.textContent} · ESWIM`;
    retenirDepart(hashAvant);
  } else {
    fermerEditeur();
    fermerBassin();
    dlg.classList.remove("bassin-dialog");
    if (dlg.open) dlg.close();
    if (m && !s && seances.length) {
      history.replaceState(null, "", location.pathname + location.search);
      hashCourant = location.hash;
      annoncer(bi("Cette séance n'existe pas, ou plus. Voici le catalogue.", "This workout doesn't exist, or no longer does. Here's the catalog."));
    }
    if (particuliere && (!ENTRAINEUR || soumises)) {
      history.replaceState(null, "", location.pathname + location.search);
      hashCourant = location.hash;
      annoncer(ENTRAINEUR ? "Cette séance n'attend plus de réponse." : bi("Cette séance n'est pas dans le carnet de cet appareil. Ouvre-le avec ton code, dans « Mes séances ».", "This workout isn't in this device's notebook. Open it with your code, in “My workouts”."));
    }
    rendreRelecture(); // de retour à la liste, sur un écran étroit
    document.title = titrePage();
  }
  majFond();
}

function fermerDetail() {
  if (history.state?.depuisListe) return history.back();
  history.pushState(null, "", location.pathname + location.search);
  route();
}

/** Un message court en bas de l'écran (lien copié, séance introuvable…), lu aussi par les lecteurs d'écran. */
function annoncer(texte: string) {
  document.getElementById("toast")?.remove();
  const t = document.createElement("div");
  t.id = "toast";
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = texte;
  // une fenêtre ouverte passe au-dessus de tout : le message va dedans pour rester visible
  const ouverte = document.querySelector<HTMLDialogElement>("dialog[open]");
  (ouverte ?? document.body).append(t);
  setTimeout(() => t.remove(), 3500);
}

// ---------- Favoris ----------

/**
 * Les séances mises en favori, gardées sur l'appareil, la dernière d'abord. La pastille « Favoris » ne montre qu'elles ;
 * la dernière s'affiche aussi en haut du catalogue, à un geste du mode bassin, même sans réseau (le site entier est
 * déjà gardé hors ligne).
 */
const FAVORIS = "eswim-favoris";
const CE_SOIR = "eswim-ce-soir"; // l'ancienne séance « gardée pour ce soir » (une seule) : elle devient le premier favori
/**
 * `montre` : ce qui va sur la montre. Rien de noté : le favori, dans sa version. `false` : rien. Une liste : ces versions-là
 * (deux au moins, dont `version`).
 */
type Favori = { id: string; version: Version; montre?: false | Version[] };
const VERSIONS: Version[] = ["originale", "2000", "1000"];

function lireFavoris(): Favori[] {
  try {
    const liste: unknown = JSON.parse(localStorage.getItem(FAVORIS) ?? `[${localStorage.getItem(CE_SOIR) ?? ""}]`);
    return (Array.isArray(liste) ? liste : [])
      .filter((f) => typeof f?.id === "string")
      .map((f) => {
        const montre = f.montre === false ? false : Array.isArray(f.montre) && VERSIONS.filter((v) => f.montre.includes(v));
        return { id: f.id, version: VERSIONS.includes(f.version) ? f.version : "originale", ...((f.montre === false || (montre && montre.length > 1)) && { montre }) };
      });
  } catch {
    return [];
  }
}

let favoris = lireFavoris();
const favori = (id: string) => favoris.find((f) => f.id === id);
/** Sans ceux dont la séance manque : retirée par un entraîneur, ou pas chargée cette fois-ci (on ne les oublie donc pas). */
const favorisPresents = () => favoris.filter((f) => seances.some((s) => s.id === f.id));

/** Retient les favoris ; faux si l'appareil refuse de stocker. */
function garderFavoris(liste: Favori[]): boolean {
  try {
    localStorage.setItem(FAVORIS, JSON.stringify(liste));
    localStorage.removeItem(CE_SOIR);
  } catch {
    return false;
  }
  favoris = liste;
  return true;
}

const titreFavori = (oui: boolean) => (oui ? bi("Retirer des favoris", "Remove from favorites") : bi("Mettre en favori", "Add to favorites"));
const etatFavori = (oui: boolean) => (oui ? bi("En favori", "In favorites") : titreFavori(false));

function boutonFavori(id: string, version: Version) {
  const oui = favori(id)?.version === version;
  return `<button type="button" class="btn btn-ghost btn-favori" data-favori="${esc(id)}" data-version="${version}" aria-pressed="${oui}">${ICONE_FAVORI}<span>${etatFavori(oui)}</span></button>`;
}

/** Ajoute ou retire une séance. `version` : celle de la fiche ; sans elle (carte, bandeau), la séance entière. */
function basculerFavori(id: string, version?: Version) {
  const avant = favori(id), autres = favoris.filter((f) => f.id !== id);
  const retirer = !!avant && (!version || avant.version === version);
  const neuf: Favori = { ...avant, id, version: version ?? "originale" };
  // plusieurs versions sur la montre : celle-ci les rejoint
  if (neuf.montre) neuf.montre = VERSIONS.filter((v) => v === neuf.version || (neuf.montre as Version[]).includes(v));
  if (!garderFavoris(retirer ? autres : [neuf, ...autres])) return annoncer(bi("Cet appareil refuse de garder tes favoris.", "This device won't let us keep your favorites."));
  // que le navigateur n'efface pas la copie hors ligne s'il manque de place
  if (!retirer) navigator.storage?.persist?.().catch(() => {});
  majFavoris();
  annoncer(
    retirer ? bi("Retirée de tes favoris.", "Removed from your favorites.")
    : avant ? bi("En favori, dans cette version.", "In your favorites, in this version.")
    : bi("Ajoutée à tes favoris.", "Added to your favorites."),
  );
}

/** Remet à jour tout ce qui montre les favoris : marque-pages, pastille, bandeau, et la liste si elle ne montre qu'eux. */
function majFavoris() {
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-favori]")) {
    const f = favori(b.dataset.favori!), oui = !!f && (!b.dataset.version || f.version === b.dataset.version);
    b.setAttribute("aria-pressed", String(oui));
    if (b.classList.contains("card-favori")) b.title = titreFavori(oui);
    else if (b.classList.contains("btn-favori")) b.querySelector("span")!.textContent = etatFavori(oui);
  }
  rendreFavori();
  synchroniserControles();
  void majMontre(true);
  if (!etat.favoris) return;
  // la carte retirée disparaît, et le bouton avec : le focus va à la liste
  rendreListe();
  if (!document.querySelector("dialog[open]")) document.getElementById("liste")!.focus({ preventScroll: true });
}

/** Le bandeau du dernier favori, dans le panneau du catalogue. */
function rendreFavori() {
  const place = document.getElementById("favori")!;
  const f = favorisPresents()[0], o = f && seances.find((x) => x.id === f.id);
  place.hidden = !o;
  if (!o) return place.replaceChildren();
  const v = f.version === "originale" ? undefined : versions[o.id]?.[f.version];
  const s: Seance = v ? { ...o, ...v, titre: v.titre ?? o.titre } : o;
  const chemin = `#/seance/${o.id}${v ? "/" + f.version : ""}`;
  place.innerHTML = `
    <span class="favori-icone">${ICONE_FAVORI}</span>
    <a class="favori-lien" href="${chemin}">
      <span class="favori-label">${favorisPresents().length > 1 ? bi("Dernier favori", "Latest favorite") : bi("Ton favori", "Your favorite")}</span>
      <span class="favori-titre">${escTexte(titreEn(s.titre))}</span>
      <span class="favori-infos">${metres(s.distance)} · ≈ ${texteDuree(dureeEstimee(s))}</span>
    </a>
    <a class="btn favori-suivre" href="${chemin}/bassin">${ICONE_SUIVRE}<span>${SUIVRE}</span></a>
    <button type="button" class="favori-retirer" data-favori="${esc(o.id)}" aria-label="${titreFavori(true)}" title="${titreFavori(true)}">${ICONE_CROIX}</button>`;
}

/** Vrai quand tout le catalogue est là, versions courtes comprises : pas avant, sinon des favoris disparaîtraient de la montre. */
let montrePossible = false;

/**
 * Le bandeau « Envoyer sur ma montre » de la vue Favoris ; `changes` : renvoyer les favoris à la montre reliée.
 */
async function majMontre(changes = false) {
  const place = document.getElementById("montre")!;
  let reliee = false;
  try {
    reliee = !!localStorage.getItem("eswim-montre");
  } catch {
    // stockage refusé : pas de favoris non plus
  }
  if (!montrePossible || (!etat.favoris && !(reliee && changes))) return void (place.hidden = true);
  try {
    const m = await import("./montre");
    m.montrer({ place, favoris: favorisComplets, choisir: choisirPourMontre, annoncer, garmin: garminProposee(), installer: installerMontre }, etat.favoris);
    if (reliee && changes) m.envoyer();
  } catch {
    place.hidden = true; // le fichier n'a pas pu se charger : le site marche sans
  }
}

/** L'appli pour Galaxy Watch : le fichier et son mode d'emploi. */
async function installerMontre() {
  try {
    (await import("./installer")).ouvrirInstaller();
  } catch {
    annoncer(bi("Impossible d'ouvrir le guide. Vérifie ta connexion et réessaie.", "The guide couldn't be opened. Check your connection and try again."));
  }
}

/** Les versions qui existent, l'originale d'abord, chacune en séance entière. */
const versionsDe = (o: Seance) =>
  VERSIONS.flatMap((version): { version: Version; seance: Seance }[] => {
    const v = version === "originale" ? undefined : versions[o.id]?.[version];
    if (version !== "originale" && !v) return [];
    return [{ version, seance: v ? { ...o, ...v, titre: v.titre ?? o.titre } : o }];
  });

/** Les favoris avec leur séance, dans la version choisie, toutes les versions possibles, et celles qui vont sur la montre. */
const favorisComplets = () =>
  favorisPresents().map((f) => {
    const o = seances.find((x) => x.id === f.id)!;
    const choix = versionsDe(o).map(({ version, seance }) => ({
      version, seance, id: version === "originale" ? String(o.id) : `${o.id}:${version}`,
      titre: titreEn(seance.titre), distance: metres(seance.distance), duree: `≈ ${texteDuree(dureeEstimee(seance))}`,
    }));
    // les versions gardées ont pu disparaître : c'est alors l'originale
    const sienne = choix.find((c) => c.version === f.version) ?? choix[0], plusieurs = choix.filter((c) => f.montre && f.montre.includes(c.version));
    return { cle: f.id, sienne, choix, montre: f.montre === false ? [] : plusieurs.length ? plusieurs : [sienne] };
  });

/** Retient les versions de chaque favori qui vont sur la montre ; faux si l'appareil refuse de stocker. */
function choisirPourMontre(voulues: Map<string, Version[]>): boolean {
  const ok = garderFavoris(
    favoris.map((f) => {
      const v = voulues.get(f.id);
      if (!v) return f; // absent du catalogue, donc de la liste : son choix ne change pas
      if (!v.length) return { id: f.id, version: f.version, montre: false };
      return { id: f.id, version: v.includes(f.version) ? f.version : v[0], ...(v.length > 1 && { montre: v }) };
    }),
  );
  rendreFavori(); // le dernier favori a pu changer de version
  return ok;
}

// ---------- Menus des pastilles (ordinateur) ----------

const telephone = matchMedia("(max-width: 640px)");
let popGroupe: Groupe | null = null;

function ouvrirPop(pill: HTMLButtonElement) {
  const g = pill.dataset.groupe as Groupe;
  if (popGroupe === g) return fermerPop();
  fermerPop(false);
  const pop = document.getElementById("pop")!;
  pop.innerHTML = `
    <div class="pop-body" role="group" aria-label="${TITRE_GROUPE[g]}">${options(g)}</div>
    <div class="pop-foot"><button type="button" class="link" data-action="effacer-groupe" data-groupe="${g}">${bi("Effacer", "Clear")}</button></div>`;
  pop.hidden = false;
  popGroupe = g;
  pill.setAttribute("aria-expanded", "true");
  synchroniserControles();
  placerPop();
  pop.querySelector<HTMLButtonElement>(".opt:not(:disabled):not([hidden])")?.focus({ preventScroll: true });
}

function placerPop() {
  if (!popGroupe) return;
  const pop = document.getElementById("pop")!;
  const pill = document.querySelector<HTMLElement>(`.pill[data-groupe="${popGroupe}"]`)!;
  const r = pill.getBoundingClientRect();
  const largeur = document.documentElement.clientWidth;
  const left = Math.max(12, Math.min(r.left, largeur - pop.offsetWidth - 12));
  pop.style.left = `${left + scrollX}px`;
  pop.style.top = `${r.bottom + scrollY + 8}px`;
}

function fermerPop(rendreFocus = true) {
  if (!popGroupe) return;
  const pill = document.querySelector<HTMLButtonElement>(`.pill[data-groupe="${popGroupe}"]`)!;
  pill.setAttribute("aria-expanded", "false");
  const pop = document.getElementById("pop")!;
  pop.hidden = true;
  pop.innerHTML = "";
  popGroupe = null;
  if (rendreFocus) pill.focus();
}

/** Fait défiler la barre de catégories (horizontalement seulement) pour montrer la catégorie choisie. */
function montrerCategorie(cat: HTMLElement) {
  const barre = document.getElementById("categories")!;
  const g = cat.offsetLeft - barre.offsetLeft;
  if (g < barre.scrollLeft) barre.scrollLeft = g - 24;
  else if (g + cat.offsetWidth > barre.scrollLeft + barre.clientWidth) barre.scrollLeft = g + cat.offsetWidth - barre.clientWidth + 24;
}

// ---------- Événements ----------

/** La rangée des catégories s'arrondit en onglet quand elle reste collée sous la barre du haut. */
function suivreCategoriesCollees() {
  const cats = document.querySelector<HTMLElement>(".cats")!;
  const barre = document.querySelector<HTMLElement>(".topbar")!;
  const verifier = () => cats.toggleAttribute("data-colle", cats.getBoundingClientRect().top <= barre.offsetHeight + 1);
  addEventListener("scroll", verifier, { passive: true });
  addEventListener("resize", verifier);
  verifier();
}

/** Tout sauf le tri : catégorie, filtres et recherche. */
function toutEffacer() {
  const tri = etat.tri;
  etat = etatVide();
  etat.tri = tri;
  (document.getElementById("q") as HTMLInputElement).value = "";
  maj();
}

function brancher() {
  suivreCategoriesCollees();
  // un favori ajouté ou retiré dans un autre onglet
  addEventListener("storage", (e) => {
    if (e.key === CARNET) {
      relireCarnet();
      if (!editeurOuvert()) maj(false, true);
    }
    if (e.key !== FAVORIS) return;
    favoris = lireFavoris();
    majFavoris();
  });
  // le dernier favori : « Suivre » ouvre le mode bassin, qu'on quitte pour revenir au catalogue
  document.getElementById("favori")!.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (el.closest("[data-favori]")) {
      // le bandeau change ou disparaît : le focus va au titre de la page (pas à la recherche, qui ouvrirait le clavier)
      const titre = document.getElementById("titre-page");
      titre?.focus({ preventScroll: true });
      return;
    }
    const suivre = el.closest<HTMLAnchorElement>(".favori-suivre");
    if (suivre) {
      e.preventDefault();
      history.pushState(null, "", suivre.getAttribute("href"));
      bassinPousse = true;
      route();
    }
  });
  const q = document.getElementById("q") as HTMLInputElement;
  let t: number | undefined;
  q.addEventListener("input", () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      etat.q = q.value.trim();
      // chercher, c'est chercher dans tout le catalogue
      if (etat.q && etat.vue) {
        etat.vue = "";
        document.title = titrePage();
      }
      maj();
    }, 150);
  });
  document.addEventListener("keydown", (e) => {
    const cible = e.target as HTMLElement;
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) fermerBulle();
    if (e.key === "/" && !/input|select|textarea/i.test(cible.tagName) && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      q.focus();
    }
    if (e.key === "Escape" && popGroupe) fermerPop();
  });

  document.getElementById("categories")!.addEventListener("click", (e) => {
    const cat = (e.target as HTMLElement).closest<HTMLButtonElement>(".cat");
    if (!cat) return;
    etat.objectif = cat.dataset.obj!;
    montrerCategorie(cat);
    maj();
  });

  document.getElementById("pages")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-page]");
    if (b && !b.disabled) allerPage(Number(b.dataset.page));
  });

  document.getElementById("tri")!.addEventListener("change", (e) => {
    etat.tri = (e.target as HTMLSelectElement).value as Etat["tri"];
    maj();
  });

  const filtresDlg = document.getElementById("filtres") as HTMLDialogElement;
  const ouvrirFiltres = (section?: Groupe) => {
    fermerPop(false);
    filtresDlg.showModal();
    majFond();
    const corps = filtresDlg.querySelector<HTMLElement>(".fd-body")!;
    corps.scrollTop = section ? document.getElementById(`fs-${section}`)!.offsetTop - corps.offsetTop : 0;
  };
  document.getElementById("ouvrir-filtres")!.addEventListener("click", () => ouvrirFiltres());
  filtresDlg.addEventListener("close", () => {
    remonterAuxResultats();
    majFond();
  });
  telephone.addEventListener("change", majFond);
  // le menu d'une pastille se ferme quand le focus du clavier le quitte
  document.getElementById("pop")!.addEventListener("focusout", (e) => {
    const vers = e.relatedTarget as HTMLElement | null;
    if (vers && !vers.closest("#pop") && !vers.closest(".pill")) fermerPop(false);
  });
  filtresDlg.addEventListener("click", (e) => {
    if (e.target === filtresDlg) filtresDlg.close();
  });

  document.querySelector(".pills")!.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const pill = el.closest<HTMLButtonElement>(".pill");
    if (pill?.id === "voir-favoris") {
      etat.favoris = !etat.favoris || !!etat.vue;
      etat.vue = "";
      maj();
    } else if (pill && !pill.dataset.groupe) {
      return; // « Mes séances », « Toutes les séances » : plus bas, avec les autres liens vers une page
    } else if (pill) {
      if (telephone.matches) ouvrirFiltres(pill.dataset.groupe as Groupe);
      else ouvrirPop(pill);
    } else if (el.closest("#effacer")) {
      toutEffacer();
    }
  });

  // options (menus et fenêtre Filtres), favoris, effacements, fermetures
  document.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const marque = el.closest<HTMLButtonElement>("[data-favori]");
    if (marque) return basculerFavori(marque.dataset.favori!, marque.dataset.version as Version | undefined);
    const page = el.closest<HTMLElement>("[data-vue-lien]");
    if (page) {
      e.preventDefault();
      const vue = page.dataset.vueLien as Etat["vue"];
      // une deuxième pression sur la pastille ramène au catalogue
      return ouvrirVue(page.id === "voir-vue" && etat.vue === vue ? "" : vue);
    }
    // ceux de l'éditeur (objectifs) ne sont pas des filtres
    const opt = el.closest<HTMLButtonElement>(".opt[data-cle]");
    if (opt) {
      const g = opt.dataset.cle as Groupe;
      const v = opt.dataset.val!;
      etat[g] = etat[g].includes(v) ? etat[g].filter((x) => x !== v) : [...etat[g], v];
      maj();
      placerPop();
      return;
    }
    const action = el.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "effacer-groupe") {
      etat[el.closest<HTMLElement>("[data-groupe]")!.dataset.groupe as Groupe] = [];
      maj();
      placerPop();
    } else if (action === "effacer-filtres") {
      for (const g of GROUPES) etat[g] = [];
      maj();
    } else if (action === "fermer-filtres") {
      filtresDlg.close();
    } else if (action === "tout-effacer") {
      toutEffacer();
    } else if (action === "effacer-recherche") {
      etat.q = "";
      (document.getElementById("q") as HTMLInputElement).value = "";
      maj();
    }
  });

  document.addEventListener("pointerdown", (e) => {
    if (!popGroupe) return;
    const el = e.target as HTMLElement;
    if (el.closest("#pop") || el.closest(".pill")) return;
    fermerPop(false);
  });
  window.addEventListener("resize", () => {
    if (popGroupe && telephone.matches) fermerPop(false);
    placerPop();
  });

  const dlg = document.getElementById("detail") as HTMLDialogElement;
  dlg.addEventListener("click", async (e) => {
    // l'éditeur et le mode bassin ont leurs propres boutons ; un clic à côté ne doit pas faire perdre une saisie
    if (editeurOuvert() || bassinOuvert()) return;
    const el = e.target as HTMLElement;
    const terme = el.closest<HTMLElement>(".terme");
    if (terme) return montrerBulle(terme);
    if (!el.closest("#bulle")) fermerBulle();
    const plan = el.closest<HTMLElement>("[data-bloc]");
    if (plan) {
      const bloc = document.getElementById(`bloc-${plan.dataset.bloc}`);
      bloc?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      bloc?.querySelector("h3")?.setAttribute("tabindex", "-1");
      bloc?.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
      return;
    }
    const reponse = el.closest<HTMLButtonElement>("button[data-perso]");
    if (reponse) return void agir(reponse);
    const suivre = el.closest<HTMLAnchorElement>("a[data-action=bassin]");
    if (suivre) {
      e.preventDefault();
      history.pushState(null, "", suivre.getAttribute("href"));
      bassinPousse = true;
      route();
      return;
    }
    const lienVersion = el.closest<HTMLAnchorElement>("a[data-version]");
    if (lienVersion) {
      // changer de version ne s'empile pas dans l'historique : « retour » ferme la fiche
      e.preventDefault();
      history.replaceState(history.state, "", lienVersion.getAttribute("href"));
      route();
      dlg.querySelector<HTMLElement>(`a[data-version][aria-current]`)?.focus();
    } else if (el === dlg || el.closest("[data-action=fermer]")) fermerDetail();
    else if (el.closest("[data-action=imprimer]")) window.print();
    else if (el.closest("[data-action=garmin]")) {
      try {
        const { ouvrirGarmin } = await import("./garmin");
        if (affichee) ouvrirGarmin(versionsDe(affichee.originale), affichee.version);
      } catch {
        annoncer(bi("Impossible de préparer le fichier. Recharge la page et réessaie.", "The file couldn't be prepared. Reload the page and try again."));
      }
    } else if (el.closest("[data-action=lien]")) {
      if (peutPartager()) {
        // téléphone : la feuille de partage du système (messagerie du groupe, mail…)
        navigator.share({ title: document.getElementById("detail-titre")?.textContent ?? bi("Séance ESWIM", "ESWIM workout"), url: location.href }).catch(() => {});
        return;
      }
      try {
        await navigator.clipboard.writeText(location.href);
        annoncer(bi("Lien copié", "Link copied"));
      } catch {
        // pas d'accès au presse-papiers : on dit où le prendre
        annoncer(bi("Copie impossible : copie l'adresse dans la barre du navigateur.", "Couldn't copy: copy the address from the browser bar."));
      }
    }
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (document.getElementById("bulle")) return fermerBulle();
    if (bassinOuvert()) {
      dlg.querySelector<HTMLButtonElement>("[data-bs=fermer]")?.click();
      return;
    }
    if (editeurOuvert()) {
      // Échap dans l'éditeur : comme « Annuler », après confirmation s'il y a des changements
      dlg.querySelector<HTMLButtonElement>(".ed-actions [data-ed=quitter]")?.click();
      return;
    }
    fermerDetail();
  });
  // un clic sur un lien de fiche déclenche popstate puis hashchange : une seule mise à jour,
  // sinon la fiche est redessinée deux fois et perd le focus de son titre
  const surNavigation = () => {
    if (location.hash !== hashCourant) route();
  };
  window.addEventListener("hashchange", surNavigation);
  window.addEventListener("popstate", surNavigation);

}

// ---------- Démarrage ----------

async function demarrer() {
  rendreSquelette();
  // Les séances partent en premier (avant les versions courtes et la piscine) : c'est ce qu'on attend.
  // Les séances d'Instagram et des autres sites sont dans des fichiers à part, que l'import du Word ne réécrit pas.
  // Les trois fichiers se chargent en même temps ; seul celui du Word est indispensable.
  const charger = (f: string) => fetch(`${import.meta.env.BASE_URL}data/${f}`).catch(() => null);
  const chargementCatalogue = Promise.all(["seances.json", "seances-instagram.json", "seances-web.json"].map(charger));
  // les modifications des entraîneurs (base D1), en parallèle ; sans elles, le site marche quand même.
  // Le service worker n'en garde jamais de copie : la page garde la dernière reçue, pour le bord du bassin sans réseau.
  // Elles sont redemandées quand la page redevient visible (rafraichirModifs).
  modifsDemandees = Date.now();
  const chargementModifs = lireModifs().catch(() => {
    try {
      return JSON.parse(localStorage.getItem(MODIFS_GARDEES) ?? "{}");
    } catch {
      return {};
    }
  });
  // la popularité des séances (compteur anonyme), en parallèle elle aussi ; sans réseau, « Recommandées » s'en passe
  const chargementVues = fetch("/api/vues")
    .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : {}))
    .then((d: unknown) =>
      Object.fromEntries(Object.entries(d && typeof d === "object" ? d : {}).filter(([, v]) => typeof v === "number" && v > 0)),
    )
    .catch(() => ({}));
  // Les versions courtes ne servent qu'à la fiche : on les charge en parallèle, sans retarder la liste.
  const chargementVersions = fetch(`${import.meta.env.BASE_URL}data/versions.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  // sur /en/, les dictionnaires des séances : celui du catalogue avant la liste, celui des versions courtes avec elles
  const chargementAnglais = apprendreAnglais(charger("en.json"));
  const chargementAnglaisVersions = apprendreAnglais(charger("en-versions.json"));
  // la bande d'eau qu'on voit en haut de la page, entre la barre et le panneau du catalogue
  const bandeClaire = () => {
    const barre = document.querySelector(".topbar"), panneau = document.querySelector(".hero-card");
    if (!barre || !panneau) return null;
    const bas = barre.getBoundingClientRect().height;
    const haut = panneau.getBoundingClientRect().top + window.scrollY;
    return haut - bas > 8 ? (bas + haut) / 2 : null;
  };
  // Le fond animé est un fichier à part, presque aussi lourd que tout le reste du site : il arrive quand il arrive,
  // sans retarder la liste. S'il manque (réseau coupé au mauvais moment), la page garde son fond uni.
  import("./pool").then(({ monterPiscine }) => {
    const p = monterPiscine(document.getElementById("piscine")!, ambianceActuelle() === "nuit", bandeClaire);
    piscine = p;
    majFond(); // une fiche plein écran a pu s'ouvrir entre-temps
    suivreAmbiance((a) => p.definirNuit(a === "nuit"));
    // le bouton en haut à gauche fige le fond (pour celles et ceux que le mouvement gêne) ; le choix est retenu
    const boutonAnim = document.getElementById("anim-btn")!;
    const majBoutonAnim = () => {
      boutonAnim.setAttribute("aria-pressed", String(p.enPause));
      const texte = p.enPause ? bi("Relancer l'animation du fond", "Resume the background animation") : ARRETER_ANIMATION;
      boutonAnim.querySelector(".visually-hidden")!.textContent = texte;
      boutonAnim.title = texte;
    };
    boutonAnim.addEventListener("click", () => {
      p.definirPause(!p.enPause);
      majBoutonAnim();
    });
    majBoutonAnim();
  }).catch(() => {
    document.getElementById("piscine")!.classList.add("pool-fallback");
    document.getElementById("anim-btn")!.style.visibility = "hidden"; // rien à arrêter
  });
  let incomplet = false, sansAnglais = false;
  try {
    const [club, ...autres] = await chargementCatalogue;
    if (!club?.ok) throw new Error(String(club?.status));
    seancesOriginales = await club.json();
    for (const ri of autres) {
      try {
        if (!ri?.ok) throw new Error(String(ri?.status));
        seancesOriginales.push(...((await ri.json()) as Seance[]));
      } catch {
        incomplet = true;
      }
    }
    modifs = await chargementModifs;
    popularite = await chargementVues;
    sansAnglais = !(await chargementAnglais);
  } catch {
    document.getElementById("liste")!.innerHTML = `<li class="empty">
        <p class="empty-title">${bi("Les séances n'ont pas pu être chargées.", "The workouts couldn't be loaded.")}</p>
        <p>${bi("La connexion a peut-être coupé. Si ça recommence sur un seul ordinateur, voir « Page blanche » dans le guide du site.", "The connection may have dropped. If it keeps happening on one computer only, see “A problem with the site?” in the site's guide on GitHub.")}</p>
        <div class="empty-actions"><button type="button" class="btn" onclick="location.reload()">${bi("Réessayer", "Try again")}</button></div>
      </li>`;
    return;
  }
  appliquerModifs();
  // sans session, la fenêtre de connexion s'ouvre par-dessus le catalogue
  if (ENTRAINEUR)
    brancherCompte(
      () => void chargerSoumises(),
      () => {
        soumises = null;
        maj(false, true);
      },
    );
  majSousTitre();
  if (incomplet || sansAnglais) {
    const alerte = document.createElement("p");
    alerte.className = "hero-alerte";
    alerte.setAttribute("role", "status");
    alerte.innerHTML = `${
      incomplet ? bi("Une partie des séances n'a pas pu être chargée.", "Some of the workouts couldn't be loaded.") : "The English translation couldn't be loaded: the workouts are in French for now."
    }
      <button type="button" class="hero-alerte-btn">${bi("Réessayer", "Try again")}</button>`;
    alerte.querySelector("button")!.addEventListener("click", () => location.reload());
    document.getElementById("hero-sub")!.after(alerte);
  }
  proposerLesPlusVues();
  brancher();
  brancherCarnet();
  brancherRelecture();
  document.addEventListener("visibilitychange", () => void rafraichirModifs());
  // retour en arrière vers une page gardée en mémoire par le navigateur
  addEventListener("pageshow", (e) => e.persisted && rafraichirModifs());
  maj(false, true);
  const active = document.querySelector<HTMLElement>(".cat[aria-pressed=true]");
  if (active) montrerCategorie(active);
  route();
  if (!ENTRAINEUR) void relireLeCarnet();
  if (ADRESSE.has("montre-samsung")) void installerMontre();
  versionsOriginales = (await chargementVersions) as Versions;
  await chargementAnglaisVersions;
  appliquerModifs();
  montrePossible = !incomplet && Object.keys(versionsOriginales).length > 0;
  void majMontre(true);
  // une fiche déjà ouverte (lien direct vers une version) se redessine avec ses versions
  if ((document.getElementById("detail") as HTMLDialogElement).open) route();
  garderHorsLigne();
}

/** Ajoute un dictionnaire français → anglais au traducteur (anglais.ts, chargé seulement sur /en/) ; faux s'il manque. */
async function apprendreAnglais(fichier: Promise<Response | null>): Promise<boolean> {
  if (!ANGLAIS) return true;
  try {
    const [{ apprendre, traduire }, r] = await Promise.all([import("./anglais"), fichier]);
    if (!r?.ok) return false;
    apprendre(await r.json());
    brancherTraducteur(traduire);
    return true;
  } catch {
    return false; // les séances s'affichent en français
  }
}

/** La dernière copie des modifications des entraîneurs, pour afficher les mêmes séances sans réseau. */
const MODIFS_GARDEES = "eswim-modifs";
/** Quand on a demandé les modifications pour la dernière fois (ms) : pas plus d'une fois toutes les 30 s. */
let modifsDemandees = 0;

/** Les modifications des entraîneurs, toujours depuis le réseau (jamais de cache) ; la copie sur l'appareil est mise à jour. */
async function lireModifs(): Promise<typeof modifs> {
  const r = await fetch("/api/modifs", { cache: "no-store" });
  if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw new Error(String(r.status));
  const texte = await r.text();
  const donnees = JSON.parse(texte);
  if (!donnees || typeof donnees !== "object") throw new Error("réponse illisible");
  try {
    localStorage.setItem(MODIFS_GARDEES, texte);
  } catch {
    // stockage plein ou refusé : tant pis pour la copie
  }
  return donnees;
}

/**
 * Quand la page redevient visible (téléphone rallumé, retour sur l'onglet ou dans le navigateur), on redemande les
 * modifications : une séance corrigée ou ajoutée entre-temps par un entraîneur s'affiche sans recharger la page,
 * en gardant les filtres, le tri, la page et la position dans la liste. Rien ne bouge si rien n'a changé.
 * Pas pendant une saisie dans l'éditeur ; le mode bassin reste tel quel jusqu'à ce qu'on le quitte.
 */
async function rafraichirModifs(toutDeSuite = false) {
  if (document.visibilityState !== "visible" || !seancesOriginales.length || (!toutDeSuite && Date.now() - modifsDemandees < 30_000)) return;
  modifsDemandees = Date.now();
  if (!toutDeSuite) void (ENTRAINEUR ? !editeurOuvert() && chargerSoumises() : relireLeCarnet());
  let recues: typeof modifs;
  try {
    recues = await lireModifs();
  } catch {
    return; // sans réseau : on garde ce qu'on a
  }
  // chaque enregistrement change la date de la séance : une date différente, une clé en plus ou en moins = un changement
  const cles = new Set([...Object.keys(modifs), ...Object.keys(recues)]);
  const changees = [...cles].filter((cle) => modifs[cle]?.date !== recues[cle]?.date);
  if (!changees.length || editeurOuvert()) return;
  modifs = recues;
  appliquerModifs();
  majSousTitre();
  maj(false, true);
  void majMontre(true);
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const fiche = location.hash.match(/^#\/seance\/(\d+)(?:\/(?:2000|1000))?$/);
  if (toutDeSuite) return; // on vient de le dire
  if (!dlg.open) annoncer(bi("Les séances viennent d'être mises à jour.", "The workouts have just been updated."));
  else if (fiche && !bassinOuvert() && changees.some((cle) => cle.split(":")[1] === fiche[1])) {
    // la fiche ouverte a changé : on la redessine (si la séance a été supprimée, route() revient au catalogue)
    route();
    if (seances.some((s) => s.id === fiche[1])) annoncer(bi("Cette séance vient d'être mise à jour par un entraîneur.", "A coach has just updated this workout."));
  }
}

/** « 1 032 séances, de 1 000 m à 8 800 m… » : refait quand une séance est ajoutée ou supprimée. */
function majSousTitre() {
  const titre = document.getElementById("titre-page")!, sous = document.getElementById("hero-sub")!;
  titre.textContent = etat.vue === "mes" ? MES_SEANCES : etat.vue ? "À valider" : bi("Entraînements", "Workouts");
  if (etat.vue) {
    const n = soumises?.length ?? 0;
    sous.textContent = etat.vue === "mes"
      ? bi("Celles que tu as écrites. Personne d'autre ne les voit, sauf si tu les soumets aux coachs.", "The ones you wrote. Only you can see them, unless you submit them to the coaches.")
      : n ? `${n > 1 ? `${n} séances de nageurs attendent` : "Une séance de nageur attend"} une réponse. Rien n'est public avant.`
      : "Les séances que les nageurs proposent pour le site.";
    return;
  }
  const dists = seances.map((s) => s.distance);
  const de = metres(Math.min(...dists)), a = metres(Math.max(...dists));
  sous.textContent = bi(
    `${nombre(seances.length)} séances, de ${de} à ${a}, à choisir par objectif, durée et niveau.`,
    `${nombre(seances.length)} swim workouts, from ${de} to ${a}, by goal, duration and level.`,
  );
}

/**
 * Le service worker (src/sw.js, publié en /sw.js au build) garde le site sur l'appareil pour le bord du bassin.
 * Enregistré une fois les séances chargées : il retrouve alors leurs fichiers dans le cache du navigateur au lieu
 * de les retélécharger. Pas en développement, où Vite sert les fichiers un par un.
 */
function garderHorsLigne() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}

demarrer();
