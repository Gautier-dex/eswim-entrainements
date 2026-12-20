import "./style.css";
import type { Seance, VersionSeance, Versions } from "./types";
import { volumeBloc, type SeanceCalculee } from "./calcul";
import {
  ICONE_CROIX, NAGE_CLASSE, NAGE_INFO, NIVEAUX, NIVEAUX_COURTS,
  barreNages, esc, legendeNages, metres, nombre, quand, slugNiveau, svg,
} from "./commun";
import { editeurOuvert, fermerEditeur, ouvrirEditeur, peutQuitterEditeur, type Brouillon } from "./editeur";
import { api, brancherCompte, htmlFenetres } from "./compte";
import { monterPiscine } from "./pool";
import { ambianceActuelle, suivreAmbiance } from "./ambiance";

// ---------- Icônes (SVG dessinés, un seul trait) ----------

const ICONE_LOUPE = svg(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/>`, 18);
const ICONE_FILTRES = svg(`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`, 18);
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

/** La page /admin/ (avec connexion) est le même catalogue, avec de quoi modifier et ajouter des séances. */
const ENTRAINEUR = document.body.dataset.mode === "entraineur";

// le requin du club, détouré (fond transparent) ; le lien qui l'entoure porte déjà le nom
const LOGO = `<img class="logo-mark" src="${import.meta.env.BASE_URL}logo-eswim.webp" alt="" width="58" height="58" decoding="async">`;

// ---------- Référentiels ----------

/** Barre de catégories : on choisit d'abord ce qu'on veut travailler. */
const CATEGORIES: { val: string; label: string; icone: string }[] = [
  { val: "", label: "Toutes", icone: svg(`<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>`, 24) },
  { val: "Endurance", label: "Endurance", icone: svg(`<path d="M3 8.5c3-3 6 3 9 0s6-3 9 0M3 15.5c3-3 6 3 9 0s6-3 9 0"/>`, 24) },
  { val: "Vitesse / sprint", label: "Vitesse", icone: svg(`<path d="M13 3L5.5 13.5H11L10 21l7.5-10.5H12z"/>`, 24) },
  { val: "Technique", label: "Technique", icone: svg(`<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.6"/>`, 24) },
  { val: "Jambes", label: "Jambes", icone: svg(`<path d="M10 3h4v7l4.5 8.5a1.5 1.5 0 0 1-1.6 2.1L12 19.5l-4.9 1.1a1.5 1.5 0 0 1-1.6-2.1L10 10z"/>`, 24) },
  { val: "Départs, virages, coulées", label: "Départs, virages", icone: svg(`<path d="M4 6.5h10a5.5 5.5 0 0 1 0 11H8"/><path d="M11 14.5l-3 3 3 3"/>`, 24) },
  { val: "Allure course", label: "Allure course", icone: svg(`<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3h4M18 7l1.5-1.5"/>`, 24) },
  { val: "Seuil / lactique", label: "Seuil", icone: svg(`<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.8 1.2 2.8 2.5 3 0-3-.5-5.5 0-8z"/>`, 24) },
  { val: "Affûtage", label: "Affûtage", icone: svg(`<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5v1.5A3.5 3.5 0 0 0 8.5 11M16 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 13v4M8.5 20h7M10 17h4"/>`, 24) },
  { val: "Récupération", label: "Récupération", icone: svg(`<path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14z"/><path d="M5 19l7-7"/>`, 24) },
];

/** Tranches de distance : celles du club font surtout 3 000 à 4 500 m, celles d'Internet souvent moins de 3 000 m. */
const TRANCHES = [
  { val: "moins-2000", label: "Moins de 2 000 m", tuile: "Moins de 2 000", a: 0, b: 2000 },
  { val: "2000-3000", label: "2 000 à 3 000 m", tuile: "2 000 – 3 000", a: 2000, b: 3000 },
  { val: "3000-3500", label: "3 000 à 3 500 m", tuile: "3 000 – 3 500", a: 3000, b: 3500 },
  { val: "3500-4000", label: "3 500 à 4 000 m", tuile: "3 500 – 4 000", a: 3500, b: 4000 },
  { val: "4000-plus", label: "4 000 m et plus", tuile: "4 000 et plus", a: 4000, b: Infinity },
];
const tranche = (d: number) => TRANCHES.find((t) => d >= t.a && d < t.b)!.val;

const NAGES = ["Crawl", "Dos", "Brasse", "Papillon", "4 nages", "Spécialité", "Mixte"];
const MATERIEL = ["Palmes", "Plaquettes", "Pull-buoy", "Planche"];
const SANS_MATERIEL = "Sans matériel";

type Groupe = "distances" | "niveaux" | "nages" | "materiel";
const GROUPES: Groupe[] = ["distances", "niveaux", "nages", "materiel"];
const NOM_GROUPE: Record<Groupe, string> = { distances: "Distance", niveaux: "Niveau", nages: "Nage", materiel: "Matériel" };
const TITRE_GROUPE: Record<Groupe, string> = { distances: "Distance", niveaux: "Niveau", nages: "Nage principale", materiel: "Matériel" };

