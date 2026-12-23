import { Water } from "./water";
import { Bassin, type Geometrie } from "./swimmers";
import { Cadence } from "./cadence";
import { saisonActuelle } from "./saison";
import { ADRESSE } from "../adresse";

export interface Piscine {
  /** Passe la piscine de jour à nuit (ou l'inverse), en fondu de quelques secondes. */
  definirNuit(nuit: boolean): void;
  /** Fige (ou relance) l'animation ; le choix est retenu pour les visites suivantes. */
  definirPause(pause: boolean): void;
  readonly enPause: boolean;
  /** Arrête l'animation tant que la piscine est entièrement cachée (fiche plein écran), sans retenir de choix. */
  masquer(cache: boolean): void;
}

const DUREE_FONDU = 4; // s, passage du jour à la nuit

/**
 * Les qualités de dessin, de la plus fine à la plus légère, que choisit la cadence (cadence.ts) : sur un téléphone
 * qui n'arrive pas à suivre, on dessine moins finement, puis, en tout dernier recours, 30 fois par seconde au lieu de 60.
 *   - dessin : finesse maximale des nageurs et des lignes d'eau (pixels de l'écran par pixel CSS) ;
 *   - eau : finesse de l'eau, calculée bien plus grossièrement (elle est floue de toute façon) ;
 *   - sobre : les nageurs tranquilles ne sont repeints qu'une image sur trois (ils avancent quand même à chaque image) ;
 *   - pas : écart minimal entre deux images, en ms (0 : au rythme de l'écran).
 */
const QUALITES = [
  { dessin: 2, eau: 1.25 * 0.75, sobre: false, pas: 0 },
  { dessin: 1.25, eau: 0.6, sobre: false, pas: 0 },
  { dessin: 1, eau: 0.45, sobre: true, pas: 0 },
  { dessin: 1, eau: 0.45, sobre: true, pas: 30 },
];

/**
 * Sur un téléphone, la page est dessinée à 50 % (voir index.html) : un pixel CSS n'y fait qu'un demi-pixel d'avant.
 * On ne calcule donc pas l'image plus finement qu'avant, et les nageurs restent assez grands pour se voir.
 */
const TELEPHONE = "telephone" in document.documentElement.dataset;
const ECRAN = TELEPHONE ? 0.5 : 1;

const CLE_PAUSE = "eswim-animation";
const pauseRetenue = () => {
  try {
    return localStorage.getItem(CLE_PAUSE) === "off";
  } catch {
    return false;
  }
};

/**
 * Monte la piscine animée en fond de page.
 * Deux canvas fixes : l'eau (WebGL) et, par-dessus, lignes d'eau + nageurs (2D).
 * L'animation tourne toujours, même si l'appareil demande moins d'animations (beaucoup de gens l'ont activé
 * sans le savoir) : un bouton du site permet de la figer, et ce choix est retenu. En pause quand l'onglet est caché.
 */
