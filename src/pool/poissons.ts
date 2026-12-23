// Les deux poissons qui vivent au fond de la piscine, vus du dessus et un peu de biais (on devine un flanc, un œil).
//
// Deux, jamais plus, sur ordinateur comme sur téléphone : un poisson-clown et un chirurgien bleu. Chacun part de son côté
// du bassin, longe le mur, là où l'eau se voit à côté du catalogue, et change parfois de côté.
// Quand un nageur passe au-dessus, ils s'écartent ; devant le requin, ils s'enfuient.
//
// Chacun est peint une fois dans une planche d'images (battement de queue × virage), déjà teintée par l'eau ;
// ensuite, un poisson n'est plus que deux drawImage : son ombre au fond, et lui.
//
// Repère d'un poisson : le long du corps, du museau (s = 0) au bout de la queue (s = 1), en longueurs de poisson (L) ;
// le dos est du côté négatif, le ventre du côté positif.

import type { Corps, P2, RGB, Scene } from "./scene";
import { TAU, angle, calque, clamp, clamp01, css, lerp, lisse, pick, rand } from "./scene";

const PHASES = 8; // images d'un battement de queue
const VIRAGES = 5; // du virage à gauche au virage à droite
const PIVOT = 0.42; // s, le point du corps qui suit la position du poisson
const BASE = 0.76; // s, là où commence la nageoire de la queue
const FLANC_MIN = 0.55; // largeur du poisson quand il se présente tout droit, de dos
const PROFONDEUR = 0.12; // part de la couleur de l'eau : peu, pour que leurs couleurs restent vives
const OMBRE = "#063049";

type Profil = [number, number][];
type Contexte = CanvasRenderingContext2D;

const surProfil = (p: Profil, s: number) => {
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    if (s <= b[0]) return lerp(a[1], b[1], clamp01((s - a[0]) / (b[0] - a[0])));
  }
  return p[p.length - 1][1];
};

/** Trace une courbe fermée et lisse qui passe près des points (par leurs milieux). */
function boucle(c: Contexte | Path2D, pts: P2[]) {
  const n = pts.length;
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

function polygone(c: Contexte, pts: P2[], couleur: string) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = couleur;
  c.fill();
}

function rond(c: Contexte, x: number, y: number, r: number, couleur: string) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = couleur;
  c.fill();
}

/**
 * L'ombre d'un dessin : sa silhouette, réduite et moyennée avec ses voisines. Agrandie à l'écran, elle devient floue
 * toute seule, sans aucun calcul de flou.
 */
function silhouetteFloue(c: Contexte, source: HTMLCanvasElement) {
  const { width: w, height: h } = c.canvas;
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = 0.2;
  for (const [x, y] of VOISINES) c.drawImage(source, x, y, w, h);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-in";
  c.fillStyle = OMBRE;
  c.fillRect(0, 0, w, h);
}
const VOISINES = [[0, 0], [0.9, 0.4], [-0.4, 0.9], [-0.9, -0.4], [0.4, -0.9]];

// ---------- Planches d'images ----------

/**
 * Une grille d'images pré-dessinées, sous trois formes : aux vraies couleurs, teintées par l'eau (ce qu'on voit),
 * et en silhouette floue, pour l'ombre au fond. Elle se peint quelques cases à la fois, pour ne jamais retenir une image.
 */
class Planche {
  private brut!: HTMLCanvasElement;
  private bx!: Contexte;
  private vue!: HTMLCanvasElement;
  private vx!: Contexte;
  private ombre!: HTMLCanvasElement;
  private sx!: Contexte;
  private px: number; // taille d'une case, en pixels du canvas
  private py: number;
  private ox: number; // idem pour l'ombre
  private oy: number;
  private faites = 0; // cases déjà peintes
  private teinte: RGB = [-999, 0, 0];

  constructor(
    readonly w: number,
    readonly h: number,
    private colonnes: number,
    private rangs: number,
    private dpr: number,
    private peindre: (c: Contexte, colonne: number, rang: number) => void,
  ) {
    this.px = Math.ceil(w * dpr);
    this.py = Math.ceil(h * dpr);
    // l'ombre : environ un point pour 3 px d'écran
    const f = Math.min(1, 0.34 / dpr);
    this.ox = Math.max(4, Math.round(this.px * f));
    this.oy = Math.max(4, Math.round(this.py * f));
  }

  private ouvrir() {
    const { colonnes: n, rangs: m } = this;
    [this.brut, this.bx] = calque(this.px * n, this.py * m, 1);
    [this.vue, this.vx] = calque(this.px * n, this.py * m, 1);
    [this.ombre, this.sx] = calque(this.ox * n, this.oy * m, 1);
    this.bx.lineJoin = this.bx.lineCap = "round";
    this.sx.imageSmoothingQuality = "high";
  }

