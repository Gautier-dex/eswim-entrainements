import "./style.css";
import type { Seance } from "./types";
import { monterPiscine } from "./pool";

// ---------- Icônes (SVG dessinés, un seul trait) ----------

const svg = (path: string, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const ICONE_CROIX = svg(`<path d="M6 6l12 12M18 6L6 18"/>`, 18);
const ICONE_LOUPE = svg(`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/>`, 22);
const ICONE_FILTRES = svg(`<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>`, 18);
const ICONE_COMPTE = svg(`<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5"/>`, 20);
const ICONE_IMPRIMER = svg(`<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/>`, 18);
const ICONE_LIEN = svg(`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`, 18);
const ICONE_FLECHE = svg(`<path d="M12 5v14M6 13l6 6 6-6"/>`, 18);

const LOGO = `<svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
  <rect width="40" height="40" rx="11" fill="#ffffff"/>
  <path d="M7 13.5c2.2-2.4 4.4-2.4 6.6 0s4.4 2.4 6.6 0 4.4-2.4 6.6 0 4.4 2.4 6.6 0" fill="none" stroke="#1d5fd0" stroke-width="3" stroke-linecap="round"/>
  <path d="M18 18.5h4v11.5h5.5v3.5h-15v-3.5H18z" fill="#063049"/>
</svg>`;

// ---------- Référentiels ----------

const NIVEAUX = [
  "Jeunes débutants et intermédiaires",
  "Jeunes confirmés",
  "Seniors, niveau régional",
  "Niveau national / universitaire",
  "Masters (adultes)",
];
const NIVEAUX_COURTS: Record<string, string> = {
  "Jeunes débutants et intermédiaires": "Jeunes débutants",
  "Jeunes confirmés": "Jeunes confirmés",
  "Seniors, niveau régional": "Seniors régional",
  "Niveau national / universitaire": "National / universitaire",
  "Masters (adultes)": "Masters",
};
const OBJECTIFS = [
  "Endurance",
  "Vitesse / sprint",
  "Technique",
  "Allure course",
  "Jambes",
  "Départs, virages, coulées",
  "Seuil / lactique",
  "Affûtage",
  "Récupération",
];
const NAGES = ["Crawl", "Dos", "Brasse", "Papillon", "4 nages", "Spécialité", "Mixte"];
const NAGES_RAPIDES = ["Crawl", "Dos", "Brasse", "Papillon", "4 nages"];
const NAGE_CLASSE: Record<string, string> = {
  Crawl: "n-crawl",
  Dos: "n-dos",
  Brasse: "n-brasse",
  Papillon: "n-pap",
  "4 nages": "n-4n",
  Spécialité: "n-spe",
  Mixte: "n-mixte",
};
const MATERIEL = ["Palmes", "Plaquettes", "Pull-buoy", "Tuba", "Planche", "Balle"];
const SANS_MATERIEL = "Sans matériel";

// clé dans le JSON -> libellé + couleur de nage
const NAGE_INFO: Record<string, { label: string; cls: string }> = {
  crawl: { label: "Crawl", cls: "n-crawl" },
  dos: { label: "Dos", cls: "n-dos" },
  brasse: { label: "Brasse", cls: "n-brasse" },
  papillon: { label: "Papillon", cls: "n-pap" },
  "4 nages": { label: "4 nages", cls: "n-4n" },
  "spécialité": { label: "Spécialité", cls: "n-spe" },
};

const D_MIN = 1000;
const D_MAX = 4500;
const D_STEP = 50;
const D_BAC = 250; // largeur d'une barre de l'histogramme

type Groupe = "niveaux" | "objectifs" | "nages" | "materiel";

// ---------- État (reflété dans l'URL) ----------

interface Etat {
  q: string;
  dmin: number;
  dmax: number;
  niveaux: string[];
  objectifs: string[];
  nages: string[];
  materiel: string[];
  tri: "distance" | "distance-desc" | "niveau" | "numero";
}

const etatVide = (): Etat => ({
  q: "",
  dmin: D_MIN,
  dmax: D_MAX,
  niveaux: [],
  objectifs: [],
  nages: [],
  materiel: [],
  tri: "distance",
});

function lireUrl(): Etat {
  const p = new URLSearchParams(location.search);
  const liste = (k: string) => (p.get(k) ? p.get(k)!.split("|") : []);
  const e = etatVide();
  e.q = p.get("q") ?? "";
  e.dmin = Number(p.get("dmin") ?? D_MIN) || D_MIN;
  e.dmax = Number(p.get("dmax") ?? D_MAX) || D_MAX;
  e.niveaux = liste("niveau");
  e.objectifs = liste("objectif");
  e.nages = liste("nage");
  e.materiel = liste("materiel");
  const tri = p.get("tri");
  if (tri === "distance-desc" || tri === "niveau" || tri === "numero") e.tri = tri;
  return e;
}

function ecrireUrl(e: Etat) {
  const p = new URLSearchParams();
  if (e.q) p.set("q", e.q);
  if (e.dmin !== D_MIN) p.set("dmin", String(e.dmin));
  if (e.dmax !== D_MAX) p.set("dmax", String(e.dmax));
  if (e.niveaux.length) p.set("niveau", e.niveaux.join("|"));
  if (e.objectifs.length) p.set("objectif", e.objectifs.join("|"));
  if (e.nages.length) p.set("nage", e.nages.join("|"));
  if (e.materiel.length) p.set("materiel", e.materiel.join("|"));
  if (e.tri !== "distance") p.set("tri", e.tri);
  const qs = p.toString();
  history.replaceState(null, "", (qs ? "?" + qs : location.pathname) + location.hash);
}

// ---------- Utilitaires ----------

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const nombre = (n: number) => n.toLocaleString("fr-FR").replace(/ /g, " ");
const metres = (n: number) => nombre(n) + " m";

/** Volume d'un bloc en mètres : « 4 × 400 m » → 1600, « 750 m » → 750, « 10 min » → 0. */
function volumeBloc(v: string): number {
  const t = v.replace(/ /g, " ");
  if (/min|sec|\bs\b/.test(t) && !/\bm\b/.test(t)) return 0;
  const m = t.match(/(?:(\d+)\s*[×x]\s*)?(\d+(?:,\d+)?)\s*m\b/);
  if (!m) return 0;
  return (Number(m[1] ?? 1) || 1) * Number(m[2].replace(",", "."));
}

/** Famille d'un bloc, pour le profil de la séance. */
function familleBloc(titre: string): { cls: string; label: string } {
  const t = norm(titre);
  if (/echauff|avant|pre-serie|preparation/.test(t)) return { cls: "b-echauff", label: "Échauffement" };
  if (/fin|recup|retour|souple|pour finir|en fin/.test(t)) return { cls: "b-fin", label: "Récupération" };
  if (/vitesse|sprint|depart|virage|relais|allure|course/.test(t)) return { cls: "b-vitesse", label: "Vitesse" };
  if (/jambe|palmes|coulee/.test(t)) return { cls: "b-jambes", label: "Jambes" };
  if (/educ|technique|pull|plaquette|respiration|amplitude/.test(t)) return { cls: "b-tech", label: "Technique" };
  return { cls: "b-corps", label: "Corps" };
}

// ---------- Données et filtres ----------

let seances: Seance[] = [];
const index = new Map<string, string>();
let etat = lireUrl();

function construireIndex() {
  for (const s of seances) {
    const texte = [
      s.titre,
      s.notes.join(" "),
      s.materielTexte ?? "",
      ...s.blocs.map((b) => b.titre + " " + b.lignes.map((l) => l.texte).join(" ")),
    ].join(" ");
    index.set(s.id, norm(texte));
  }
}

/** Filtre les séances ; `sauf` ignore un critère (pour compter les options de ce critère). */
function correspond(s: Seance, sauf?: Groupe | "distance"): boolean {
  if (sauf !== "distance" && (s.distance < etat.dmin || s.distance > etat.dmax)) return false;
  if (sauf !== "niveaux" && etat.niveaux.length && !etat.niveaux.includes(s.niveau)) return false;
  if (sauf !== "objectifs" && etat.objectifs.length && !etat.objectifs.some((o) => s.objectifs.includes(o))) return false;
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
    numero: (a, b) => a.numero - b.numero,
  };
  return res.sort(cmp[etat.tri]);
}

