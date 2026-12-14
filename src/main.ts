import "./style.css";
import type { Seance } from "./types";
import { monterPiscine } from "./pool";

const ICONE_CROIX = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const ICONE_LOUPE = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const ICONE_FILTRES = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;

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

const metres = (n: number) => n.toLocaleString("fr-FR").replace(/ /g, " ") + " m";

// ---------- Données ----------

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

function filtrer(): Seance[] {
  const mots = norm(etat.q).split(/\s+/).filter(Boolean);
  const res = seances.filter((s) => {
    if (s.distance < etat.dmin || s.distance > etat.dmax) return false;
    if (etat.niveaux.length && !etat.niveaux.includes(s.niveau)) return false;
    if (etat.objectifs.length && !etat.objectifs.some((o) => s.objectifs.includes(o))) return false;
    if (etat.nages.length && !etat.nages.includes(s.nagePrincipale)) return false;
    if (etat.materiel.length) {
      const ok = etat.materiel.some((m) =>
        m === SANS_MATERIEL ? s.materiel.length === 0 : s.materiel.includes(m),
      );
      if (!ok) return false;
    }
    if (mots.length) {
      const t = index.get(s.id)!;
      if (!mots.every((m) => t.includes(m))) return false;
    }
    return true;
  });
  const cmp: Record<Etat["tri"], (a: Seance, b: Seance) => number> = {
    distance: (a, b) => a.distance - b.distance || a.numero - b.numero,
    "distance-desc": (a, b) => b.distance - a.distance || a.numero - b.numero,
    niveau: (a, b) => a.niveauIndex - b.niveauIndex || a.distance - b.distance,
    numero: (a, b) => a.numero - b.numero,
  };
  return res.sort(cmp[etat.tri]);
}

// ---------- Rendu ----------

const app = document.querySelector<HTMLDivElement>("#app")!;

function rendreSquelette() {
  app.innerHTML = `
    <div class="pool" id="piscine" aria-hidden="true"></div>

    <header class="hero">
      <a class="brand" href="./" aria-label="ESWIM, accueil">
        <span class="brand-mark" aria-hidden="true"></span>
        <span class="brand-name">ESWIM</span>
      </a>
      <div class="hero-body">
        <h1 class="hero-title">Entraînements</h1>
        <div class="hero-card">
          <p class="hero-sub" id="hero-sub">Les séances du club, à filtrer par distance, niveau, objectif et nage.</p>
          <label class="hero-search">
            <span class="visually-hidden">Rechercher une séance</span>
            ${ICONE_LOUPE}
            <input type="search" id="q" placeholder="Rechercher : coulées, pyramide…" autocomplete="off" enterkeyhint="search" />
          </label>
        </div>
      </div>
    </header>

    <main class="layout">
      <aside class="filters" id="filtres" aria-label="Filtres">
        <div class="filters-head">
          <h2>Filtres</h2>
          <button type="button" class="link" id="reset">Tout effacer</button>
        </div>

        <fieldset class="f-group">
          <legend class="f-label">Distance</legend>
          <div class="lane" id="lane">
            <div class="lane-fill" id="lane-fill"></div>
            <input type="range" id="dmin" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" aria-label="Distance minimale" />
            <input type="range" id="dmax" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" aria-label="Distance maximale" />
          </div>
          <div class="lane-values">
            <label>de <input type="number" id="dmin-n" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" inputmode="numeric" /> m</label>
            <label>à <input type="number" id="dmax-n" min="${D_MIN}" max="${D_MAX}" step="${D_STEP}" inputmode="numeric" /> m</label>
          </div>
          <div class="presets" id="presets">
            ${[
              [D_MIN, 2000],
              [2000, 2500],
              [2500, 3000],
              [3000, 3500],
              [3500, 4000],
              [4000, D_MAX],
            ]
              .map(
                ([a, b]) =>
                  `<button type="button" class="preset" data-a="${a}" data-b="${b}">${a === D_MIN ? "moins de 2000" : `${a}–${b}`}</button>`,
              )
              .join("")}
          </div>
        </fieldset>

        ${groupe("Niveau", "niveaux", NIVEAUX, (n) => NIVEAUX_COURTS[n])}
        ${groupe("Objectif", "objectifs", OBJECTIFS)}
        ${groupe("Nage principale", "nages", NAGES)}
        ${groupe("Matériel", "materiel", [...MATERIEL, SANS_MATERIEL])}
        <div class="filters-foot">
          <button type="button" class="close-filters" id="fermer-filtres">Voir les séances</button>
        </div>
      </aside>

      <section class="results" aria-labelledby="compte">
        <div class="toolbar">
          <p id="compte" class="count" aria-live="polite"></p>
          <button type="button" class="open-filters" id="ouvrir-filtres">${ICONE_FILTRES}Filtres <span id="nb-filtres"></span></button>
          <label class="sort">
            <span>Trier</span>
            <select id="tri">
              <option value="distance">Distance croissante</option>
              <option value="distance-desc">Distance décroissante</option>
              <option value="niveau">Niveau</option>
              <option value="numero">Numéro</option>
            </select>
          </label>
        </div>
        <div id="actifs" class="active-filters"></div>
        <ol class="startlist" id="liste"></ol>
        <p class="footnote">
          Séances traduites de la série « Daily Swim Coach Workout » de SwimSwam. La plupart sont écrites pour un
          bassin de 25 yards : en bassin de 25 m, on nage le même nombre de longueurs, soit environ 10 % de distance en plus.
          Les tags (objectif, nage principale, matériel) sont calculés automatiquement et peuvent se tromper.
        </p>
      </section>
    </main>

    <dialog id="detail" aria-labelledby="detail-titre"></dialog>
  `;
}