  /** Peint encore au plus n cases ; rend celles qui n'ont pas servi (la planche est alors finie). */
  avancer(n: number): number {
    if (!this.bx) this.ouvrir();
    const { bx, px, py, dpr, colonnes } = this, total = colonnes * this.rangs;
    for (; n > 0 && this.faites < total; n--) {
      const k = this.faites % colonnes, r = Math.floor(this.faites / colonnes);
      bx.save();
      bx.beginPath();
      bx.rect(k * px, r * py, px, py);
      bx.clip();
      bx.setTransform(dpr, 0, 0, dpr, (k + 0.5) * px, (r + 0.5) * py);
      this.peindre(bx, k, r);
      bx.restore();
      if (++this.faites === total) silhouetteFloue(this.sx, this.brut);
    }
    return n;
  }

  get finie() {
    return this.faites === this.colonnes * this.rangs;
  }

  /** Pas encore teintée : on ne peut rien dessiner avec. */
  get neuve() {
    return this.teinte[0] < 0;
  }

  /** Accorde les couleurs à celle de l'eau, si elle a assez changé (le soir et le matin). Dit si la planche a été refaite. */
  accorder(eau: RGB): boolean {
    const t = this.teinte;
    if (Math.abs(t[0] - eau[0]) + Math.abs(t[1] - eau[1]) + Math.abs(t[2] - eau[2]) < 6) return false;
    t[0] = eau[0];
    t[1] = eau[1];
    t[2] = eau[2];
    const c = this.vx;
    c.globalCompositeOperation = "copy";
    c.drawImage(this.brut, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = css(eau, PROFONDEUR);
    c.fillRect(0, 0, this.vue.width, this.vue.height);
    return true;
  }

  dessiner(ctx: Contexte, k: number, r: number) {
    ctx.drawImage(this.vue, k * this.px, r * this.py, this.px, this.py, -this.w / 2, -this.h / 2, this.w, this.h);
  }

  dessinerOmbre(ctx: Contexte, k: number, r: number) {
    ctx.drawImage(this.ombre, k * this.ox, r * this.oy, this.ox, this.oy, -this.w / 2, -this.h / 2, this.w, this.h);
  }
}

// ---------- Les espèces ----------

type Sorte = "clown" | "chirurgien";

/** Un poisson en train d'être peint : son corps plié par la nage, et de quoi y poser des nageoires et des taches. */
interface Modele {
  c: Contexte;
  L: number;
  phi: number; // phase du battement
  corps: Path2D;
  haut(s: number): number; // demi-largeur côté dos, en L
  bas(s: number): number; // côté ventre
  en(s: number, lat: number): P2; // lat en L
}

interface Espece {
  L: number; // longueur, en S
  vitesse: number; // allure de promenade, en S/s
  haut: Profil;
  bas: Profil;
  contour: string;
  peindre(m: Modele): void;
}

const NOIR = "#10182b";
const BLANC = "#ffffff";

/** Une nageoire : une forme lisse, par des points (s, lat). */
function nageoire(m: Modele, pts: P2[], couleur: string, bord?: string) {
  m.c.beginPath();
  boucle(m.c, pts.map(([s, l]) => m.en(s, l)));
  if (bord) {
    m.c.strokeStyle = bord;
    m.c.lineWidth = 0.065 * m.L;
    m.c.stroke();
  }
  m.c.fillStyle = couleur;
  m.c.fill();
}

/** Une bande qui fait le tour du corps, de s0 à s1, un peu arquée. À peindre dans le corps (clip). */
function bande(m: Modele, s0: number, s1: number, couleur: string) {
  const pts: P2[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 3 - 1;
    pts.push(m.en(s0 + 0.03 * (1 - u * u), u * 0.32));
  }
  for (let i = 6; i >= 0; i--) {
    const u = i / 3 - 1;
    pts.push(m.en(s1 + 0.03 * (1 - u * u), u * 0.32));
  }
  polygone(m.c, pts, couleur);
}

function remplirCorps(m: Modele, couleur: string) {
  m.c.fillStyle = couleur;
  m.c.fill(m.corps);
}

/** Dans le corps : le dos plus foncé, le ventre plus clair, un reflet le long du dos. */
function modeler(m: Modele, dos: number, ventre: number, reflet: number) {
  const { c } = m;
  const cote = (a: number, b: number, couleur: string) => {
    const pts: P2[] = [];
    for (let i = 0; i <= 8; i++) pts.push(m.en((i / 8) * BASE, a * (a < 0 ? m.haut((i / 8) * BASE) : m.bas((i / 8) * BASE))));
    for (let i = 8; i >= 0; i--) pts.push(m.en((i / 8) * BASE, b * 0.4));
    polygone(c, pts, couleur);
  };
  cote(-0.62, -1, `rgba(8, 22, 60, ${dos})`);
  cote(0.45, 1, `rgba(255, 255, 255, ${ventre})`);
  c.beginPath();
  for (let i = 0; i <= 6; i++) {
    const s = 0.12 + (i / 6) * 0.44;
    const p = m.en(s, -0.38 * m.haut(s));
    if (i) c.lineTo(p[0], p[1]);
    else c.moveTo(p[0], p[1]);
  }
  c.strokeStyle = `rgba(255, 255, 255, ${reflet})`;
  c.lineWidth = 0.045 * m.L;
  c.stroke();
}

/** Un œil rond de poisson : une grande pupille noire, un mince anneau de couleur. */
function oeil(m: Modele, s: number, lat: number, r: number, iris: string) {
  const [x, y] = m.en(s, lat);
  rond(m.c, x, y, r * m.L, iris);
  rond(m.c, x, y, 0.68 * r * m.L, NOIR);
}

/** Les deux nageoires de côté, qui battent doucement : l'une dépasse du dos, l'autre s'étale sur le flanc. */
function pectorale(m: Modele, dessus: boolean, s: number, taille: number, couleur: string, bord?: string) {
  const b = Math.sin(m.phi + (dessus ? 0 : 1.3)) * 0.04;
  if (dessus) {
    const l = 0.45 * m.bas(s);
    nageoire(m, [
      [s, l - 0.03], [s + 0.05, l + taille * 0.5], [s + 0.13 + b, l + taille], [s + 0.2 + b, l + taille * 0.72],
      [s + 0.12, l + 0.01],
    ], couleur, bord);
  } else {
    const l = -0.72 * m.haut(s);
    nageoire(m, [[s, l], [s + 0.05, l - taille * 0.6], [s + 0.14 + b, l - taille], [s + 0.18 + b, l - taille * 0.7], [s + 0.12, l]], couleur, bord);
  }
}

const ESPECES: Record<Sorte, Espece> = {
  // le poisson-clown : orange, trois bandes blanches bordées de noir, nageoires rondes au bord noir
  clown: {
    L: 0.4,
    vitesse: 0.5,
    haut: [[0, 0.02], [0.04, 0.085], [0.12, 0.145], [0.25, 0.19], [0.4, 0.195], [0.55, 0.155], [0.68, 0.1], [BASE, 0.075]],
    bas: [[0, 0.02], [0.04, 0.075], [0.12, 0.135], [0.25, 0.175], [0.4, 0.18], [0.55, 0.145], [0.68, 0.095], [BASE, 0.075]],
    contour: "#b83200",
    peindre(m) {
      const O = "#ff6200", { c } = m;
      nageoire(m, [[0.73, -0.06], [0.82, -0.13], [0.95, -0.12], [1, 0], [0.95, 0.12], [0.82, 0.13], [0.73, 0.06]], O, NOIR);
      nageoire(m, [[0.24, -0.16], [0.32, -0.25], [0.42, -0.235], [0.47, -0.21], [0.56, -0.24], [0.66, -0.17], [0.66, -0.08], [0.4, -0.12]], O, NOIR);
      nageoire(m, [[0.5, 0.12], [0.57, 0.225], [0.67, 0.17], [0.68, 0.07]], O, NOIR);
      pectorale(m, false, 0.27, 0.12, O, NOIR);
      remplirCorps(m, O);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.1, 0.1, 0.2);
      for (const [a, b] of [[0.18, 0.26], [0.42, 0.53], [0.68, 0.74]]) {
        bande(m, a - 0.032, b + 0.032, NOIR);
        bande(m, a, b, BLANC);
      }
      c.restore();
      pectorale(m, true, 0.3, 0.15, "#ff8a1f", NOIR);
      oeil(m, 0.105, 0.01, 0.04, "#ffb26b");
    },
  },
  // le chirurgien bleu : bleu roi, une palette noire sur le flanc, la queue et la nageoire de côté jaunes
  chirurgien: {
    L: 0.43,
    vitesse: 0.62,
    haut: [[0, 0.02], [0.05, 0.085], [0.13, 0.16], [0.26, 0.21], [0.4, 0.215], [0.55, 0.165], [0.68, 0.075], [BASE, 0.045]],
    bas: [[0, 0.02], [0.05, 0.07], [0.13, 0.145], [0.26, 0.2], [0.4, 0.205], [0.55, 0.155], [0.68, 0.07], [BASE, 0.045]],
    contour: "#06123f",
    peindre(m) {
      const B = "#1444ff", J = "#ffe000", { c } = m;
      nageoire(m, [[0.7, -0.03], [0.84, -0.12], [1.01, -0.2], [0.93, 0], [1.01, 0.2], [0.84, 0.12], [0.7, 0.03]], J, NOIR);
      nageoire(m, [[0.18, -0.17], [0.3, -0.265], [0.52, -0.24], [0.68, -0.13], [0.66, -0.05], [0.35, -0.12]], B, NOIR);
      nageoire(m, [[0.36, 0.17], [0.46, 0.25], [0.6, 0.2], [0.69, 0.11], [0.66, 0.04]], B, NOIR);
      remplirCorps(m, B);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.1, 0.16, 0);
      // la palette : une boucle noire autour d'une tache bleue
      c.beginPath();
      boucle(c, [
        m.en(0.16, -0.05), m.en(0.26, -0.15), m.en(0.45, -0.17), m.en(0.62, -0.1), m.en(0.8, -0.04),
        m.en(0.8, 0.04), m.en(0.6, 0.07), m.en(0.42, 0.08), m.en(0.28, 0.02),
      ]);
      c.fillStyle = NOIR;
      c.fill();
      c.beginPath();
      boucle(c, [m.en(0.32, -0.04), m.en(0.42, -0.09), m.en(0.54, -0.045), m.en(0.5, 0.02), m.en(0.38, 0.02)]);
      c.fillStyle = "#2f6bff";
      c.fill();
      c.restore();
      pectorale(m, true, 0.27, 0.13, J);
      oeil(m, 0.115, -0.015, 0.04, "#8fb0e8");
    },
  },
};