// ---------- État (reflété dans l'URL) ----------

interface Etat {
  q: string;
  objectif: string;
  distances: string[];
  niveaux: string[];
  nages: string[];
  materiel: string[];
  tri: "distance" | "distance-desc" | "niveau";
  page: number;
}

/** 24 cartes par page : six rangées de quatre sur ordinateur, et un compte rond à deux ou trois colonnes. */
const PAR_PAGE = 24;

const etatVide = (): Etat => ({ q: "", objectif: "", distances: [], niveaux: [], nages: [], materiel: [], tri: "distance", page: 1 });

function lireUrl(): Etat {
  const p = new URLSearchParams(location.search);
  const liste = (k: string) => (p.get(k) ? p.get(k)!.split("|") : []);
  const e = etatVide();
  e.q = p.get("q") ?? "";
  const obj = p.get("objectif") ?? "";
  e.objectif = CATEGORIES.some((c) => c.val === obj) ? obj : "";
  e.distances = liste("distance").filter((v) => TRANCHES.some((t) => t.val === v));
  e.niveaux = liste("niveau");
  e.nages = liste("nage");
  e.materiel = liste("materiel");
  const tri = p.get("tri");
  if (tri === "distance-desc" || tri === "niveau") e.tri = tri;
  e.page = Math.max(1, Math.floor(Number(p.get("page"))) || 1);
  return e;
}

function ecrireUrl(e: Etat) {
  const p = new URLSearchParams();
  if (e.q) p.set("q", e.q);
  if (e.objectif) p.set("objectif", e.objectif);
  if (e.distances.length) p.set("distance", e.distances.join("|"));
  if (e.niveaux.length) p.set("niveau", e.niveaux.join("|"));
  if (e.nages.length) p.set("nage", e.nages.join("|"));
  if (e.materiel.length) p.set("materiel", e.materiel.join("|"));
  if (e.tri !== "distance") p.set("tri", e.tri);
  if (e.page > 1) p.set("page", String(e.page));
  const qs = p.toString();
  history.replaceState(null, "", (qs ? "?" + qs : location.pathname) + location.hash);
}

// ---------- Utilitaires ----------

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Les blocs d'une séance qui ont une distance, pour le résumé « Déroulé » de la fiche. */
function blocsMesures(s: Seance) {
  const blocs = s.blocs.map((b) => ({ titre: b.titre, m: volumeBloc(b.volume) })).filter((b) => b.titre && b.m > 0);
  return blocs.length ? blocs : [{ titre: "Séance", m: s.distance }];
}

/** Ce que la séance travaille, avec l'icône de sa catégorie. */
const objectifsHtml = (s: Seance, cls: string) =>
  s.objectifs
    .map((o) => CATEGORIES.find((c) => c.val === o))
    .filter((c) => c !== undefined)
    .map((c) => `<span class="${cls}">${c.icone}${esc(c.label)}</span>`)
    .join("");

/** « Palmes, tuba » : le premier en majuscule, les suivants en minuscules. */
const listeMateriel = (m: string[]) => m.map((x, i) => (i ? x.toLowerCase() : x)).join(", ");

function barresNiveau(i: number) {
  if (i >= 4) return `<span class="lvl-bars lvl-m" aria-hidden="true">M</span>`;
  return `<span class="lvl-bars" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</span>`;
}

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
  index.clear();
  construireIndex();
}

/** Les objectifs qu'un entraîneur peut cocher (pas « Toutes », ni l'origine Instagram / Internet). */
const OBJECTIFS_CHOIX = () => CATEGORIES.filter((c) => c.val && c.val !== "Instagram" && c.val !== "Internet");