function compterOptions(g: Groupe): Map<string, number> {
  const c = new Map<string, number>();
  const add = (k: string) => c.set(k, (c.get(k) ?? 0) + 1);
  for (const s of seances) {
    if (!correspond(s, g)) continue;
    if (g === "niveaux") add(s.niveau);
    else if (g === "nages") add(s.nagePrincipale);
    else if (g === "objectifs") s.objectifs.forEach(add);
    else {
      s.materiel.forEach(add);
      if (!s.materiel.length) add(SANS_MATERIEL);
    }
  }
  return c;
}

// ---------- Squelette ----------

const app = document.querySelector<HTMLDivElement>("#app")!;

function rendreSquelette() {
  const nbBacs = (D_MAX - D_MIN) / D_BAC;
  app.innerHTML = `
    <div class="pool" id="piscine" aria-hidden="true"></div>

    <header class="topbar">
      <a class="logo" href="./" aria-label="ESWIM, retour à l'accueil">
        ${LOGO}
        <span class="logo-text">
          <span class="logo-name">ESWIM</span>
          <span class="logo-sub">Pôle natation Efrei</span>
        </span>
      </a>
      <button type="button" class="login" id="connexion" aria-haspopup="dialog">
        ${ICONE_COMPTE}<span class="login-long">Espace entraîneurs</span><span class="login-court">Connexion</span>
      </button>
    </header>

    <section class="hero" aria-labelledby="titre-page">
      <div class="hero-plate">
        <h1 class="hero-title" id="titre-page">Entraînements</h1>
        <p class="hero-sub" id="hero-sub">Les séances du club, à filtrer par distance, niveau, objectif et nage.</p>
        <label class="search">
          <span class="visually-hidden">Rechercher une séance</span>
          ${ICONE_LOUPE}
          <input type="search" id="q" placeholder="Rechercher : coulées, pyramide, 4 × 400…" autocomplete="off" enterkeyhint="search" />
          <kbd class="search-key" aria-hidden="true">/</kbd>
        </label>
        <div class="quick" role="group" aria-label="Choisir une nage">
          ${NAGES_RAPIDES.map(
            (n) =>
              `<button type="button" class="quick-chip" data-nage="${esc(n)}" aria-pressed="false"><i class="dot ${NAGE_CLASSE[n]}"></i>${esc(n)}</button>`,
          ).join("")}
        </div>
      </div>
      <a class="hero-scroll" href="#resultats">${ICONE_FLECHE}<span>Voir les séances</span></a>
    </section>

    <main class="layout" id="resultats">
      <aside class="filters" id="filtres" aria-label="Filtres">
        <div class="filters-head">
          <h2>Affiner</h2>
          <button type="button" class="link" id="reset">Tout effacer</button>
        </div>

        <section class="f-group" aria-labelledby="f-distance">
          <div class="f-head">
            <h3 id="f-distance">Distance</h3>
            <span class="f-value" id="d-valeur"></span>
          </div>
          <div class="histo" id="histo" aria-hidden="true">${"<span></span>".repeat(nbBacs)}</div>
          <div class="lane">
            <div class="lane-fill" id="lane-fill"></div>
            <input type="range" id="dmin" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" aria-label="Distance minimale" />
            <input type="range" id="dmax" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" aria-label="Distance maximale" />
          </div>
          <div class="lane-values">
            <label><span class="visually-hidden">Distance minimale en mètres</span><input type="number" id="dmin-n" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" inputmode="numeric" /><span aria-hidden="true">m</span></label>
            <span class="lane-sep" aria-hidden="true"></span>
            <label><span class="visually-hidden">Distance maximale en mètres</span><input type="number" id="dmax-n" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" inputmode="numeric" /><span aria-hidden="true">m</span></label>
          </div>
        </section>

        ${groupe("Nage principale", "nages", NAGES, (v) => `<i class="dot ${NAGE_CLASSE[v]}"></i>${esc(v)}`)}
        ${groupeNiveaux()}
        ${groupe("Objectif", "objectifs", OBJECTIFS)}
        ${groupe("Matériel", "materiel", [...MATERIEL, SANS_MATERIEL])}

        <div class="filters-foot">
          <button type="button" class="close-filters" id="fermer-filtres">Voir les séances</button>
        </div>
      </aside>

      <section class="results" aria-labelledby="compte">
        <div class="results-bar">
          <h2 id="compte" class="count" aria-live="polite"></h2>
          <button type="button" class="open-filters" id="ouvrir-filtres">${ICONE_FILTRES}<span>Filtres</span><span class="badge" id="nb-filtres"></span></button>
          <label class="sort">
            <span class="visually-hidden">Trier les séances</span>
            <select id="tri">
              <option value="distance">Plus courtes d'abord</option>
              <option value="distance-desc">Plus longues d'abord</option>
              <option value="niveau">Par niveau</option>
              <option value="numero">Par numéro</option>
            </select>
          </label>
          <div id="actifs" class="active-filters"></div>
        </div>
        <ul class="cards" id="liste"></ul>
        <p class="footnote">
          Séances traduites de la série « Daily Swim Coach Workout » de SwimSwam. La plupart sont écrites pour un
          bassin de 25 yards : en bassin de 25 m, on nage le même nombre de longueurs, soit environ 10 % de distance en plus.
          Les tags (objectif, nage principale, matériel) sont calculés automatiquement et peuvent se tromper.
        </p>
      </section>
    </main>

    <dialog id="detail" class="sheet-dialog" aria-labelledby="detail-titre"></dialog>

    <dialog id="login" class="login-dialog" aria-labelledby="login-titre">
      <form method="dialog" class="login-box">
        <span class="login-icon">${ICONE_COMPTE}</span>
        <h2 id="login-titre">Espace entraîneurs</h2>
        <p>La connexion des entraîneurs n'est pas encore ouverte.</p>
        <p>Elle permettra d'ajouter et de modifier des séances, et de suivre leur utilisation.</p>
        <button class="btn" value="ok">Compris</button>
      </form>
    </dialog>
  `;
}

