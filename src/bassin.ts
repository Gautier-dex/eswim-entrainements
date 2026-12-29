/**
 * Le mode « bassin » : la séance en grand, pour la suivre au bord de l'eau, téléphone à la main.
 * Une ligne par série, en gros caractères ; on touche une ligne quand elle est faite, ou le gros bouton
 * « Fait » en bas, à portée de pouce. La barre du haut dit où on en est (mètres faits sur le total).
 * L'écran reste allumé tant que le mode est ouvert (quand le navigateur le permet), et l'avancement
 * est gardé pour la séance, même si on recharge la page.
 */
import type { Bloc } from "./types";
import { calculerBloc, repetitionsBloc, volumeBloc } from "./calcul";
import { ICONE_CROIX, esc, escTexte, nombre, svg } from "./commun";
import { bi, titreEn, tx } from "./langue";

const ICONE_FAIT = svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 22);
const ICONE_ANNULER = svg(`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`, 20);
const ICONE_SOLEIL = svg(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`, 16);

export interface OptionsBassin {
  dlg: HTMLDialogElement;
  /** clé de l'avancement gardé (séance et version) */
  cle: string;
  titre: string;
  distance: number;
  duree: string;
  blocs: Bloc[];
  quitter: () => void;
}

interface LigneBassin {
  bloc: number;
  texte: string;
  niveau: number;
  /** mètres comptés quand la ligne est faite (0 pour une ligne de récup ou de consigne) */
  m: number;
  /** ses sous-lignes qui la détaillent (« 25 jb crawl », « 50 crawl ») : elles se nagent avec elle, pas après */
  detail: { texte: string; niveau: number }[];
  /** les titres de série au-dessus d'elle (« 5 × 350 : », « Avec palmes : ») : on ne les coche pas, on coche leurs lignes */
  titres: { texte: string; niveau: number }[];
}

const aFaire = (fois: number) => bi(`À faire ${fois} fois`, `Repeat ${fois} times`);

/** « 5 × 350 : » se lit « 5 × 350 » ; sans les mètres du tour, « 5 × : » se lit « À faire 5 fois ». */
function titreSerie(texte: string): string {
  const t = tx(texte).trim().replace(/\s*:$/u, "");
  const q = t.match(/^(\d+)\s*(?:[×x*]|tours?|fois|séries?|rounds?|times|sets?)(?!\s*\d)\s*(.*)$/iu);
  return q ? aFaire(Number(q[1])) + (q[2] ? " " + q[2] : "") : t;
}

/** Les lignes de la séance, avec leurs mètres : la somme d'un bloc retombe sur son volume écrit. */
function lignesDe(blocs: Bloc[]): LigneBassin[] {
  const res: LigneBassin[] = [];
  blocs.forEach((b, ib) => {
    const c = calculerBloc({ ...b, repetitions: 1 });
    const rep = repetitionsBloc(b);
    const brut = b.lignes.map((l, i) => {
      const info = c.lignes[i];
      if (info.incluse || !info.lecture) return 0;
      if (l.metres !== undefined && l.metres !== null) return l.metres * info.fois;
      return info.lecture.type === "distance" ? info.m * info.fois : 0;
    });
    const somme = brut.reduce((a, x) => a + x, 0) * rep;
    const ecrit = volumeBloc(b.volume);
    // le volume écrit dans le Word fait foi : on y ramène les lignes, à la proportion ;
    // si le calcul ne lit aucune ligne du bloc, son volume est partagé entre elles
    const echelle = somme > 0 ? (ecrit > 0 ? ecrit / somme : 1) * rep : 0;
    const parLigne = somme === 0 && ecrit > 0 && b.lignes.length ? ecrit / b.lignes.length : 0;
    let titres: LigneBassin["titres"] = [];
    b.lignes.forEach((l, i) => {
      const suite = b.lignes[i + 1];
      const m = brut[i] * echelle || parLigne;
      if (c.lignes[i].incluse && res.at(-1)?.bloc === ib) res.at(-1)!.detail.push({ texte: tx(l.texte), niveau: l.niveau - res.at(-1)!.niveau });
      else if (!m && suite && suite.niveau > l.niveau && !c.lignes[i + 1].incluse) titres.push({ texte: titreSerie(l.texte), niveau: l.niveau });
      else {
        res.push({ bloc: ib, texte: tx(l.texte), niveau: l.niveau, m, detail: [], titres });
        titres = [];
      }
    });
  });
  return res;
}

let verrou: { release(): Promise<void> } | null = null;
let ouvert: AbortController | null = null;

async function garderEcranAllume() {
  try {
    const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (wl && !document.hidden) verrou = await wl.request("screen");
  } catch {
    verrou = null;
  }
}

export const bassinOuvert = () => ouvert !== null;

export function fermerBassin() {
  ouvert?.abort();
  ouvert = null;
  verrou?.release().catch(() => {});
  verrou = null;
}

export function ouvrirBassin(o: OptionsBassin) {
  fermerBassin();
  const controleur = new AbortController();
  ouvert = controleur;
  const ecoute = { signal: controleur.signal };
  const { dlg } = o;
  const lignes = lignesDe(o.blocs);
  const total = lignes.reduce((a, l) => a + l.m, 0) || o.distance;

  let faites = new Set<number>();
  try {
    const g = JSON.parse(sessionStorage.getItem(o.cle) ?? "[]");
    if (Array.isArray(g)) faites = new Set(g.filter((x) => Number.isInteger(x) && x < lignes.length));
  } catch {
    /* rien de gardé */
  }
  const historique: number[] = [];
  const garder = () => {
    try {
      sessionStorage.setItem(o.cle, JSON.stringify([...faites]));
    } catch {
      /* navigation privée */
    }
  };

  const blocsHtml = o.blocs
    .map((b, ib) => {
      const rep = repetitionsBloc(b);
      const items = lignes
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => l.bloc === ib)
        .map(
          ({ l, i }) => `
          <li>
            ${l.titres.map((t) => `<p class="bs-serie" style="--d:${t.niveau}">${escTexte(t.texte)}</p>`).join("")}
            <button type="button" class="bs-ligne" data-i="${i}" style="--d:${l.niveau}" aria-pressed="false">
              <span class="bs-case" aria-hidden="true">${ICONE_FAIT}</span>
              <span class="bs-texte">${escTexte(l.texte)}${l.detail.map((d) => `<span class="bs-detail" style="--d:${d.niveau}">${escTexte(d.texte)}</span>`).join("")}</span>
            </button>
          </li>`,
        )
        .join("");
      return `
        <section class="bs-bloc" aria-labelledby="bs-b${ib}">
          <h3 id="bs-b${ib}">
            <span>${esc(titreEn(b.titre) || bi("Série", "Set"))}</span>
            ${rep > 1 ? `<span class="bs-rep">${/[×x]\s*\d/.test(b.volume) ? esc(tx(b.volume)) : aFaire(rep).toLowerCase()}</span>` : /\d/.test(b.volume) ? `<span class="bs-vol">${esc(tx(b.volume))}</span>` : ""}
          </h3>
          ${b.volume && !/\d/.test(b.volume) ? `<p class="bs-note">${esc(tx(b.volume))}</p>` : ""}
          <ul>${items}</ul>
        </section>`;
    })
    .join("");

  dlg.classList.add("bassin-dialog");
  dlg.innerHTML = `
    <article class="bassin" aria-labelledby="bs-titre">
      <header class="bs-tete">
        <div class="bs-tete-l">
          <h2 id="bs-titre">${escTexte(o.titre)}</h2>
          <p class="bs-meta">${nombre(o.distance)} m · ≈ ${esc(o.duree)}<span class="bs-ecran" hidden>${ICONE_SOLEIL}${bi("Écran gardé allumé", "Screen kept on")}</span></p>
        </div>
        <button type="button" class="bs-fermer" data-bs="fermer" aria-label="${bi("Quitter le mode bassin", "Leave pool mode")}">${ICONE_CROIX}</button>
      </header>
      <div class="bs-avance" role="progressbar" aria-label="${bi("Avancement de la séance", "Workout progress")}" aria-valuemin="0" aria-valuemax="${Math.round(total)}">
        <span class="bs-avance-barre"><span class="bs-avance-eau"></span></span>
        <span class="bs-avance-txt"></span>
      </div>
      <div class="bs-corps">${blocsHtml}
        <p class="bs-fin" hidden>${bi("Séance terminée. Bravo !", "Workout done. Well swum!")}</p>
      </div>
      <footer class="bs-pied">
        <button type="button" class="btn btn-ghost bs-annuler" data-bs="annuler" disabled>${ICONE_ANNULER}<span>${bi("Annuler", "Undo")}</span></button>
        <button type="button" class="btn bs-suivant" data-bs="suivant">${ICONE_FAIT}<span>${bi("Ligne faite", "Line done")}</span></button>
      </footer>
    </article>`;
  if (!dlg.open) dlg.showModal();

  const corps = dlg.querySelector<HTMLElement>(".bs-corps")!;
  const boutons = [...dlg.querySelectorAll<HTMLButtonElement>(".bs-ligne")];
  const prochaine = () => boutons.findIndex((_, i) => !faites.has(i));

  const majVue = (defiler: boolean) => {
    const fait = lignes.reduce((a, l, i) => a + (faites.has(i) ? l.m : 0), 0);
    const p = total ? Math.min(1, fait / total) : 0;
    dlg.querySelector<HTMLElement>(".bs-avance-eau")!.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`;
    dlg.querySelector<HTMLElement>(".bs-avance-txt")!.innerHTML = `<b>${nombre(Math.round(fait / 25) * 25)}</b> / ${nombre(Math.round(total))} m`;
    const barre = dlg.querySelector<HTMLElement>(".bs-avance")!;
    barre.setAttribute("aria-valuenow", String(Math.round(fait)));
    barre.setAttribute("aria-valuetext", `${nombre(Math.round(fait))} ${bi("mètres sur", "meters out of")} ${nombre(Math.round(total))}`);
    const n = prochaine();
    boutons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(faites.has(i)));
      b.toggleAttribute("data-courante", i === n);
    });
    dlg.querySelector<HTMLButtonElement>("[data-bs=annuler]")!.disabled = historique.length === 0;
    const suivant = dlg.querySelector<HTMLButtonElement>("[data-bs=suivant]")!;
    suivant.disabled = n < 0;
    dlg.querySelector<HTMLElement>(".bs-fin")!.hidden = n >= 0;
    // la ligne en cours remonte vers le haut de l'écran (au premier quart), sauf tout au début de la séance
    if (defiler && n > 0) {
      const b = boutons[n];
      // sur téléphone, le mode bassin est agrandi (zoom) : les mesures à l'écran sont ramenées à l'échelle du défilement
      const zone = corps.getBoundingClientRect();
      const echelle = zone.height / corps.offsetHeight || 1;
      const haut = (b.getBoundingClientRect().top - zone.top) / echelle + corps.scrollTop - corps.clientHeight * 0.25;
      corps.scrollTo({ top: Math.max(0, haut), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  const basculer = (i: number) => {
    const etaitCourante = i === prochaine();
    if (faites.has(i)) faites.delete(i);
    else faites.add(i);
    historique.push(i);
    garder();
    // on ne fait défiler que si l'on vient de cocher la ligne en cours : sinon la vue ne bouge pas sous le doigt
    majVue(etaitCourante && faites.has(i));
  };

  dlg.addEventListener(
    "click",
    (e) => {
      const el = e.target as HTMLElement;
      const ligne = el.closest<HTMLButtonElement>(".bs-ligne");
      if (ligne) return basculer(Number(ligne.dataset.i));
      const action = el.closest<HTMLElement>("[data-bs]")?.dataset.bs;
      if (action === "fermer") o.quitter();
      else if (action === "suivant") {
        const n = prochaine();
        if (n >= 0) {
          faites.add(n);
          historique.push(n);
          garder();
          majVue(true);
        }
      } else if (action === "annuler") {
        const i = historique.pop();
        if (i === undefined) return;
        if (faites.has(i)) faites.delete(i);
        else faites.add(i);
        garder();
        majVue(false);
      }
    },
    ecoute,
  );

  // l'écran reste allumé ; le navigateur rend le verrou quand l'onglet est caché : on le reprend au retour
  garderEcranAllume().then(() => {
    if (verrou) dlg.querySelector<HTMLElement>(".bs-ecran")!.hidden = false;
  });
  document.addEventListener("visibilitychange", () => !document.hidden && ouvert === controleur && garderEcranAllume(), ecoute);

  majVue(true);
  dlg.querySelector<HTMLButtonElement>("[data-bs=suivant]")!.focus({ preventScroll: true });
}