function groupe(titre: string, cle: keyof Etat, valeurs: string[], label = (v: string) => v) {
  return `
    <fieldset class="f-group">
      <legend class="f-label">${esc(titre)}</legend>
      <div class="chips">
        ${valeurs
          .map(
            (v) =>
              `<button type="button" class="chip" data-cle="${cle}" data-val="${esc(v)}" aria-pressed="false">${esc(label(v))}</button>`,
          )
          .join("")}
      </div>
    </fieldset>`;
}

function barreNages(s: Seance, grande = false) {
  const parts = Object.entries(s.nages).filter(([, v]) => v > 0);
  if (!parts.length) {
    return `<span class="rope rope-empty${grande ? " rope-lg" : ""}" title="Nage non précisée (au choix)"></span>`;
  }
  const titre = parts.map(([k, v]) => `${NAGE_INFO[k]?.label ?? k} ${v} %`).join(", ");
  return `<span class="rope${grande ? " rope-lg" : ""}" role="img" aria-label="Répartition des nages : ${esc(titre)}" title="${esc(titre)}">${parts
    .map(([k, v]) => `<span class="${NAGE_INFO[k]?.cls ?? ""}" style="flex-grow:${v}"></span>`)
    .join("")}</span>`;
}

function ligneSeance(s: Seance) {
  const tags = [
    `<span class="tag tag-niveau lvl-${s.niveauIndex}">${esc(NIVEAUX_COURTS[s.niveau] ?? s.niveau)}</span>`,
    `<span class="tag tag-nage">${esc(s.nagePrincipale)}</span>`,
    ...s.objectifs.map((o) => `<span class="tag">${esc(o)}</span>`),
  ].join("");
  return `
    <li class="row">
      <a href="#/seance/${s.id}" class="row-link">
        <span class="row-num" aria-hidden="true">${s.numero}</span>
        <span class="row-main">
          <span class="row-title">${esc(s.titre)}</span>
          <span class="row-tags">${tags}</span>
        </span>
        <span class="row-side">
          <span class="row-dist">${metres(s.distance)}</span>
          ${barreNages(s)}
        </span>
      </a>
    </li>`;
}

function rendreListe() {
  const res = filtrer();
  const liste = document.getElementById("liste")!;
  document.getElementById("compte")!.textContent =
    res.length === 0 ? "Aucune séance" : `${res.length} séance${res.length > 1 ? "s" : ""}`;
  document.getElementById("fermer-filtres")!.textContent =
    res.length === 0 ? "Aucune séance" : `Voir ${res.length > 1 ? `les ${res.length} séances` : "la séance"}`;
  liste.innerHTML = res.length
    ? res.map(ligneSeance).join("")
    : `<li class="empty">
         <p>Aucune séance ne correspond à ces filtres.</p>
         <p>Élargis la fourchette de distance ou retire un filtre.</p>
         <button type="button" class="btn" data-action="reset">Effacer les filtres</button>
       </li>`;
  rendreFiltresActifs();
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
  document.getElementById("nb-filtres")!.textContent = n ? `(${n})` : "";
  const actifs: string[] = [];
  if (etat.dmin !== D_MIN || etat.dmax !== D_MAX)
    actifs.push(pastille("distance", "", `${metres(etat.dmin)} à ${metres(etat.dmax)}`));
  for (const cle of ["niveaux", "objectifs", "nages", "materiel"] as const)
    for (const v of etat[cle]) actifs.push(pastille(cle, v, cle === "niveaux" ? NIVEAUX_COURTS[v] : v));
  if (etat.q) actifs.push(pastille("q", "", `« ${etat.q} »`));
  document.getElementById("actifs")!.innerHTML = actifs.join("");
}

function pastille(cle: string, val: string, label: string) {
  return `<button type="button" class="pill" data-retire="${cle}" data-val="${esc(val)}" aria-label="Retirer le filtre ${esc(label)}">${esc(label)}${ICONE_CROIX}</button>`;
}