function groupe(titre: string, cle: Groupe, valeurs: string[], label = (v: string) => esc(v)) {
  return `
    <section class="f-group" aria-labelledby="f-${cle}">
      <div class="f-head"><h3 id="f-${cle}">${esc(titre)}</h3></div>
      <div class="chips">
        ${valeurs
          .map(
            (v) =>
              `<button type="button" class="chip" data-cle="${cle}" data-val="${esc(v)}" aria-pressed="false">${label(v)}<span class="chip-n"></span></button>`,
          )
          .join("")}
      </div>
    </section>`;
}

function barresNiveau(i: number) {
  if (i >= 4) return `<span class="lvl-bars lvl-m" aria-hidden="true">M</span>`;
  return `<span class="lvl-bars" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</span>`;
}

function groupeNiveaux() {
  return `
    <section class="f-group" aria-labelledby="f-niveaux">
      <div class="f-head"><h3 id="f-niveaux">Niveau</h3></div>
      <div class="levels">
        ${NIVEAUX.map(
          (n, i) => `
          <button type="button" class="level chip" data-cle="niveaux" data-val="${esc(n)}" aria-pressed="false">
            ${barresNiveau(i)}
            <span class="level-name">${esc(n)}</span>
            <span class="chip-n"></span>
          </button>`,
        ).join("")}
      </div>
    </section>`;
}