/**
 * Peint une image de la planche d'une espèce. Le corps se plie comme celui du requin : l'onde grandit vers la queue,
 * et la courbure du virage s'y ajoute.
 */
function peindrePoisson(c: Contexte, e: Espece, L: number, phase: number, virage: number) {
  const N = 20, i0 = Math.round(PIVOT * N);
  const pts: P2[] = [], angs: number[] = [];
  const cap = (s: number) => {
    const k = Math.max(0, (s - 0.2) / 0.8);
    return virage * 1.15 * (PIVOT - s) + 0.62 * Math.pow(k, 1.3) * Math.sin(phase - TAU * 0.75 * k);
  };
  for (let i = 0; i <= N; i++) angs.push(cap(i / N));
  pts[i0] = [0, 0];
  const pas = L / N;
  for (let i = i0 - 1; i >= 0; i--) pts[i] = [pts[i + 1][0] + Math.cos(angs[i]) * pas, pts[i + 1][1] + Math.sin(angs[i]) * pas];
  for (let i = i0 + 1; i <= N; i++) pts[i] = [pts[i - 1][0] - Math.cos(angs[i]) * pas, pts[i - 1][1] - Math.sin(angs[i]) * pas];
  const en = (s: number, lat: number): P2 => {
    const f = s * N, i = clamp(Math.floor(f), 0, N - 1), k = f - i; // au-delà de la queue, on prolonge
    const a = lerp(angs[i], angs[i + 1], clamp01(k));
    return [lerp(pts[i][0], pts[i + 1][0], k) - Math.sin(a) * lat * L, lerp(pts[i][1], pts[i + 1][1], k) + Math.cos(a) * lat * L];
  };
  const haut = (s: number) => surProfil(e.haut, s), bas = (s: number) => surProfil(e.bas, s);
  const contour: P2[] = [en(-0.005, 0)];
  for (let s = 0.03; s <= BASE + 0.001; s += 0.0608) contour.push(en(s, bas(s)));
  for (let s = BASE; s >= 0.029; s -= 0.0608) contour.push(en(s, -haut(s)));
  const corps = new Path2D();
  boucle(corps, contour);
  // un liseré foncé, fin, pour que le poisson se détache du turquoise
  c.strokeStyle = e.contour;
  c.lineWidth = 0.05 * L;
  c.stroke(corps);
  e.peindre({ c, L, phi: phase, corps, haut, bas, en });
}