function synchroniserControles() {
  (document.getElementById("q") as HTMLInputElement).value = etat.q;
  (document.getElementById("tri") as HTMLSelectElement).value = etat.tri;
  for (const id of ["dmin", "dmin-n"]) (document.getElementById(id) as HTMLInputElement).value = String(etat.dmin);
  for (const id of ["dmax", "dmax-n"]) (document.getElementById(id) as HTMLInputElement).value = String(etat.dmax);
  const fill = document.getElementById("lane-fill")!;
  const pct = (v: number) => ((v - D_MIN) / (D_MAX - D_MIN)) * 100;
  fill.style.left = pct(etat.dmin) + "%";
  fill.style.right = 100 - pct(etat.dmax) + "%";
  document.querySelectorAll<HTMLButtonElement>(".chip").forEach((b) => {
    const cle = b.dataset.cle as "niveaux" | "objectifs" | "nages" | "materiel";
    b.setAttribute("aria-pressed", String(etat[cle].includes(b.dataset.val!)));
  });
  document.querySelectorAll<HTMLButtonElement>(".preset").forEach((b) => {
    b.setAttribute("aria-pressed", String(Number(b.dataset.a) === etat.dmin && Number(b.dataset.b) === etat.dmax));
  });
}

function maj() {
  ecrireUrl(etat);
  synchroniserControles();
  rendreListe();
}

// ---------- Détail d'une séance ----------

function rendreDetail(s: Seance) {
  const dlg = document.getElementById("detail") as HTMLDialogElement;
  const legende = Object.entries(s.nages)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `<li><span class="dot ${NAGE_INFO[k]?.cls ?? ""}"></span>${esc(NAGE_INFO[k]?.label ?? k)} ${v} %</li>`)
    .join("");
  dlg.innerHTML = `
    <article class="sheet">
      <header class="sheet-head">
        <span class="sheet-num">${s.numero}</span>
        <div>
          <h2 id="detail-titre">${esc(s.titre)}</h2>
          <p class="sheet-meta">${esc(s.niveau)}</p>
        </div>
        <span class="sheet-dist">${metres(s.distance)}</span>
        <button type="button" class="sheet-close" data-action="fermer" aria-label="Fermer">${ICONE_CROIX}</button>
      </header>

      <div class="sheet-tags">
        <span class="tag tag-nage">${esc(s.nagePrincipale)}</span>
        ${s.objectifs.map((o) => `<span class="tag">${esc(o)}</span>`).join("")}
        ${s.materiel.map((m) => `<span class="tag tag-mat">${esc(m)}</span>`).join("")}
      </div>

      <div class="sheet-rope">
        ${barreNages(s, true)}
        ${legende ? `<ul class="legend">${legende}</ul>` : `<p class="legend-empty">Nage au choix ou non précisée.</p>`}
      </div>

      ${s.materielTexte ? `<p class="sheet-note"><strong>Matériel :</strong> ${esc(s.materielTexte)}</p>` : ""}
      ${s.notes.map((n) => `<p class="sheet-note">${esc(n)}</p>`).join("")}

      <div class="blocs">
        ${s.blocs
          .map(
            (b) => `
          <section class="bloc">
            ${b.titre ? `<h3><span>${esc(b.titre)}</span>${b.volume ? `<span class="bloc-vol">${esc(b.volume)}</span>` : ""}</h3>` : ""}
            ${
              b.lignes.length
                ? `<ul>${b.lignes.map((l) => `<li style="--d:${l.niveau}">${esc(l.texte)}</li>`).join("")}</ul>`
                : ""
            }
          </section>`,
          )
          .join("")}
      </div>

      <footer class="sheet-total">
        <span>Total</span><span>${metres(s.distance)}</span>
      </footer>
      <div class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-action="imprimer">Imprimer</button>
        <button type="button" class="btn" data-action="fermer">Fermer</button>
      </div>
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

  document.getElementById("filtres")!.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const chip = el.closest<HTMLButtonElement>(".chip");
    if (chip) {
      const cle = chip.dataset.cle as "niveaux" | "objectifs" | "nages" | "materiel";
      const v = chip.dataset.val!;
      etat[cle] = etat[cle].includes(v) ? etat[cle].filter((x) => x !== v) : [...etat[cle], v];
      maj();
      return;
    }
    const preset = el.closest<HTMLButtonElement>(".preset");
    if (preset) {
      const a = Number(preset.dataset.a), b = Number(preset.dataset.b);
      const actif = etat.dmin === a && etat.dmax === b;
      etat.dmin = actif ? D_MIN : a;
      etat.dmax = actif ? D_MAX : b;
      maj();
    }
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
        const k = cle as "niveaux" | "objectifs" | "nages" | "materiel";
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
  });

  const dlg = document.getElementById("detail") as HTMLDialogElement;
  dlg.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (el === dlg || el.closest("[data-action=fermer]")) fermerDetail();
    else if (el.closest("[data-action=imprimer]")) window.print();
  });
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    fermerDetail();
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);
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
      `<li class="empty"><p>Les séances n'ont pas pu être chargées. Recharge la page.</p></li>`;
    return;
  }
  construireIndex();
  const dists = seances.map((s) => s.distance);
  document.getElementById("hero-sub")!.textContent =
    `${seances.length} séances, de ${metres(Math.min(...dists))} à ${metres(Math.max(...dists))}. Ouvre une séance pour la lire en entier.`;
  brancher();
  maj();
  route();
}

demarrer();