// ---------- Cartes ----------

function barreNages(s: Seance, grande = false) {
  const parts = Object.entries(s.nages).filter(([, v]) => v > 0);
  if (!parts.length) {
    return `<span class="rope rope-empty${grande ? " rope-lg" : ""}" title="Nage au choix ou non précisée"></span>`;
  }
  const titre = parts.map(([k, v]) => `${NAGE_INFO[k]?.label ?? k} ${v} %`).join(", ");
  return `<span class="rope${grande ? " rope-lg" : ""}" role="img" aria-label="Répartition des nages : ${esc(titre)}" title="${esc(titre)}">${parts
    .map(([k, v]) => `<span class="${NAGE_INFO[k]?.cls ?? ""}" style="flex-grow:${v}"></span>`)
    .join("")}</span>`;
}

function carte(s: Seance) {
  const objectifs = s.objectifs.join(", ");
  const mat = s.materiel.length ? s.materiel.join(", ").toLowerCase() : "";
  return `
    <li>
      <a href="#/seance/${s.id}" class="card">
        <span class="card-top">
          <span class="card-level">${barresNiveau(s.niveauIndex)}${esc(NIVEAUX_COURTS[s.niveau] ?? s.niveau)}</span>
          <span class="card-num">n° ${s.numero}</span>
        </span>
        <span class="card-title">${esc(s.titre)}</span>
        <span class="card-goals">${esc(objectifs)}</span>
        <span class="card-bottom">
          <span class="card-dist">${nombre(s.distance)}<small>m</small></span>
          <span class="card-side">
            <span class="card-stroke"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(s.nagePrincipale)}</span>
            ${mat ? `<span class="card-mat">avec ${esc(mat)}</span>` : `<span class="card-mat">sans matériel</span>`}
          </span>
        </span>
        ${barreNages(s)}
      </a>
    </li>`;
}