// ---------- Les poissons ----------

interface Poisson {
  sorte: Sorte;
  planche: Planche | null; // pas encore peinte au tout début
  apparu: number; // 0 à 1 : il apparaît en fondu quand sa planche est prête
  x: number;
  y: number;
  cap: number;
  v: number; // px/s
  virage: number; // -1 à 1, le corps plié
  flanc: number; // -1 à 1 : le côté montré, le dos toujours vers le haut de l'écran
  versFlanc: 1 | -1;
  phase: number;
  gx: number; // son guide, un point qu'il suit
  gy: number;
  bx: number; // où va le guide
  by: number;
  cote: -1 | 1;
  repos: number; // s à flâner sur place
  traverse: number; // s avant de changer de côté
  presse: number; // allure du guide (une traversée se fait d'un bon train)
  tourne: number; // presque arrêté, il regarde autour de lui
  elan: number; // 1 au coup de queue, puis retombe
  reposElan: number; // s avant le prochain coup de queue
  peur: number; // un nageur vient de passer
  panique: number; // s à fuir le requin
  retard: number; // s avant de réagir
  ecart: number; // la fuite n'est jamais droite
  reposEcart: number;
  bulle: number; // s avant la prochaine bulle
}

interface Bulle {
  x: number;
  y: number;
  r: number;
  vie: number;
  max: number;
}

const PORTEE_NAGEUR = 0.8; // S
const PORTEE_REQUIN = 5; // S
const BANDE = 2.5; // S : la bande d'eau visible le long des murs
const CASES_PAR_IMAGE = 4; // rythme auquel on peint les planches

export class Poissons {
  private s: Scene | null = null;
  private x0 = 0; // le bassin
  private x1 = 0;
  private duo: Poisson[] = [];
  private chantier: { p: Poisson; planche: Planche }[] = []; // les planches en train d'être peintes
  private anime = false; // update() a été appelé depuis le dernier dessin
  private bulles: Bulle[] = [];
  private imgBulle!: HTMLCanvasElement;
  private imgReflet!: HTMLCanvasElement;
  private nuit = 0;