function brouillonDepuis(s: Seance, v?: VersionSeance): Brouillon {
  return {
    titre: v?.titre ?? s.titre,
    niveau: s.niveau,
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

const BLOCS_VIDES = () =>
  ["Échauffement", "Corps de séance", "Retour au calme"].map((titre) => ({ titre, volume: "", lignes: [{ niveau: 1, texte: "" }] }));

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
      brouillon: { titre: "", niveau: NIVEAUX[0], objectifs: [], notes: [], materielTexte: "", blocs: BLOCS_VIDES() },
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
    entete: v ? `Modifier la version vers ${version === "2000" ? "2 000" : "1 000"} m` : "Modifier la séance",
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

function construireIndex() {
  for (const s of seances) {
    const texte = [
      s.titre,
      s.notes.join(" "),
      s.materielTexte ?? "",
      s.source ? `${s.source.site ?? "instagram"} ${s.source.compte}` : "",
      ...s.blocs.map((b) => b.titre + " " + b.lignes.map((l) => l.texte).join(" ")),
    ].join(" ");
    index.set(s.id, norm(texte));
  }
}

/** Une séance passe-t-elle les filtres ? `sauf` ignore un critère, pour compter les options de ce critère. */
function correspond(s: Seance, sauf?: Groupe | "objectif"): boolean {
  if (sauf !== "objectif" && etat.objectif && !s.objectifs.includes(etat.objectif)) return false;
  if (sauf !== "distances" && etat.distances.length && !etat.distances.includes(tranche(s.distance))) return false;
  if (sauf !== "niveaux" && etat.niveaux.length && !etat.niveaux.includes(s.niveau)) return false;
  if (sauf !== "nages" && etat.nages.length && !etat.nages.includes(s.nagePrincipale)) return false;
  if (sauf !== "materiel" && etat.materiel.length) {
    const ok = etat.materiel.some((m) => (m === SANS_MATERIEL ? s.materiel.length === 0 : s.materiel.includes(m)));
    if (!ok) return false;
  }
  const mots = norm(etat.q).split(/\s+/).filter(Boolean);
  if (mots.length) {
    const t = index.get(s.id)!;
    if (!mots.every((m) => t.includes(m))) return false;
  }
  return true;
}

function filtrer(): Seance[] {
  const res = seances.filter((s) => correspond(s));
  const cmp: Record<Etat["tri"], (a: Seance, b: Seance) => number> = {
    distance: (a, b) => a.distance - b.distance || a.numero - b.numero,
    "distance-desc": (a, b) => b.distance - a.distance || a.numero - b.numero,
    niveau: (a, b) => a.niveauIndex - b.niveauIndex || a.distance - b.distance,
  };
  return res.sort(cmp[etat.tri]);
}

function compterOptions(g: Groupe | "objectif"): Map<string, number> {
  const c = new Map<string, number>();
  const add = (k: string) => c.set(k, (c.get(k) ?? 0) + 1);
  for (const s of seances) {
    if (!correspond(s, g)) continue;
    if (g === "objectif") s.objectifs.forEach(add);
    else if (g === "distances") add(tranche(s.distance));
    else if (g === "niveaux") add(s.niveau);
    else if (g === "nages") add(s.nagePrincipale);
    else {
      s.materiel.forEach(add);
      if (!s.materiel.length) add(SANS_MATERIEL);
    }
  }
  return c;
}

const nbFiltres = () => GROUPES.reduce((n, g) => n + etat[g].length, 0);

// ---------- Squelette ----------

const app = document.querySelector<HTMLDivElement>("#app")!;

function rendreSquelette() {
  app.innerHTML = `
    <div class="pool" id="piscine" aria-hidden="true"></div>

    <header class="topbar">
      <div class="bar-gauche">
        <button type="button" class="anim-btn" id="anim-btn" aria-pressed="false">
          ${ICONE_PAUSE}${ICONE_LECTURE}<span class="visually-hidden">Arrêter l'animation du fond</span>
        </button>
        <a class="logo" href="./" aria-label="ESWIM, retour à l'accueil">
          ${LOGO}
          <span class="logo-text">
            <span class="logo-name">ESWIM</span>
            <span class="logo-sub">Pôle natation Efrei</span>
          </span>
        </a>
      </div>
      <label class="search">
        <span class="visually-hidden">Rechercher une séance</span>
        ${ICONE_LOUPE}
        <input type="search" id="q" placeholder="Rechercher une séance" autocomplete="off" enterkeyhint="search" />
        <kbd class="search-key" aria-hidden="true">/</kbd>
      </label>
      ${
        ENTRAINEUR
          ? `<div class="topbar-actions">
               <a class="login" href="#/nouvelle" id="nouvelle">${ICONE_PLUS}<span class="login-text">Nouvelle séance</span></a>
               <button type="button" class="profil-bouton" id="profil-bouton" data-ouvrir="profil" aria-haspopup="dialog" hidden></button>
             </div>`
          : `<a class="login" href="/admin/" rel="nofollow">${ICONE_COMPTE}<span class="login-text">Espace entraîneurs</span></a>`
      }
    </header>

    <section class="hero" aria-labelledby="titre-page">
      <div class="hero-card">
        <h1 class="hero-title" id="titre-page">Entraînements</h1>
        <p class="hero-sub" id="hero-sub">Les séances du club, à choisir par objectif, distance, niveau et nage.</p>
        ${
          ENTRAINEUR
            ? `<p class="hero-coach" id="hero-coach">Espace entraîneurs : ouvre une séance puis « Modifier », ou ajoute une séance.
                <span id="moi"></span> <a href="/">Voir le site public</a></p>`
            : ""
        }
      </div>
    </section>

    <nav class="cats" aria-label="Objectif de la séance">
      <div class="cats-inner">
        <div class="cats-scroll" id="categories">
          ${CATEGORIES.map(
            (c) =>
              `<button type="button" class="cat" data-obj="${esc(c.val)}" aria-pressed="false">${c.icone}<span>${esc(c.label)}</span></button>`,
          ).join("")}
        </div>
        <button type="button" class="filters-btn" id="ouvrir-filtres" aria-haspopup="dialog">
          ${ICONE_FILTRES}<span class="filters-btn-text">Filtres</span><span class="badge" id="nb-filtres"></span>
        </button>
      </div>
    </nav>

    <main class="catalogue" id="resultats">
      <div class="catalogue-inner">
        <div class="toolbar">
          <div class="pills" role="group" aria-label="Filtres rapides">
            ${GROUPES.map(
              (g) =>
                `<button type="button" class="pill" data-groupe="${g}" aria-expanded="false"><span class="pill-label">${NOM_GROUPE[g]}</span>${ICONE_CHEVRON}</button>`,
            ).join("")}
            <button type="button" class="link" id="effacer" hidden>Effacer les filtres</button>
          </div>
          <div class="toolbar-end">
            <h2 class="count" id="compte" aria-live="polite"></h2>
            <label class="sort">
              <span class="visually-hidden">Trier les séances</span>
              <select id="tri">
                <option value="distance">Plus courtes d'abord</option>
                <option value="distance-desc">Plus longues d'abord</option>
                <option value="niveau">Par niveau</option>
              </select>
            </label>
          </div>
        </div>
        <ul class="cards" id="liste" tabindex="-1"></ul>
        <nav class="pager" id="pages" aria-label="Pages des séances" hidden></nav>
        <p class="footnote">
          Séances traduites de la série « Daily Swim Coach Workout » de SwimSwam, plus quelques séances reprises
          d'Instagram et d'autres sites (avec le lien vers chaque source). La plupart sont écrites pour un
          bassin de 25 yards : en bassin de 25 m, on nage le même nombre de longueurs, soit environ 10 % de distance en plus.
          Les objectifs, la nage principale et le matériel sont calculés automatiquement et peuvent se tromper.
        </p>
      </div>
    </main>

    <div class="pop" id="pop" hidden></div>

    <dialog id="filtres" class="filters-dialog" aria-labelledby="filtres-titre">
      <div class="fd">
        <header class="fd-head">
          <button type="button" class="fd-close" data-action="fermer-filtres" aria-label="Fermer les filtres">${ICONE_CROIX}</button>
          <h2 id="filtres-titre">Filtres</h2>
        </header>
        <div class="fd-body">
          ${GROUPES.map((g) => `<section class="fd-section" id="fs-${g}" aria-labelledby="fst-${g}"><h3 id="fst-${g}">${TITRE_GROUPE[g]}</h3>${options(g)}</section>`).join("")}
        </div>
        <footer class="fd-foot">
          <button type="button" class="link" data-action="effacer-filtres">Tout effacer</button>
          <button type="button" class="btn" data-action="fermer-filtres" id="voir-n">Afficher les séances</button>
        </footer>
      </div>
    </dialog>

    <dialog id="detail" class="sheet-dialog" aria-labelledby="detail-titre"></dialog>
    ${ENTRAINEUR ? htmlFenetres() : ""}
  `;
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
  if (g === "distances")
    return `<div class="tiles">${TRANCHES.map((t) => opt(t.val, `<span class="tile-big">${esc(t.tuile)}</span>`, " tile")).join("")}</div>`;
  if (g === "niveaux")
    return `<div class="opts-col">${NIVEAUX.map((n, i) => opt(n, `${barresNiveau(i)}<span class="opt-text">${esc(NIVEAUX_COURTS[n])}</span>`, " opt-row")).join("")}</div>`;
  if (g === "nages")
    return `<div class="opts">${NAGES.map((n) => opt(n, `<i class="dot ${NAGE_CLASSE[n]}"></i>${esc(n)}`)).join("")}</div>`;
  return `<div class="opts">${[SANS_MATERIEL, ...MATERIEL].map((m) => opt(m, esc(m))).join("")}</div>`;
}

// ---------- Cartes ----------

/** Une carte : en haut ce que la séance travaille, en bas ce qu'il faut apporter. */
function carte(s: Seance) {
  const materiel = s.materiel.length ? esc(listeMateriel(s.materiel)) : SANS_MATERIEL;
  return `
    <li>
      <a href="#/seance/${s.id}" class="card">
        <span class="card-top">${objectifsHtml(s, "goal")}</span>
        <span class="card-body">
          <span class="card-level">${barresNiveau(s.niveauIndex)}${esc(NIVEAUX_COURTS[s.niveau] ?? s.niveau)}</span>
          <span class="card-title">${esc(s.titre)}</span>
          <span class="card-foot">
            <span class="card-dist">${nombre(s.distance)}<small>m</small></span>
            <span class="card-stroke"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(s.nagePrincipale)}</span>
          </span>
          <span class="card-kit">${ICONE_SAC}<span class="visually-hidden">Matériel : </span>${materiel}</span>
        </span>
      </a>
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
    <button type="button" class="pager-step" data-page="${c - 1}"${c === 1 ? " disabled" : ""} aria-label="Page précédente">${ICONE_PRECEDENT}<span class="pager-word">Précédente</span></button>
    <ol class="pager-nums">${numeros}</ol>
    <span class="pager-where">Page ${c} sur ${n}</span>
    <button type="button" class="pager-step" data-page="${c + 1}"${c === n ? " disabled" : ""} aria-label="Page suivante"><span class="pager-word">Suivante</span>${ICONE_SUIVANT}</button>`;
}

function rendreListe() {
  const res = filtrer();
  const nbPages = Math.max(1, Math.ceil(res.length / PAR_PAGE));
  etat.page = Math.min(Math.max(1, etat.page), nbPages);
  const debut = (etat.page - 1) * PAR_PAGE;
  const page = res.slice(debut, debut + PAR_PAGE);
  document.getElementById("compte")!.innerHTML = res.length
    ? `<span class="count-n">${res.length}</span> séance${res.length > 1 ? "s" : ""}`
    : "Aucune séance";
  document.getElementById("voir-n")!.textContent =
    res.length === 0 ? "Aucune séance" : res.length === 1 ? "Afficher la séance" : `Afficher les ${res.length} séances`;
  barrePages(nbPages, etat.page);
  document.getElementById("liste")!.innerHTML = res.length
    ? page.map(carte).join("")
    : `<li class="empty">
         <p class="empty-title">Aucune séance ne correspond.</p>
         <p>Retire un filtre ou choisis une autre catégorie.</p>
         <button type="button" class="btn" data-action="tout-effacer">Tout effacer</button>
       </li>`;
}

function resumePastille(g: Groupe) {
  const v = etat[g];
  if (!v.length) return NOM_GROUPE[g];
  if (v.length > 1) return `${NOM_GROUPE[g]} · ${v.length}`;
  if (g === "distances") return TRANCHES.find((t) => t.val === v[0])!.label;
  if (g === "niveaux") return NIVEAUX_COURTS[v[0]] ?? v[0];
  return v[0];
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
    b.toggleAttribute("data-vide", v !== "" && !parObjectif.get(v));
  });

  for (const g of GROUPES) {
    const c = compterOptions(g);
    document.querySelectorAll<HTMLButtonElement>(`.opt[data-cle="${g}"]`).forEach((b) => {
      const n = c.get(b.dataset.val!) ?? 0;
      const actif = etat[g].includes(b.dataset.val!);
      b.querySelector(".opt-n")!.textContent = String(n);
      b.setAttribute("aria-pressed", String(actif));
      b.disabled = n === 0 && !actif;
    });
    const pill = document.querySelector<HTMLButtonElement>(`.pill[data-groupe="${g}"]`)!;
    pill.querySelector(".pill-label")!.textContent = resumePastille(g);
    pill.toggleAttribute("data-actif", etat[g].length > 0);
  }

  const n = nbFiltres();
  document.getElementById("nb-filtres")!.textContent = n ? String(n) : "";
  document.getElementById("effacer")!.hidden = n === 0 && !etat.q;
}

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
    return `<li><a class="version" href="${href}" data-version${cle === active ? ` aria-current="page"` : ""}>
      <span class="version-nom">${nom}</span><span class="version-dist">${nombre(dist)}<small>m</small></span></a></li>`;
  };
  // pas de version 2 000 m quand l'originale en est déjà proche, ni de version 1 000 m pour une séance déjà courte
  const absente = (seuil: number) => (o.distance < seuil ? "Déjà proche de l'originale" : "Pas encore écrite");
  return `<ul class="versions" aria-label="Versions de la séance">
    ${carteV("originale", "Originale", o.distance, "")}
    ${carteV("2000", "Vers 2 000 m", v["2000"]?.distance, o.distance < 2000 ? "Plus courte que 2 000 m" : absente(2400))}
    ${carteV("1000", "Vers 1 000 m", v["1000"]?.distance, absente(1250))}
  </ul>`;
}