function rendreListe() {
  const res = filtrer();
  const liste = document.getElementById("liste")!;
  document.getElementById("compte")!.innerHTML =
    res.length === 0 ? "Aucune séance" : `<span class="count-n">${res.length}</span> séance${res.length > 1 ? "s" : ""}`;
  document.getElementById("fermer-filtres")!.textContent =
    res.length === 0 ? "Aucune séance" : `Voir ${res.length > 1 ? `les ${res.length} séances` : "la séance"}`;
  liste.innerHTML = res.length
    ? res.map(carte).join("")
    : `<li class="empty">
         <p class="empty-title">Aucune séance ne correspond.</p>
         <p>Élargis la fourchette de distance ou retire un filtre.</p>
         <button type="button" class="btn" data-action="reset">Effacer les filtres</button>
       </li>`;
  rendreFiltresActifs();
  rendreCompteurs();
}

function rendreCompteurs() {
  for (const g of ["niveaux", "objectifs", "nages", "materiel"] as const) {
    const c = compterOptions(g);
    document.querySelectorAll<HTMLButtonElement>(`.chip[data-cle="${g}"]`).forEach((b) => {
      const n = c.get(b.dataset.val!) ?? 0;
      b.querySelector(".chip-n")!.textContent = String(n);
      const actif = etat[g].includes(b.dataset.val!);
      b.disabled = n === 0 && !actif;
    });
  }
  // histogramme des distances, sans tenir compte du filtre de distance
  const bacs = new Array((D_MAX - D_MIN) / D_BAC).fill(0);
  for (const s of seances) {
    if (!correspond(s, "distance")) continue;
    const i = Math.min(bacs.length - 1, Math.max(0, Math.floor((s.distance - D_MIN) / D_BAC)));
    bacs[i]++;
  }
  const max = Math.max(1, ...bacs);
  document.querySelectorAll<HTMLSpanElement>("#histo span").forEach((el, i) => {
    const a = D_MIN + i * D_BAC, b = a + D_BAC;
    el.style.height = `${bacs[i] ? 8 + (bacs[i] / max) * 92 : 0}%`;
    el.classList.toggle("in", b > etat.dmin && a < etat.dmax);
  });
}

function nbFiltres() {
  return (
    etat.niveaux.length +
    etat.objectifs.length +
    etat.nages.length +
    etat.materiel.length +
    (etat.dmin !== D_MIN || etat.dmax !== D_MAX ? 1 : 0) +
    (etat.q ? 1 : 0)
  );
}

function rendreFiltresActifs() {
  const n = nbFiltres();
  document.getElementById("nb-filtres")!.textContent = n ? String(n) : "";
  const actifs: string[] = [];
  if (etat.dmin !== D_MIN || etat.dmax !== D_MAX)
    actifs.push(pastille("distance", "", `${nombre(etat.dmin)} à ${metres(etat.dmax)}`));
  for (const cle of ["nages", "niveaux", "objectifs", "materiel"] as const)
    for (const v of etat[cle]) actifs.push(pastille(cle, v, cle === "niveaux" ? NIVEAUX_COURTS[v] : v));
  if (etat.q) actifs.push(pastille("q", "", `« ${etat.q} »`));
  if (actifs.length > 1) actifs.push(`<button type="button" class="link link-small" data-action="reset">Tout effacer</button>`);
  document.getElementById("actifs")!.innerHTML = actifs.join("");
}