export function monterPiscine(hote: HTMLElement, nuitDepart = false, bandeClaire?: () => number | null): Piscine {
  const eau = document.createElement("canvas");
  const vie = document.createElement("canvas");
  eau.className = "pool-water";
  vie.className = "pool-life";
  hote.append(eau, vie);

  const water = Water.create(eau);
  if (!water) hote.classList.add("pool-fallback");
  // le décor, la météo et les surprises changent avec la saison (?saison=ete pour voir une autre saison)
  const saison = saisonActuelle();
  hote.dataset.saison = saison;
  water?.teinte(saison);
  const bassin = new Bassin(vie, saison);
  if (import.meta.env.DEV) (window as unknown as { __bassin: Bassin }).__bassin = bassin;

  let fige = pauseRetenue();

  // Le requin d'ESWIM croque un nageur de temps en temps, là où l'eau se voit entre les cartes.
  // ?requin le fait venir tout de suite, puis souvent.
  const adresse = ADRESSE;
  const souvent = adresse.has("requin");
  const eauVisible = (x: number, y: number) => {
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === document.documentElement || el === document.body) continue;
      const s = getComputedStyle(el);
      if (s.backgroundImage !== "none") return false;
      const v = s.backgroundColor.match(/[\d.]+/g);
      if (v && (v.length < 4 || parseFloat(v[3]) > 0.35)) return false; // une carte, un panneau, la barre du haut
    }
    return true;
  };
  // Des champions, des entraîneurs et des surprises passent de temps en temps (evenements.ts).
  // ?evenement=marchand (ou champion, finale, lucas, bowman, club, ecole, aquagym, relais, traineau…) en lance un tout de suite ;
  // ?evenements les fait se succéder sans attendre.
  let premier = adresse.get("evenement");
  const reglerVisites = () => {
    bassin.requinPasse(fige ? null : { souvent, visible: eauVisible });
    bassin.evenementsPassent(fige ? null : { souvent: adresse.has("evenements"), visible: eauVisible, premier });
    premier = null;
  };
  reglerVisites();

  // Un nageur entièrement caché par une carte ne se peint pas : sur un téléphone, c'est souvent près de la moitié.
  const cartes = document.getElementsByClassName("card");
  bassin.cacher(() => {
    const caches: [number, number, number, number][] = [];
    for (const el of cartes) {
      const r = el.getBoundingClientRect();
      // les coins sont arrondis, et la page peut avoir défilé un peu plus que ce qu'on en sait
      if (r.bottom > 0 && r.top < window.innerHeight) caches.push([r.left + 6, r.top + 16, r.right - 6, r.bottom - 16]);
    }
    return caches;
  });

  let geo: Geometrie | null = null;
  let nuit = nuitDepart ? 1 : 0;
  let nuitCible = nuit;
  const ambiance = () => nuit * nuit * (3 - 2 * nuit);

  const geometrie = (): Geometrie => {
    const width = hote.clientWidth;
    const height = hote.clientHeight;
    // dix lignes d'eau de 2,5 m, et de chaque côté une plage d'environ 2,3 m pour les plots et le matériel ;
    // sur ordinateur la page est dessinée à 67,5 % (taille du texte de base, voir style.css) : la piscine aussi
    const echelle = TELEPHONE ? 1.7 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
    const laneH = Math.round(Math.max(68 * echelle, Math.min(150 * echelle, width / 11.8)));
    const wall = Math.round(Math.min(laneH * 0.92, width * 0.13));
    let lanes = Math.ceil(height / laneH) + 1;
    let top = Math.round((height - lanes * laneH) / 2);
    // En haut de la page, entre la barre et le panneau du catalogue, on voit une bande d'eau :
    // on décale les lignes pour que des nageurs passent au milieu de cette bande (et le requin les y trouve).
    const y = bandeClaire?.();
    if (y != null && Number.isFinite(y) && y > 0 && y < height) {
      const base = y - 0.3 * laneH; // ligne où l'on nage vers la gauche : 0,3 ligne sous le haut de la ligne d'eau
      top = Math.round(base - Math.ceil(base / laneH) * laneH);
      lanes = Math.ceil((height - top) / laneH);
    }
    return { width, height, laneH, top, wall, lanes, leger: TELEPHONE };
  };

  let t0 = performance.now();
  let precedent = t0;
  let raf = 0;
  let tFige = 3; // l'heure de l'image figée

  const cadence = new Cadence(QUALITES.length - 1);
  cadence.reprendre(t0, 4000); // pendant que la page se charge, des images lentes ne disent rien de l'appareil
  let travail = 0; // ms de calcul de l'image précédente

  // l'image figée ne se redessine pas quand la page défile : on y peint aussi ce que les cartes cachent
  const dessinerFige = () => {
    water?.draw(tFige, ambiance());
    bassin.draw(tFige, ambiance(), true);
  };

  const dimensionner = () => {
    const g = geometrie();
    const garder = !!geo && geo.width === g.width && geo.lanes === g.lanes && geo.laneH === g.laneH && geo.top === g.top;
    geo = g;
    const q = QUALITES[cadence.niveau];
    const dpr = Math.min(window.devicePixelRatio || 1, q.dessin) * ECRAN;
    water?.resize({ width: g.width, height: g.height, laneH: g.laneH, top: g.top, wall: g.wall }, Math.min(dpr, q.eau * ECRAN));
    bassin.sobre = q.sobre;
    bassin.resize(g, dpr, garder);
    cadence.reprendre(performance.now());
    if (fige) dessinerFige();
  };

  const image = (now: number) => {
    raf = requestAnimationFrame(image);
    const pas = QUALITES[cadence.niveau].pas;
    if (pas && now - precedent < pas - 4) return; // une image sur deux sur un écran à 60 Hz
    if (cadence.noter(now, now - precedent, travail, pas)) {
      hote.dataset.qualite = String(cadence.niveau);
      dimensionner();
    }
    const debut = performance.now();
    // l'heure d'une image peut précéder de peu celle du démarrage : jamais de pas de temps négatif
    const dt = Math.max(0, (now - precedent) / 1000);
    precedent = now;
    const t = (now - t0) / 1000;
    if (nuit !== nuitCible) nuit = nuitCible > nuit ? Math.min(nuitCible, nuit + dt / DUREE_FONDU) : Math.max(nuitCible, nuit - dt / DUREE_FONDU);
    bassin.update(dt);
    water?.draw(t, ambiance());
    bassin.draw(t, ambiance());
    travail = performance.now() - debut;
  };

  let cache = false;
  const demarrer = () => {
    cancelAnimationFrame(raf);
    if (fige || cache || document.hidden) return;
    precedent = performance.now();
    cadence.reprendre(precedent);
    raf = requestAnimationFrame(image);
  };

  let attente: number | undefined;
  new ResizeObserver(() => {
    clearTimeout(attente);
    attente = window.setTimeout(dimensionner, 80);
  }).observe(hote);

  document.addEventListener("visibilitychange", demarrer);

  dimensionner();
  if (fige) {
    // une image immobile mais vivante : on avance la simulation de quelques secondes
    for (let i = 0; i < 120; i++) bassin.update(1 / 30);
    dessinerFige();
  }
  // les numéros des plots sont écrits dans la police du site : on repeint les plages quand elle est là
  document.fonts?.ready.then(() => {
    bassin.repeindrePlages();
    if (fige) dessinerFige();
  });
  t0 = performance.now() - (fige ? tFige * 1000 : 0);
  demarrer();

  const piscine: Piscine = {
    definirNuit(v: boolean) {
      nuitCible = v ? 1 : 0;
      if (!fige && !document.hidden) return; // le fondu se fait dans l'animation
      nuit = nuitCible;
      if (fige) dessinerFige();
    },
    definirPause(pause: boolean) {
      if (pause === fige) return;
      fige = pause;
      try {
        if (pause) localStorage.setItem(CLE_PAUSE, "off");
        else localStorage.removeItem(CLE_PAUSE);
      } catch {
        /* navigation privée : le choix ne vaut que pour cette visite */
      }
      reglerVisites();
      if (fige) {
        // on garde l'image telle qu'elle est, sans saut
        cancelAnimationFrame(raf);
        nuit = nuitCible;
        tFige = (performance.now() - t0) / 1000;
        dessinerFige();
      } else {
        // on repart de l'image figée
        t0 = performance.now() - tFige * 1000;
        demarrer();
      }
    },
    get enPause() {
      return fige;
    },
    masquer(v: boolean) {
      if (v === cache) return;
      cache = v;
      if (v) cancelAnimationFrame(raf);
      else demarrer();
    },
  };
  if (import.meta.env.DEV) (window as unknown as { __piscine: Piscine }).__piscine = piscine;
  return piscine;
}