function rendreDetail(o: Seance, version: Version = "originale") {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const v = version === "originale" ? undefined : versions[o.id]?.[version];
  const s: Seance = v ? { ...o, ...v, titre: v.titre ?? o.titre, materielTexte: v.materielTexte } : o;
  const blocs = blocsMesures(s);
  const legende = legendeNages(s.nages);
  const modif = ENTRAINEUR ? modifs[v ? `v:${o.id}:${version}` : `s:${o.id}`] : undefined;
  const ajoutee = !seancesOriginales.some((x) => x.id === o.id);
  dlg.innerHTML = `
    <article class="sheet">
      <header class="sheet-head">
        <div class="sheet-head-top">
          <span class="sheet-level">${barresNiveau(s.niveauIndex)}${esc(s.niveau)}</span>
          <button type="button" class="sheet-close" data-action="fermer" aria-label="Fermer la séance">${ICONE_CROIX}</button>
        </div>
        <h2 id="detail-titre">${esc(s.titre)}</h2>
        <div class="sheet-facts">
          <span class="sheet-dist">${nombre(s.distance)}<small>m</small></span>
          <span class="sheet-fact"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(s.nagePrincipale)}</span>
          ${objectifsHtml(s, "sheet-fact")}
        </div>
        ${cartesVersions(o, v ? version : "originale")}
      </header>

      <div class="sheet-body">
        ${
          modif
            ? `<p class="sheet-modif">${ajoutee && !v ? "Ajoutée" : "Modifiée"} par ${esc(modif.auteur)} ${quand(modif.date)}.</p>`
            : ""
        }
        <div class="sheet-overview">
          <div>
            <h3 class="sheet-h">Déroulé</h3>
            <ol class="legend legend-plan">
              ${blocs.map((b) => `<li><span>${esc(b.titre)}</span><b>${metres(Math.round(b.m))}</b></li>`).join("")}
            </ol>
          </div>
          <div>
            <h3 class="sheet-h">Nages</h3>
            ${barreNages(s.nages)}
            ${legende ? `<ul class="legend">${legende}</ul>` : `<p class="legend-empty">Nage au choix ou non précisée.</p>`}
          </div>
        </div>

        ${
          s.materiel.length || s.materielTexte
            ? `<p class="sheet-note"><b>Matériel :</b> ${esc(s.materielTexte ?? s.materiel.join(", ").toLowerCase())}</p>`
            : ""
        }
        ${s.notes.map((n) => `<p class="sheet-note">${esc(n)}</p>`).join("")}
        ${
          s.source
            ? `<p class="sheet-note"><b>Source :</b> publiée par <a href="${esc(s.source.url)}" target="_blank" rel="noopener">${
              s.source.site ? `${esc(s.source.compte)} (${esc(s.source.site)})` : `@${esc(s.source.compte)} sur Instagram`
            }</a>.</p>`
            : ""
        }

        <div class="blocs">
          ${s.blocs
            .map(
              (b) => `
            <section class="bloc">
              ${b.titre ? `<h3><span class="bloc-name">${esc(b.titre)}</span>${/\d/.test(b.volume) ? `<span class="bloc-vol">${esc(b.volume)}</span>` : ""}</h3>` : ""}
              ${b.volume && !/\d/.test(b.volume) ? `<p class="bloc-note">${esc(b.volume)}</p>` : ""}
              ${b.lignes.length ? `<ul>${b.lignes.map((l) => `<li style="--d:${l.niveau}">${esc(l.texte)}</li>`).join("")}</ul>` : ""}
            </section>`,
            )
            .join("")}
        </div>

        <div class="sheet-total"><span>Total</span><span>${metres(s.distance)}</span></div>
      </div>

      <footer class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-action="lien">${ICONE_LIEN}<span>Copier le lien</span></button>
        <button type="button" class="btn btn-ghost" data-action="imprimer">${ICONE_IMPRIMER}<span>Imprimer</span></button>
        ${
          ENTRAINEUR
            ? `<a class="btn btn-ghost btn-modifier" href="#/seance/${o.id}${v ? "/" + version : ""}/modifier">${ICONE_CRAYON}<span>Modifier</span></a>`
            : ""
        }
        <button type="button" class="btn" data-action="fermer">Fermer</button>
      </footer>
    </article>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  rendreImpression(s, o, v ? version : "originale");
}

// ---------- Fiche imprimée ----------

/** La fiche papier : ce qu'il faut au bord du bassin (type, matériel, nages, séries), toujours sur une page A4. */
function rendreImpression(s: Seance, o: Seance, version: Version) {
  const el = document.getElementById("impression")!;
  const nages = Object.entries(s.nages)
    .filter(([, p]) => p > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, p]) => `<span class="imp-nage"><i class="dot ${NAGE_INFO[k]?.cls ?? ""}"></i>${esc(NAGE_INFO[k]?.label ?? k)} ${p} %</span>`)
    .join("");
  const types = s.objectifs
    .map((x) => CATEGORIES.find((c) => c.val === x))
    .filter((c) => c !== undefined)
    .map((c) => `<span class="imp-type">${c.icone}${esc(c.val)}</span>`)
    .join("");
  const materiel = s.materielTexte ?? (s.materiel.length ? listeMateriel(s.materiel) : "");
  const info = (label: string, contenu: string) => `<div class="imp-info"><dt>${label}</dt><dd>${contenu}</dd></div>`;
  el.innerHTML = `
    <header class="imp-head">
      <div class="imp-head-txt">
        <p class="imp-kicker"><img src="${import.meta.env.BASE_URL}logo-eswim.webp" alt="" width="28" height="28">ESWIM · Entraînement${
          version === "originale" ? "" : ` · version vers ${version === "2000" ? "2 000" : "1 000"} m (originale : ${metres(o.distance)})`
        }</p>
        <h1>${esc(s.titre)}</h1>
      </div>
      <p class="imp-dist">${nombre(s.distance)}<small>m</small></p>
    </header>
    <dl class="imp-infos">
      ${info("Niveau", `${barresNiveau(s.niveauIndex)}${esc(s.niveau)}`)}
      ${info("Type d'entraînement", types || "Non précisé")}
      ${info("Matériel", materiel ? esc(materiel[0].toUpperCase() + materiel.slice(1)) : "Aucun")}
      ${info("Nages", nages || esc(s.nagePrincipale))}
    </dl>
    ${s.notes.length ? `<div class="imp-notes">${s.notes.map((n) => `<p>${esc(n)}</p>`).join("")}</div>` : ""}
    <div class="imp-blocs">
      ${s.blocs
        .map(
          (b) => `
        <section class="imp-bloc">
          ${b.titre ? `<h2><span>${esc(b.titre)}</span>${/\d/.test(b.volume) ? `<b>${esc(b.volume)}</b>` : ""}</h2>` : ""}
          ${b.volume && !/\d/.test(b.volume) ? `<p class="imp-bloc-note">${esc(b.volume)}</p>` : ""}
          ${b.lignes.length ? `<ul>${b.lignes.map((l) => `<li style="--d:${l.niveau}">${esc(l.texte).replace(/ ([:;!?])/g, "\u00a0$1")}</li>`).join("")}</ul>` : ""}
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

/** L'adresse affichée en dernier : on y revient si l'entraîneur refuse de quitter l'éditeur. */
let hashCourant = location.hash;

function route() {
  // quitter l'éditeur (bouton retour du navigateur…) avec des changements : on demande d'abord
  if (editeurOuvert() && location.hash !== hashCourant && !peutQuitterEditeur()) {
    history.pushState(null, "", hashCourant || location.pathname + location.search);
    return;
  }
  hashCourant = location.hash;
  document.getElementById("impression")!.replaceChildren();
  const m = location.hash.match(/^#\/seance\/(\d+)(?:\/(2000|1000))?(\/modifier)?$/);
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const s = m ? seances.find((x) => x.id === m[1]) : undefined;
  if (ENTRAINEUR && location.hash === "#/nouvelle") {
    fermerPop(false);
    if (!editeurOuvert()) ouvrirEdition(undefined, "originale");
  } else if (ENTRAINEUR && s && m![3]) {
    fermerPop(false);
    if (!editeurOuvert()) ouvrirEdition(s, (m![2] as Version | undefined) ?? "originale");
  } else if (s) {
    fermerEditeur();
    fermerPop(false);
    rendreDetail(s, (m![2] as Version | undefined) ?? "originale");
    document.title = `${document.getElementById("detail-titre")!.textContent} · ESWIM`;
  } else {
    fermerEditeur();
    if (dlg.open) dlg.close();
    document.title = ENTRAINEUR ? "Espace entraîneurs · ESWIM" : "ESWIM · Entraînements";
  }
}

function fermerDetail() {
  history.pushState(null, "", location.pathname + location.search);
  route();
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
    <div class="pop-foot"><button type="button" class="link" data-action="effacer-groupe" data-groupe="${g}">Effacer</button></div>`;
  pop.hidden = false;
  popGroupe = g;
  pill.setAttribute("aria-expanded", "true");
  synchroniserControles();
  placerPop();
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

function brancher() {
  suivreCategoriesCollees();
  const q = document.getElementById("q") as HTMLInputElement;
  let t: number | undefined;
  q.addEventListener("input", () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      etat.q = q.value.trim();
      maj();
    }, 150);
  });
  document.addEventListener("keydown", (e) => {
    const cible = e.target as HTMLElement;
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
    const corps = filtresDlg.querySelector<HTMLElement>(".fd-body")!;
    corps.scrollTop = section ? document.getElementById(`fs-${section}`)!.offsetTop - corps.offsetTop : 0;
  };
  document.getElementById("ouvrir-filtres")!.addEventListener("click", () => ouvrirFiltres());
  filtresDlg.addEventListener("close", () => remonterAuxResultats());
  filtresDlg.addEventListener("click", (e) => {
    if (e.target === filtresDlg) filtresDlg.close();
  });

  document.querySelector(".pills")!.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const pill = el.closest<HTMLButtonElement>(".pill");
    if (pill) {
      if (telephone.matches) ouvrirFiltres(pill.dataset.groupe as Groupe);
      else ouvrirPop(pill);
    } else if (el.closest("#effacer")) {
      for (const g of GROUPES) etat[g] = [];
      etat.q = "";
      maj();
    }
  });

  // options (menus et fenêtre Filtres), effacements, fermetures
  document.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const opt = el.closest<HTMLButtonElement>(".opt");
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
      const tri = etat.tri;
      etat = etatVide();
      etat.tri = tri;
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
    // l'éditeur a ses propres boutons ; un clic à côté de la fenêtre ne doit pas faire perdre une saisie
    if (editeurOuvert()) return;
    const el = e.target as HTMLElement;
    const lienVersion = el.closest<HTMLAnchorElement>("a[data-version]");
    if (lienVersion) {
      // changer de version ne s'empile pas dans l'historique : « retour » ferme la fiche
      e.preventDefault();
      history.replaceState(null, "", lienVersion.getAttribute("href"));
      route();
      dlg.querySelector<HTMLElement>(`a[data-version][aria-current]`)?.focus();
    } else if (el === dlg || el.closest("[data-action=fermer]")) fermerDetail();
    else if (el.closest("[data-action=imprimer]")) window.print();
    else if (el.closest("[data-action=lien]")) {
      const texte = el.closest("[data-action=lien]")!.querySelector("span")!;
      try {
        await navigator.clipboard.writeText(location.href);
        texte.textContent = "Lien copié";
      } catch {
        texte.textContent = "Copie impossible";
      }
      setTimeout(() => (texte.textContent = "Copier le lien"), 2000);
    }
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (editeurOuvert()) {
      // Échap dans l'éditeur : comme « Annuler », après confirmation s'il y a des changements
      dlg.querySelector<HTMLButtonElement>(".ed-actions [data-ed=quitter]")?.click();
      return;
    }
    fermerDetail();
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);

}