function pastille(cle: string, val: string, label: string) {
  return `<button type="button" class="pill" data-retire="${cle}" data-val="${esc(val)}" aria-label="Retirer le filtre ${esc(label)}">${esc(label)}${ICONE_CROIX}</button>`;
}

function synchroniserControles() {
  const q = document.getElementById("q") as HTMLInputElement;
  if (document.activeElement !== q) q.value = etat.q;
  const tri = document.getElementById("tri") as HTMLSelectElement;
  tri.value = etat.tri;
  tri.toggleAttribute("data-actif", etat.tri !== "distance");
  for (const id of ["dmin", "dmin-n"]) (document.getElementById(id) as HTMLInputElement).value = String(etat.dmin);
  for (const id of ["dmax", "dmax-n"]) (document.getElementById(id) as HTMLInputElement).value = String(etat.dmax);
  const fill = document.getElementById("lane-fill")!;
  const pct = (v: number) => ((v - D_MIN) / (D_MAX - D_MIN)) * 100;
  fill.style.left = pct(etat.dmin) + "%";
  fill.style.right = 100 - pct(etat.dmax) + "%";
  document.getElementById("d-valeur")!.textContent =
    etat.dmin === D_MIN && etat.dmax === D_MAX ? "Toutes" : `${nombre(etat.dmin)} – ${metres(etat.dmax)}`;
  document.querySelectorAll<HTMLButtonElement>(".chip").forEach((b) => {
    const cle = b.dataset.cle as Groupe;
    b.setAttribute("aria-pressed", String(etat[cle].includes(b.dataset.val!)));
  });
  document.querySelectorAll<HTMLButtonElement>(".quick-chip").forEach((b) => {
    b.setAttribute("aria-pressed", String(etat.nages.includes(b.dataset.nage!)));
  });
}

function maj(remonter = true) {
  ecrireUrl(etat);
  synchroniserControles();
  rendreListe();
  if (remonter && !tiroir.matches) remonterAuxResultats();
}

const tiroir = matchMedia("(max-width: 960px)");

/** Après un changement de filtre, si le haut de la liste est passé hors de l'écran, on y revient. */
function remonterAuxResultats() {
  const barre = document.querySelector<HTMLElement>(".topbar")!.offsetHeight;
  const haut = document.getElementById("resultats")!.getBoundingClientRect().top + scrollY - barre;
  if (scrollY > haut) window.scrollTo({ top: haut });
}

// ---------- Fiche d'une séance ----------

function profil(s: Seance) {
  const blocs = s.blocs
    .map((b) => ({ titre: b.titre, m: volumeBloc(b.volume), f: familleBloc(b.titre) }))
    .filter((b) => b.titre && b.m > 0);
  const total = blocs.reduce((a, b) => a + b.m, 0);
  if (!total || blocs.length < 2) return "";
  return `
    <div class="profile">
      <h3 class="sheet-h">Déroulé</h3>
      <div class="profile-bar" role="img" aria-label="Déroulé : ${esc(blocs.map((b) => `${b.titre} ${metres(b.m)}`).join(", "))}">
        ${blocs.map((b) => `<span class="${b.f.cls}" style="flex-grow:${b.m}" title="${esc(b.titre)} : ${metres(b.m)}"></span>`).join("")}
      </div>
      <ol class="profile-legend">
        ${blocs.map((b) => `<li><i class="dot ${b.f.cls}"></i><span>${esc(b.titre)}</span><b>${metres(Math.round(b.m))}</b></li>`).join("")}
      </ol>
    </div>`;
}