  preparer(scene: Scene, nouveau: boolean) {
    const { g, S, dpr } = scene;
    this.s = scene;
    this.x0 = g.wall;
    this.x1 = g.width - g.wall;
    this.preparerPetits(S, dpr);
    if (nouveau || !this.duo.length) {
      this.bulles = [];
      const cote = pick([-1, 1] as const);
      this.duo = [this.naitre("clown", cote), this.naitre("chirurgien", cote === 1 ? -1 : 1)];
    }
    // les anciennes planches servent jusqu'à ce que les nouvelles soient prêtes
    this.chantier = this.duo.map((p) => {
      const e = ESPECES[p.sorte], L = e.L * S;
      const planche = new Planche(L * 1.36, L * 0.96, PHASES, VIRAGES, dpr, (c, k, r) => {
        c.translate(L * 0.06, 0);
        peindrePoisson(c, e, L, (k / PHASES) * TAU, (r / (VIRAGES - 1)) * 2 - 1);
      });
      return { p, planche };
    });
  }

  /** Peint les planches, n cases au plus, et met en service celles qui sont finies. */
  private avancerChantier(n: number) {
    while (n > 0 && this.chantier.length) {
      const { p, planche } = this.chantier[0];
      n = planche.avancer(n);
      if (!planche.finie) return;
      p.planche = planche;
      this.chantier.shift();
    }
  }

  /** La bulle d'air et l'éclat des écailles sous les projecteurs. */
  private preparerPetits(S: number, dpr: number) {
    const r = 0.05 * S;
    const [b, bx] = calque(2.4 * r, 2.4 * r, dpr);
    bx.translate(1.2 * r, 1.2 * r);
    rond(bx, 0, 0, r, "rgba(236, 252, 255, 0.35)");
    bx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    bx.lineWidth = 0.22 * r;
    bx.beginPath();
    bx.arc(0, 0, 0.88 * r, 0, TAU);
    bx.stroke();
    rond(bx, -0.35 * r, -0.35 * r, 0.24 * r, BLANC);
    this.imgBulle = b;
    const w = 0.2 * S, h = 0.07 * S;
    const [e, ex] = calque(w, h, dpr);
    ex.scale(w / 2, h / 2);
    ex.translate(1, 1);
    const d = ex.createRadialGradient(0, 0, 0, 0, 0, 1);
    d.addColorStop(0, "rgba(232, 255, 255, 1)");
    d.addColorStop(0.4, "rgba(190, 245, 255, 0.55)");
    d.addColorStop(1, "rgba(160, 235, 255, 0)");
    ex.fillStyle = d;
    ex.fillRect(-1, -1, 2, 2);
    this.imgReflet = e;
  }

  private naitre(sorte: Sorte, cote: -1 | 1): Poisson {
    const { g, S } = this.s!;
    const x = this.xBande(cote), y = rand(0.8 * S, g.height - 0.8 * S);
    const cap = pick([-1, 1]) * (Math.PI / 2) + rand(-0.5, 0.5), versFlanc = Math.cos(cap) >= 0 ? 1 : -1;
    return {
      sorte, planche: null, apparu: 0, x, y, cap, v: 0.2 * S, virage: 0, flanc: versFlanc, versFlanc, phase: rand(0, TAU),
      gx: x, gy: y, bx: x, by: y, cote, repos: rand(0, 2), traverse: rand(12, 70), presse: 1, tourne: rand(-0.12, 0.12),
      elan: 0, reposElan: rand(0, 1.2), peur: 0, panique: 0, retard: -1, ecart: 0, reposEcart: 0, bulle: rand(4, 30),
    };
  }

  private dansBassin(x: number) {
    const m = 0.2 * this.s!.S;
    return clamp(x, this.x0 + m, this.x1 - m);
  }

  /** Un x au hasard dans la bande visible d'un côté ; la nuit, plus près des projecteurs des murs. */
  private xBande(cote: -1 | 1) {
    const { S } = this.s!;
    const large = Math.min(BANDE, (this.x1 - this.x0) / S - 0.5) * lerp(1, 0.75, this.nuit);
    const d = rand(0.45, large) * S;
    return cote < 0 ? this.x0 + d : this.x1 - d;
  }

  // ---------- Nage ----------

  update(dt: number, corps: readonly Corps[]) {
    if (!this.s) return;
    this.anime = true;
    this.avancerChantier(CASES_PAR_IMAGE);
    if (dt <= 0) return;
    for (const p of this.duo) {
      if (p.planche && p.apparu < 1) p.apparu = Math.min(1, p.apparu + dt / 0.8);
      this.mener(p, dt, corps);
      this.nager(p, dt, corps);
    }
    this.majBulles(dt);
  }