// ---------- Démarrage ----------

async function demarrer() {
  rendreSquelette();
  // Les versions courtes ne servent qu'à la fiche : on les charge en parallèle, sans retarder la liste.
  const chargementVersions = fetch(`${import.meta.env.BASE_URL}data/versions.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  // la bande d'eau qu'on voit en haut de la page, entre la barre et le panneau du catalogue
  const bandeClaire = () => {
    const barre = document.querySelector(".topbar"), panneau = document.querySelector(".hero-card");
    if (!barre || !panneau) return null;
    const bas = barre.getBoundingClientRect().height;
    const haut = panneau.getBoundingClientRect().top + window.scrollY;
    return haut - bas > 8 ? (bas + haut) / 2 : null;
  };
  const piscine = monterPiscine(document.getElementById("piscine")!, ambianceActuelle() === "nuit", bandeClaire);
  suivreAmbiance((a) => piscine.definirNuit(a === "nuit"));
  // le bouton en haut à gauche fige le fond (pour celles et ceux que le mouvement gêne) ; le choix est retenu
  const boutonAnim = document.getElementById("anim-btn")!;
  const majBoutonAnim = () => {
    boutonAnim.setAttribute("aria-pressed", String(piscine.enPause));
    const texte = piscine.enPause ? "Relancer l'animation du fond" : "Arrêter l'animation du fond";
    boutonAnim.querySelector(".visually-hidden")!.textContent = texte;
    boutonAnim.title = texte;
  };
  boutonAnim.addEventListener("click", () => {
    piscine.definirPause(!piscine.enPause);
    majBoutonAnim();
  });
  majBoutonAnim();
  try {
    // les modifications des entraîneurs (base D1), en parallèle ; sans elles, le site marche quand même
    const chargementModifs = fetch("/api/modifs", { cache: "no-store" })
      .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : {}))
      .catch(() => ({}));
    const r = await fetch(`${import.meta.env.BASE_URL}data/seances.json`);
    if (!r.ok) throw new Error(String(r.status));
    seancesOriginales = await r.json();
    // Les séances d'Instagram et des autres sites sont dans un fichier à part, que l'import du Word ne réécrit pas.
    for (const f of ["seances-instagram.json", "seances-web.json"]) {
      const ri = await fetch(`${import.meta.env.BASE_URL}data/${f}`).catch(() => null);
      if (ri?.ok) seancesOriginales.push(...((await ri.json()) as Seance[]));
    }
    modifs = await chargementModifs;
  } catch {
    document.getElementById("liste")!.innerHTML =
      `<li class="empty"><p class="empty-title">Les séances n'ont pas pu être chargées.</p><p>Recharge la page.</p></li>`;
    return;
  }
  appliquerModifs();
  // sans session, la fenêtre de connexion s'ouvre par-dessus le catalogue
  if (ENTRAINEUR) brancherCompte(() => {});
  const dists = seances.map((s) => s.distance);
  document.getElementById("hero-sub")!.textContent =
    `${seances.length} séances du club, de ${metres(Math.min(...dists))} à ${metres(Math.max(...dists))}.`;
  brancher();
  maj(false, true);
  const active = document.querySelector<HTMLElement>(".cat[aria-pressed=true]");
  if (active) montrerCategorie(active);
  route();
  versionsOriginales = (await chargementVersions) as Versions;
  appliquerModifs();
  // une fiche déjà ouverte (lien direct vers une version) se redessine avec ses versions
  if ((document.getElementById("detail") as HTMLDialogElement).open) route();
}

demarrer();