function rendreDetail(s: Seance) {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const legende = Object.entries(s.nages)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<li><i class="dot ${NAGE_INFO[k]?.cls ?? ""}"></i>${esc(NAGE_INFO[k]?.label ?? k)}<b>${v} %</b></li>`)
    .join("");
  dlg.innerHTML = `
    <article class="sheet">
      <header class="sheet-head">
        <div class="sheet-head-top">
          <span class="card-level">${barresNiveau(s.niveauIndex)}${esc(s.niveau)}</span>
          <span class="sheet-num">n° ${s.numero}</span>
          <button type="button" class="sheet-close" data-action="fermer" aria-label="Fermer la séance">${ICONE_CROIX}</button>
        </div>
        <h2 id="detail-titre">${esc(s.titre)}</h2>
        <div class="sheet-facts">
          <span class="sheet-dist">${nombre(s.distance)}<small>m</small></span>
          <span class="sheet-fact"><i class="dot ${NAGE_CLASSE[s.nagePrincipale]}"></i>${esc(s.nagePrincipale)}</span>
          ${s.objectifs.map((o) => `<span class="sheet-fact">${esc(o)}</span>`).join("")}
        </div>
      </header>

      <div class="sheet-body">
        <div class="sheet-overview">
          ${profil(s)}
          <div class="strokes">
            <h3 class="sheet-h">Nages</h3>
            ${barreNages(s, true)}
            ${legende ? `<ul class="legend">${legende}</ul>` : `<p class="legend-empty">Nage au choix ou non précisée.</p>`}
          </div>
        </div>

        ${
          s.materiel.length || s.materielTexte
            ? `<p class="sheet-note"><b>Matériel :</b> ${esc(s.materielTexte ?? s.materiel.join(", ").toLowerCase())}</p>`
            : ""
        }
        ${s.notes.map((n) => `<p class="sheet-note">${esc(n)}</p>`).join("")}

        <div class="blocs">
          ${s.blocs
            .map((b) => {
              const f = familleBloc(b.titre);
              return `
            <section class="bloc">
              ${b.titre ? `<h3><span class="bloc-name"><i class="dot ${f.cls}"></i>${esc(b.titre)}</span>${b.volume ? `<span class="bloc-vol">${esc(b.volume)}</span>` : ""}</h3>` : ""}
              ${b.lignes.length ? `<ul>${b.lignes.map((l) => `<li style="--d:${l.niveau}">${esc(l.texte)}</li>`).join("")}</ul>` : ""}
            </section>`;
            })
            .join("")}
        </div>

        <div class="sheet-total"><span>Total</span><span>${metres(s.distance)}</span></div>
      </div>

      <footer class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-action="lien">${ICONE_LIEN}<span>Copier le lien</span></button>
        <button type="button" class="btn btn-ghost" data-action="imprimer">${ICONE_IMPRIMER}<span>Imprimer</span></button>
        <button type="button" class="btn" data-action="fermer">Fermer</button>
      </footer>
    </article>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function route() {
  const m = location.hash.match(/^#\/seance\/(\d+)$/);
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const s = m ? seances.find((x) => x.id === m[1]) : undefined;
  if (s) {
    rendreDetail(s);
    document.title = `${s.titre} · ESWIM`;
  } else {
    if (dlg.open) dlg.close();
    document.title = "ESWIM · Entraînements";
  }
}

function fermerDetail() {
  history.pushState(null, "", location.pathname + location.search);
  route();
}

// ---------- Événements ----------

function allerAuxResultats() {
  const cible = document.getElementById("resultats")!;
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: cible.getBoundingClientRect().top + scrollY - 76, behavior: reduit ? "auto" : "smooth" });
}