  /** Avance le guide du poisson : le long d'un mur, avec des pauses, et de temps en temps vers l'autre côté. */
  private mener(p: Poisson, dt: number, corps: readonly Corps[]) {
    const { S } = this.s!;
    p.traverse -= dt;
    if (p.panique > 0) {
      // plus de guide pendant la fuite : il repart de là où le poisson s'arrête
      p.gx = p.bx = p.x;
      p.gy = p.by = p.y;
      p.repos = 0.8;
      p.presse = 1.6; // puis on regagne le bord le plus proche, d'un bon train
      p.cote = p.x < (this.x0 + this.x1) / 2 ? -1 : 1;
      return;
    }
    if (p.repos > 0) {
      p.repos -= dt;
      if (p.repos <= 0) this.viser(p, corps);
      return;
    }
    const dx = p.bx - p.gx, dy = p.by - p.gy, d = Math.hypot(dx, dy);
    if (d < 0.12 * S) {
      p.presse = 1;
      p.repos = Math.random() < 0.45 ? rand(1.5, 5) : 0.01;
      return;
    }
    // il l'attend s'il traîne
    const loin = Math.hypot(p.x - p.gx, p.y - p.gy) / S;
    const v = ESPECES[p.sorte].vitesse * S * p.presse * (1 - 0.3 * this.nuit) * (1 - lisse(0.5, 1.4, loin));
    p.gx += (dx / d) * v * dt;
    p.gy += (dy / d) * v * dt;
  }

  /** Choisit la prochaine étape du guide. */
  private viser(p: Poisson, corps: readonly Corps[]) {
    const { g, S } = this.s!, h = g.height;
    if (p.traverse <= 0) {
      p.traverse = rand(35, 90);
      p.cote = p.cote === 1 ? -1 : 1;
      p.presse = 1.8;
      p.bx = this.xBande(p.cote);
      // une fois sur deux par la bande d'eau qu'on voit en haut, entre la barre et le catalogue
      const haut = g.top + 0.35 * g.laneH;
      p.by = Math.random() < 0.5 ? (haut > 0.4 * S ? haut : haut + g.laneH) : clamp(p.gy + rand(-2, 2) * S, 0.6 * S, h - 0.6 * S);
      if (p.by < 0.3 * h && p.gy > 0.5 * h) p.by = p.gy; // pas de grande diagonale
      return;
    }
    let mieux = -1e9;
    for (let i = 0; i < 5; i++) {
      const x = this.xBande(p.cote);
      const y = clamp(p.gy + pick([-1, 1]) * rand(1.4, 4.5) * S, 0.4 * S, h - 0.4 * S);
      // loin de l'autre poisson, et surtout du requin
      let note = Math.min(3, Math.abs(y - p.gy) / S) + rand(0, 2);
      for (const o of this.duo) if (o !== p) note -= 2.5 * Math.max(0, 1 - Math.hypot(o.bx - x, o.by - y) / (2 * S));
      for (const c of corps) if (c.danger) note -= 8 * Math.max(0, 1 - Math.hypot(c.x - x, c.y - y) / (8 * S));
      if (note > mieux) {
        mieux = note;
        p.bx = x;
        p.by = y;
      }
    }
  }

  private nager(p: Poisson, dt: number, corps: readonly Corps[]) {
    const { g, S } = this.s!, e = ESPECES[p.sorte], h = g.height;
    let vx = (this.dansBassin(p.gx) - p.x) * 1.1, vy = (p.gy - p.y) * 1.1;
    const vise = Math.hypot(vx, vy);
    // loin de son guide (après un écart), il se dépêche de le rejoindre
    const vmax = (e.vitesse * p.presse + 0.75 + 1.3 * lisse(1.1, 2.5, vise / S)) * S;
    if (vise > vmax) {
      vx *= vmax / vise;
      vy *= vmax / vise;
    }
    // quand ils se croisent, ils ne se passent pas dessus
    const rayon = 1.05 * e.L * S;
    for (const o of this.duo) {
      if (o === p) continue;
      const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) + 0.01;
      if (d < rayon) {
        const f = (1 - d / rayon) * 0.9 * S;
        vx += (dx / d) * f;
        vy += (dy / d) * f;
      }
    }