function brancher() {
  const q = document.getElementById("q") as HTMLInputElement;
  let t: number | undefined;
  q.addEventListener("input", () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      etat.q = q.value.trim();
      ecrireUrl(etat);
      rendreListe();
    }, 120);
  });
  q.addEventListener("keydown", (e) => {
    if (e.key === "Enter") allerAuxResultats();
  });
  document.addEventListener("keydown", (e) => {
    const cible = e.target as HTMLElement;
    if (e.key === "/" && !/input|select|textarea/i.test(cible.tagName) && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      q.focus();
    }
  });

  const borne = (v: number) => Math.min(D_MAX, Math.max(D_MIN, Math.round(v / D_STEP) * D_STEP));
  const regler = (qui: "dmin" | "dmax", v: number) => {
    v = borne(v);
    if (qui === "dmin") etat.dmin = Math.min(v, etat.dmax);
    else etat.dmax = Math.max(v, etat.dmin);
    maj();
  };
  for (const qui of ["dmin", "dmax"] as const) {
    document.getElementById(qui)!.addEventListener("input", (e) => regler(qui, Number((e.target as HTMLInputElement).value)));
    document.getElementById(qui + "-n")!.addEventListener("change", (e) => regler(qui, Number((e.target as HTMLInputElement).value)));
  }

  document.getElementById("tri")!.addEventListener("change", (e) => {
    etat.tri = (e.target as HTMLSelectElement).value as Etat["tri"];
    maj();
  });

  const basculer = (cle: Groupe, v: string) => {
    etat[cle] = etat[cle].includes(v) ? etat[cle].filter((x) => x !== v) : [...etat[cle], v];
    maj();
  };

  document.getElementById("filtres")!.addEventListener("click", (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLButtonElement>(".chip");
    if (chip) basculer(chip.dataset.cle as Groupe, chip.dataset.val!);
  });

  document.querySelector(".quick")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".quick-chip");
    if (!b) return;
    basculer("nages", b.dataset.nage!);
    allerAuxResultats();
  });

  document.querySelector(".hero-scroll")!.addEventListener("click", (e) => {
    e.preventDefault();
    allerAuxResultats();
  });

  const reset = () => {
    const tri = etat.tri;
    etat = etatVide();
    etat.tri = tri;
    maj();
  };
  document.getElementById("reset")!.addEventListener("click", reset);

  document.querySelector(".results")!.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (el.closest("[data-action=reset]")) return reset();
    const pill = el.closest<HTMLButtonElement>(".pill");
    if (pill) {
      const cle = pill.dataset.retire!;
      if (cle === "distance") (etat.dmin = D_MIN), (etat.dmax = D_MAX);
      else if (cle === "q") etat.q = "";
      else {
        const k = cle as Groupe;
        etat[k] = etat[k].filter((x) => x !== pill.dataset.val);
      }
      maj();
    }
  });

  const panneau = document.getElementById("filtres")!;
  document.getElementById("ouvrir-filtres")!.addEventListener("click", () => {
    panneau.classList.add("open");
    document.body.classList.add("no-scroll");
  });
  document.getElementById("fermer-filtres")!.addEventListener("click", () => {
    panneau.classList.remove("open");
    document.body.classList.remove("no-scroll");
    remonterAuxResultats();
  });

  const dlg = document.getElementById("detail") as HTMLDialogElement;
  dlg.addEventListener("click", async (e) => {
    const el = e.target as HTMLElement;
    if (el === dlg || el.closest("[data-action=fermer]")) fermerDetail();
    else if (el.closest("[data-action=imprimer]")) window.print();
    else if (el.closest("[data-action=lien]")) {
      const b = el.closest<HTMLButtonElement>("[data-action=lien]")!;
      try {
        await navigator.clipboard.writeText(location.href);
        b.querySelector("span")!.textContent = "Lien copié";
      } catch {
        b.querySelector("span")!.textContent = "Copie impossible";
      }
      setTimeout(() => (b.querySelector("span")!.textContent = "Copier le lien"), 2000);
    }
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    fermerDetail();
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);

  const login = document.getElementById("login") as HTMLDialogElement;
  document.getElementById("connexion")!.addEventListener("click", () => login.showModal());
  login.addEventListener("click", (e) => {
    if (e.target === login) login.close();
  });

  // en descendant vers les séances, la piscine se floute pour laisser ressortir le contenu
  const hero = document.querySelector(".hero")!;
  new IntersectionObserver(
    ([entree]) => document.body.classList.toggle("immerge", entree.intersectionRatio < 0.55),
    { threshold: [0, 0.55, 1] },
  ).observe(hero);
}

// ---------- Démarrage ----------

async function demarrer() {
  rendreSquelette();
  monterPiscine(document.getElementById("piscine")!);
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/seances.json`);
    if (!r.ok) throw new Error(String(r.status));
    seances = await r.json();
  } catch {
    document.getElementById("liste")!.innerHTML =
      `<li class="empty"><p class="empty-title">Les séances n'ont pas pu être chargées.</p><p>Recharge la page.</p></li>`;
    return;
  }
  construireIndex();
  const dists = seances.map((s) => s.distance);
  document.getElementById("hero-sub")!.textContent =
    `${seances.length} séances de ${metres(Math.min(...dists))} à ${metres(Math.max(...dists))}, à filtrer par distance, nage, niveau et objectif.`;
  brancher();
  maj(false);
  route();
}

demarrer();