    // ceux qui passent au-dessus, et le requin
    let danger: Corps | null = null, distDanger = PORTEE_REQUIN * S;
    let fx = 0, fy = 0, peur = 0;
    for (const c of corps) {
      if (c.danger) {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < distDanger) {
          distDanger = d;
          danger = c;
        }
        continue;
      }
      // le nageur est un segment, pas un point : on s'écarte de l'endroit de son corps le plus proche
      const dx = p.x - c.x, dy = p.y - c.y;
      if (Math.abs(dx) > 1.6 * S || Math.abs(dy) > 1.6 * S) continue;
      const vc = Math.hypot(c.vx, c.vy), ux = vc > 1 ? c.vx / vc : 1, uy = vc > 1 ? c.vy / vc : 0;
      const l = clamp(dx * ux + dy * uy, -0.4 * S, 0.65 * S);
      let ex = dx - ux * l, ey = dy - uy * l;
      let d = Math.hypot(ex, ey);
      if (d > PORTEE_NAGEUR * S) continue;
      const k = 1 - d / (PORTEE_NAGEUR * S);
      if (d < 0.06 * S) {
        // pile dessous : il file droit devant lui
        ex = Math.cos(p.cap);
        ey = Math.sin(p.cap);
        d = 1;
      }
      const f = Math.pow(k, 0.6) * 2.4 * S;
      // un peu dans le sens du nageur, comme poussé par son remous
      fx += (ex / d) * f + ux * f * 0.25;
      fy += (ey / d) * f + uy * f * 0.25;
      peur = Math.max(peur, k);
    }
    if (peur > 0.12 && p.peur < 0.1) {
      p.elan = 1;
      if (Math.random() < 0.12) this.lacher(p);
    }
    p.peur = Math.max(p.peur - 1.4 * dt, Math.min(1, peur * 1.6));
    vx += fx;
    vy += fy;

    if (danger && p.panique <= 0) {
      // chacun s'en aperçoit à son tour
      if (p.retard < 0) p.retard = rand(0, 0.22);
      else p.retard -= dt;
      if (p.retard <= 0) {
        p.panique = rand(0.9, 1.9);
        p.retard = -1;
        p.elan = 1;
        p.reposEcart = 0;
        if (Math.random() < 0.4) this.lacher(p);
      }
    }
    let vitesse = Math.hypot(vx, vy), rotation = lerp(2.6, 9, p.peur);
    if (p.panique > 0) {
      p.panique = danger ? Math.max(p.panique, 0.6) : p.panique - dt;
      p.reposEcart -= dt;
      if (p.reposEcart <= 0) {
        p.ecart = rand(-0.95, 0.95);
        p.reposEcart = rand(0.18, 0.5);
      }
      let a = p.cap;
      if (danger) a = Math.atan2(p.y - danger.y - danger.vy * 0.25, p.x - danger.x - danger.vx * 0.25);
      a += p.ecart;
      vx = Math.cos(a);
      vy = Math.sin(a);
      // contre un mur, ou au bout de l'eau : on file le long
      if (p.x < this.x0 + 0.5 * S) vx = Math.max(vx, 0.15);
      if (p.x > this.x1 - 0.5 * S) vx = Math.min(vx, -0.15);
      if (p.y < -1.4 * S) vy = Math.max(vy, 0.2);
      if (p.y > h + 1.4 * S) vy = Math.min(vy, -0.2);
      if (Math.abs(vy) < 0.35 && Math.abs(vx) <= 0.15) vy = vy < 0 ? -1 : 1;
      vitesse = lerp(4.4, 2.4, distDanger / (PORTEE_REQUIN * S)) * S;
      rotation = 10;
    }

    // la nage par à-coups : un coup de queue, puis on se laisse glisser
    p.reposElan -= dt;
    if (p.reposElan <= 0) {
      p.elan = 1;
      p.reposElan = p.panique > 0 || p.peur > 0.3 ? rand(0.15, 0.35) : rand(0.7, 1.9);
    }
    p.elan *= Math.exp(-2.4 * dt);
    let but = Math.max(vitesse * (p.panique > 0 ? 0.8 + 0.4 * p.elan : 0.5 + 0.85 * p.elan), 0.06 * S);

    // il tourne la tête vers où il veut aller ; presque arrêté, il regarde autour de lui
    const cap0 = p.cap;
    const envie = vitesse > 0.14 * S ? Math.atan2(vy, vx) : p.cap + p.tourne * 6;
    const ecart = angle(envie - p.cap), pas = rotation * dt;
    p.cap = angle(p.cap + clamp(ecart * Math.min(1, 5 * dt), -pas, pas));
    but *= 0.45 + 0.55 * Math.max(0, Math.cos(ecart)); // on ralentit pour tourner
    p.v = lerp(p.v, but, 1 - Math.exp(-(but > p.v ? 7 : 2.2) * dt));
    p.x = this.dansBassin(p.x + Math.cos(p.cap) * p.v * dt);
    p.y = clamp(p.y + Math.sin(p.cap) * p.v * dt, -2 * S, h + 2 * S);

    const lacet = angle(p.cap - cap0) / dt;
    p.virage = lerp(p.virage, clamp(lacet / 3.2, -1, 1), 1 - Math.exp(-9 * dt));
    const cx = Math.cos(p.cap);
    if (cx > 0.22) p.versFlanc = 1;
    else if (cx < -0.22) p.versFlanc = -1;
    p.flanc += (p.versFlanc - p.flanc) * (1 - Math.exp(-6 * dt));
    // la queue bat au rythme de la vitesse, plus vite quand il accélère
    const effort = p.v / (e.L * S);
    p.phase = (p.phase + dt * TAU * Math.min(7.5, 0.55 + 0.95 * effort + 1.6 * p.elan * (0.4 + p.peur))) % TAU;
    p.bulle -= dt;
    if (p.bulle <= 0) {
      p.bulle = rand(9, 40);
      this.lacher(p);
    }
  }

  private lacher(p: Poisson) {
    const { S } = this.s!, l = PIVOT * ESPECES[p.sorte].L * S;
    this.bulles.push({
      x: p.x + Math.cos(p.cap) * l + rand(-0.03, 0.03) * S, y: p.y + Math.sin(p.cap) * l + rand(-0.03, 0.03) * S,
      r: rand(0.35, 0.7), vie: 0, max: rand(1.4, 2.6),
    });
  }

  private majBulles(dt: number) {
    const { S } = this.s!, bs = this.bulles;
    for (let i = bs.length - 1; i >= 0; i--) {
      const b = bs[i];
      b.vie += dt;
      b.x += Math.sin(b.vie * 7 + b.max * 20) * 0.07 * S * dt;
      b.y -= 0.05 * S * dt;
      if (b.vie >= b.max) {
        bs[i] = bs[bs.length - 1];
        bs.pop();
      }
    }
  }

  // ---------- Dessin ----------

  dessiner(ctx: CanvasRenderingContext2D, eau: RGB, nuit: number) {
    if (!this.s) return;
    this.nuit = nuit;
    const { g, S } = this.s;
    // une image figée (animation en pause) : rien n'avance entre deux dessins, alors on finit tout de suite
    if (!this.anime && this.chantier.length) {
      this.avancerChantier(1e6);
      for (const p of this.duo) p.apparu = 1;
    }
    // au plus une planche accordée par image pendant le passage du jour à la nuit
    let faite = false;
    for (const { planche } of this.duo) if (planche && (planche.neuve || !faite || !this.anime) && planche.accorder(eau)) faite = true;
    this.anime = false;

    ctx.save();
    const m = ctx.getTransform();
    const ombre = 0.2 * (1 - 0.35 * nuit);
    for (const p of this.duo) {
      ctx.globalAlpha = ombre * p.apparu;
      this.poser(ctx, m, p, true);
    }
    for (const p of this.duo) {
      ctx.globalAlpha = p.apparu;
      this.poser(ctx, m, p, false);
    }

    if (nuit > 0.05) {
      // les écailles accrochent la lumière des projecteurs, un par mur en face de chaque ligne
      const w = 0.2 * S, h = 0.07 * S;
      for (const p of this.duo) {
        const d = Math.min(p.x - this.x0, this.x1 - p.x) / g.laneH;
        if (d > 1.8 || p.y < 0 || p.y > g.height) continue;
        const face = 0.5 + 0.5 * Math.cos(TAU * ((p.y - g.top) / g.laneH - 0.5));
        ctx.globalAlpha = clamp01(p.apparu * nuit * (1 - d / 1.8) * (0.3 + 0.7 * face) * (0.45 + 0.4 * Math.sin(p.phase)));
        placer(ctx, m, p.x, p.y, p.cap, 1);
        ctx.drawImage(this.imgReflet, -0.35 * w, -h * (0.5 + 0.35 * p.flanc), w, h);
      }
    }

    // les bulles grossissent en montant, puis crèvent à la surface
    ctx.setTransform(m);
    for (const b of this.bulles) {
      const u = b.vie / b.max, r = 0.05 * S * b.r * (0.7 + 0.8 * u) * (1 + 0.8 * lisse(0.92, 1, u));
      ctx.globalAlpha = 0.85 * lisse(0, 0.1, u) * (1 - lisse(0.92, 1, u));
      ctx.drawImage(this.imgBulle, b.x - 1.2 * r, b.y - 1.2 * r, 2.4 * r, 2.4 * r);
    }
    ctx.restore();
  }

  private poser(ctx: Contexte, m: DOMMatrix, p: Poisson, ombre: boolean) {
    const { g, S } = this.s!, marge = 0.3 * S;
    if (!p.planche || p.y < -marge || p.y > g.height + marge) return;
    const signe = p.flanc < 0 ? -1 : 1, large = signe * Math.max(FLANC_MIN, Math.abs(p.flanc));
    const k = Math.floor((p.phase / TAU) * PHASES) % PHASES;
    const r = clamp(Math.round(((p.virage * signe + 1) / 2) * (VIRAGES - 1)), 0, VIRAGES - 1);
    if (ombre) {
      placer(ctx, m, p.x + 0.045 * S, p.y + 0.075 * S, p.cap, large);
      p.planche.dessinerOmbre(ctx, k, r);
    } else {
      placer(ctx, m, p.x, p.y, p.cap, large);
      p.planche.dessiner(ctx, k, r);
    }
  }
}

/** Pose le repère du dessin en (x, y), tourné et plus ou moins large, par-dessus celui de la page (m) : plus rapide que save et restore. */
function placer(ctx: Contexte, m: DOMMatrix, x: number, y: number, a: number, large: number) {
  const c = Math.cos(a), s = Math.sin(a);
  ctx.setTransform(
    m.a * c + m.c * s, m.b * c + m.d * s, (m.c * c - m.a * s) * large, (m.d * c - m.b * s) * large,
    m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f,
  );
}
