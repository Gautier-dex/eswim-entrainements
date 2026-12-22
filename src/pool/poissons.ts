// Les poissons qui vivent au fond de la piscine, vus du dessus et un peu de biais (on devine un flanc, un œil).
//
// Deux petits bancs au plus (poissons-clowns, chirurgiens, demoiselles ou barbiers) longent les murs, là où l'eau se
// voit de chaque côté du catalogue, et changent parfois de côté. Deux solitaires se promènent : un poisson rouge égaré
// ou un poisson-papillon, et un poisson-globe qui se gonfle quand on lui passe trop près.
// Quand un nageur passe au-dessus, le banc s'ouvre en éventail puis se reforme ; devant le requin, c'est la débandade.
// De loin en loin (sur appel), une tortue de mer ou une raie léopard traverse le bassin au ras du fond.
//
// Chaque espèce est peinte une fois dans une planche d'images (battement de queue × virage), déjà teintée par l'eau ;
// ensuite, un poisson n'est plus que deux drawImage : son ombre au fond, et lui.
//
// Repère d'un poisson : le long du corps, du museau (s = 0) au bout de la queue (s = 1), en longueurs de poisson (L) ;
// le dos est du côté négatif, le ventre du côté positif.

import type { Corps, P2, RGB, Scene } from "./scene";
import { TAU, angle, bosse, calque, clamp, clamp01, css, lerp, lisse, melange, pick, rand } from "./scene";

const PHASES = 8; // images d'un battement de queue
const VIRAGES = 5; // du virage à gauche au virage à droite
const PIVOT = 0.42; // s, le point du corps qui suit la position du poisson
const BASE = 0.76; // s, là où commence la nageoire de la queue
const FLANC_MIN = 0.55; // largeur du poisson quand il se présente tout droit, de dos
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
    /** Part de la couleur de l'eau : plus c'est profond, plus elle est forte. */
    private prof: number,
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
    c.fillStyle = css(eau, this.prof);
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

type Sorte = "clown" | "chirurgien" | "demoiselle" | "barbier" | "rouge" | "papillon" | "globe";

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
  prof: number; // part de la couleur de l'eau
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
    m.c.lineWidth = 0.035 * m.L;
    m.c.stroke();
  }
  m.c.fillStyle = couleur;
  m.c.fill();
}

/** Une bande qui fait le tour du corps, de s0 à s1, un peu arquée. À peindre dans le corps (clip). */
function bande(m: Modele, s0: number, s1: number, couleur: string, arc = 0.03) {
  const pts: P2[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 3 - 1;
    pts.push(m.en(s0 + arc * (1 - u * u), u * 0.32));
  }
  for (let i = 6; i >= 0; i--) {
    const u = i / 3 - 1;
    pts.push(m.en(s1 + arc * (1 - u * u), u * 0.32));
  }
  polygone(m.c, pts, couleur);
}

function remplirCorps(m: Modele, couleur: string) {
  m.c.fillStyle = couleur;
  m.c.fill(m.corps);
}

/** Dans le corps : le dos plus foncé, le ventre plus clair, un reflet le long du dos. */
function modeler(m: Modele, dos = 0.2, ventre = 0.28, reflet = 0.35) {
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

function oeil(m: Modele, s: number, lat: number, r: number, iris = BLANC) {
  const p = m.en(s, lat), { L, c } = m;
  rond(c, p[0], p[1], r * L, iris);
  rond(c, p[0] + 0.12 * r * L, p[1], r * 0.62 * L, NOIR);
  rond(c, p[0] + 0.3 * r * L, p[1] - 0.3 * r * L, r * 0.22 * L, BLANC);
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
  // orange, trois bandes blanches bordées de noir, nageoires rondes
  clown: {
    L: 0.32,
    prof: 0.3,
    vitesse: 0.5,
    haut: [[0, 0.02], [0.04, 0.085], [0.12, 0.145], [0.25, 0.19], [0.4, 0.195], [0.55, 0.155], [0.68, 0.1], [BASE, 0.075]],
    bas: [[0, 0.02], [0.04, 0.075], [0.12, 0.135], [0.25, 0.175], [0.4, 0.18], [0.55, 0.145], [0.68, 0.095], [BASE, 0.075]],
    contour: "#b83200",
    peindre(m) {
      const O = "#ff5a00", { c } = m;
      nageoire(m, [[0.73, -0.06], [0.82, -0.13], [0.95, -0.12], [1, 0], [0.95, 0.12], [0.82, 0.13], [0.73, 0.06]], O, NOIR);
      nageoire(m, [[0.24, -0.16], [0.32, -0.25], [0.42, -0.235], [0.47, -0.21], [0.56, -0.24], [0.66, -0.17], [0.66, -0.08], [0.4, -0.12]], O, NOIR);
      nageoire(m, [[0.5, 0.12], [0.57, 0.225], [0.67, 0.17], [0.68, 0.07]], O, NOIR);
      pectorale(m, false, 0.27, 0.12, O, NOIR);
      remplirCorps(m, O);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.16, 0.12, 0.25);
      for (const [a, b] of [[0.17, 0.255], [0.41, 0.52], [0.665, 0.73]]) {
        bande(m, a - 0.018, b + 0.018, NOIR);
        bande(m, a, b, BLANC);
      }
      c.restore();
      pectorale(m, true, 0.3, 0.15, "#ff8a1f", NOIR);
      oeil(m, 0.105, 0.01, 0.045, "#ffb26b");
    },
  },
  // bleu vif, la palette noire sur le flanc, la queue jaune
  chirurgien: {
    L: 0.35,
    prof: 0.3,
    vitesse: 0.62,
    haut: [[0, 0.02], [0.05, 0.085], [0.13, 0.16], [0.26, 0.21], [0.4, 0.215], [0.55, 0.165], [0.68, 0.075], [BASE, 0.045]],
    bas: [[0, 0.02], [0.05, 0.07], [0.13, 0.145], [0.26, 0.2], [0.4, 0.205], [0.55, 0.155], [0.68, 0.07], [BASE, 0.045]],
    contour: "#06123f",
    peindre(m) {
      const B = "#0b3bff", J = "#ffe100", { c } = m;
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
      oeil(m, 0.115, -0.015, 0.042);
    },
  },
  // petite, toute jaune, la queue fourchue
  demoiselle: {
    L: 0.26,
    prof: 0.3,
    vitesse: 0.6,
    haut: [[0, 0.02], [0.05, 0.1], [0.14, 0.17], [0.28, 0.21], [0.42, 0.2], [0.56, 0.145], [0.68, 0.08], [BASE, 0.055]],
    bas: [[0, 0.02], [0.05, 0.09], [0.14, 0.16], [0.28, 0.2], [0.42, 0.19], [0.56, 0.135], [0.68, 0.075], [BASE, 0.055]],
    contour: "#a05a00",
    peindre(m) {
      const J = "#ffd800", D = "#ffb300", { c } = m;
      nageoire(m, [[0.7, -0.04], [0.85, -0.12], [1.02, -0.18], [0.9, 0], [1.02, 0.18], [0.85, 0.12], [0.7, 0.04]], D);
      nageoire(m, [[0.2, -0.17], [0.36, -0.27], [0.56, -0.25], [0.68, -0.14], [0.62, -0.06], [0.36, -0.12]], D);
      nageoire(m, [[0.44, 0.14], [0.54, 0.24], [0.68, 0.16], [0.66, 0.05]], D);
      pectorale(m, false, 0.26, 0.09, D);
      remplirCorps(m, J);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.1, 0.4, 0.45);
      c.restore();
      pectorale(m, true, 0.28, 0.13, "#ffef8a");
      oeil(m, 0.12, -0.01, 0.055);
    },
  },
  // rose vif et orangé, effilé, la queue en croissant
  barbier: {
    L: 0.3,
    prof: 0.3,
    vitesse: 0.72,
    haut: [[0, 0.02], [0.06, 0.08], [0.16, 0.135], [0.3, 0.16], [0.44, 0.145], [0.58, 0.1], [0.7, 0.055], [BASE, 0.045]],
    bas: [[0, 0.02], [0.06, 0.075], [0.16, 0.13], [0.3, 0.155], [0.44, 0.14], [0.58, 0.095], [0.7, 0.055], [BASE, 0.045]],
    contour: "#7a0f4a",
    peindre(m) {
      const R = "#ff2f86", O = "#ff8a2b", { c } = m;
      nageoire(m, [[0.7, -0.03], [0.86, -0.1], [1.06, -0.22], [0.9, 0], [1.06, 0.22], [0.86, 0.1], [0.7, 0.03]], O);
      nageoire(m, [[0.2, -0.13], [0.26, -0.27], [0.38, -0.2], [0.58, -0.2], [0.68, -0.1], [0.4, -0.08]], O);
      nageoire(m, [[0.48, 0.1], [0.58, 0.2], [0.68, 0.12], [0.64, 0.04]], O);
      pectorale(m, false, 0.25, 0.08, O);
      remplirCorps(m, R);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.12, 0.42, 0.4);
      c.restore();
      pectorale(m, true, 0.27, 0.12, "#ffb070");
      oeil(m, 0.115, -0.01, 0.045);
    },
  },
  // le poisson rouge échappé de son bocal : gros ventre, longs voiles
  rouge: {
    L: 0.38,
    prof: 0.3,
    vitesse: 0.36,
    haut: [[0, 0.025], [0.05, 0.085], [0.13, 0.135], [0.26, 0.17], [0.38, 0.165], [0.5, 0.12], [0.6, 0.07], [BASE, 0.045]],
    bas: [[0, 0.025], [0.05, 0.085], [0.13, 0.145], [0.26, 0.19], [0.38, 0.185], [0.5, 0.13], [0.6, 0.07], [BASE, 0.045]],
    contour: "#8a1500",
    peindre(m) {
      const R = "#ff3a0a", V = "rgba(255, 128, 60, 0.88)", { c } = m;
      const f = Math.sin(m.phi - 2.4) * 0.05;
      // la queue en deux voiles
      nageoire(m, [[0.6, -0.03], [0.76, -0.15], [0.96, -0.25 + f], [1.06, -0.17 + f], [0.92, -0.05], [0.7, 0.02]], V);
      nageoire(m, [[0.6, 0.03], [0.76, 0.15], [0.96, 0.25 + f], [1.06, 0.17 + f], [0.92, 0.05], [0.7, -0.02]], V);
      nageoire(m, [[0.2, -0.14], [0.3, -0.29], [0.46, -0.25], [0.6, -0.14], [0.54, -0.05], [0.34, -0.09]], V);
      nageoire(m, [[0.42, 0.13], [0.52, 0.25], [0.65, 0.2], [0.62, 0.06]], V);
      pectorale(m, false, 0.22, 0.12, V);
      remplirCorps(m, R);
      c.save();
      c.clip(m.corps);
      modeler(m, 0.14, 0.34, 0.5);
      // les écailles : trois rangs de petits arcs clairs
      c.strokeStyle = "rgba(255, 214, 150, 0.55)";
      c.lineWidth = 0.014 * m.L;
      for (let i = 0; i < 5; i++) {
        for (const l of [-0.075, 0.01, 0.095]) {
          const p = m.en(0.25 + i * 0.07 + (l === 0.01 ? 0.035 : 0), l);
          c.beginPath();
          c.arc(p[0], p[1], 0.035 * m.L, -1.1, 1.1);
          c.stroke();
        }
      }
      c.restore();
      pectorale(m, true, 0.23, 0.15, V);
      oeil(m, 0.105, 0, 0.05);
    },
  },
  // blanc et jaune, une bande noire sur l'œil, haut comme une assiette
  papillon: {
    L: 0.35,
    prof: 0.32,
    vitesse: 0.46,
    haut: [[0, 0.012], [0.07, 0.035], [0.14, 0.1], [0.26, 0.21], [0.4, 0.26], [0.54, 0.23], [0.67, 0.1], [BASE, 0.055]],
    bas: [[0, 0.012], [0.07, 0.035], [0.14, 0.09], [0.26, 0.2], [0.4, 0.245], [0.54, 0.215], [0.67, 0.095], [BASE, 0.055]],
    contour: "#5b4a10",
    peindre(m) {
      const J = "#ffce00", { c } = m;
      nageoire(m, [[0.72, -0.05], [0.84, -0.11], [0.97, -0.13], [0.99, 0], [0.97, 0.13], [0.84, 0.11], [0.72, 0.05]], J, NOIR);
      nageoire(m, [[0.26, -0.2], [0.42, -0.32], [0.6, -0.31], [0.69, -0.17], [0.6, -0.08], [0.4, -0.16]], J);
      nageoire(m, [[0.38, 0.2], [0.5, 0.3], [0.62, 0.28], [0.69, 0.15], [0.58, 0.08]], J);
      remplirCorps(m, "#fffdf2");
      c.save();
      c.clip(m.corps);
      bande(m, 0.5, 0.8, J, 0.05);
      // chevrons gris du flanc
      c.strokeStyle = "rgba(60, 70, 110, 0.4)";
      c.lineWidth = 0.016 * m.L;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        for (const [j, l] of [-0.2, 0, 0.2].entries()) {
          const p = m.en(0.27 + i * 0.065 + (l ? 0 : 0.03), l);
          if (j) c.lineTo(p[0], p[1]);
          else c.moveTo(p[0], p[1]);
        }
        c.stroke();
      }
      bande(m, 0.125, 0.195, NOIR, -0.02);
      bande(m, 0.66, 0.71, NOIR, 0.02);
      modeler(m, 0.1, 0.1, 0);
      c.restore();
      pectorale(m, true, 0.29, 0.12, "rgba(255, 236, 150, 0.92)");
      oeil(m, 0.15, 0, 0.036);
    },
  },
  // le poisson-globe au repos : grosse tête, dos sable à pois, petites nageoires
  globe: {
    L: 0.36,
    prof: 0.3,
    vitesse: 0.32,
    haut: [[0, 0.05], [0.04, 0.1], [0.12, 0.165], [0.26, 0.2], [0.4, 0.185], [0.54, 0.125], [0.68, 0.075], [BASE, 0.055]],
    bas: [[0, 0.05], [0.04, 0.1], [0.12, 0.165], [0.26, 0.21], [0.4, 0.2], [0.54, 0.135], [0.68, 0.075], [BASE, 0.055]],
    contour: "#5a3a10",
    peindre(m) {
      const J = "#ffc861", { c } = m;
      nageoire(m, [[0.72, -0.05], [0.84, -0.09], [0.97, -0.1], [1, 0], [0.97, 0.1], [0.84, 0.09], [0.72, 0.05]], J);
      nageoire(m, [[0.52, -0.12], [0.6, -0.23], [0.69, -0.2], [0.68, -0.07]], J);
      pectorale(m, false, 0.27, 0.13, J);
      remplirCorps(m, "#e3a03a");
      c.save();
      c.clip(m.corps);
      modeler(m, 0.12, 0.6, 0.15);
      tachesGlobe(m);
      c.restore();
      pectorale(m, true, 0.29, 0.14, "#ffdc94");
      oeil(m, 0.13, -0.075, 0.062);
      oeil(m, 0.12, 0.09, 0.062);
    },
  },
};

function tachesGlobe(m: Modele) {
  const pois = [
    [0.24, -0.11, 0.03], [0.34, -0.04, 0.034], [0.37, -0.14, 0.026], [0.46, -0.07, 0.03],
    [0.24, 0.01, 0.028], [0.56, -0.03, 0.026], [0.46, 0.03, 0.022],
  ];
  for (const [s, l, r] of pois) {
    const p = m.en(s, l);
    rond(m.c, p[0], p[1], r * m.L, "#5f3a12");
  }
}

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

/** Le poisson-globe gonflé : une boule à piquants, les yeux écarquillés, les nageoires qui s'agitent pour rien. */
function peindreBoule(c: Contexte, L: number, phase: number) {
  const R = 0.46 * L, b = Math.sin(phase);
  const ovale = (x: number, y: number, rx: number, ry: number, a: number, couleur: string) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, TAU);
    c.fillStyle = couleur;
    c.fill();
  };
  ovale(-1.18 * R, b * 0.12 * R, 0.3 * R, 0.17 * R, b * 0.5, "#ffc861");
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) / 18) * TAU, r1 = R * (i % 2 ? 1.3 : 1.22);
    const p = (r: number, da: number): P2 => [Math.cos(a + da) * r, Math.sin(a + da) * r];
    polygone(c, [p(R * 0.92, -0.1), p(r1, 0), p(R * 0.92, 0.1)], "#6b451a");
  }
  rond(c, 0, 0, R * 1.03, "#5a3a10");
  rond(c, 0, 0, R * 0.97, "#fff3d6");
  c.save();
  c.beginPath();
  c.arc(0, 0, R * 0.97, 0, TAU);
  c.clip();
  ovale(-0.12 * R, -0.42 * R, 1.05 * R, 0.78 * R, 0, "#e3a03a");
  ovale(-0.05 * R, -0.5 * R, 0.6 * R, 0.24 * R, 0, "rgba(255, 255, 255, 0.22)");
  const pois = [
    [-0.55, -0.35, 0.1], [-0.2, -0.62, 0.11], [-0.18, -0.12, 0.1], [0.2, -0.45, 0.09],
    [-0.62, 0.02, 0.07], [0.1, -0.8, 0.07], [0.12, -0.02, 0.07],
  ];
  for (const [x, y, r] of pois) {
    rond(c, x * R, y * R, r * R, "#5f3a12");
  }
  c.restore();
  // petits piquants couchés sur le dos
  c.strokeStyle = "rgba(90, 58, 16, 0.8)";
  c.lineWidth = 0.05 * R;
  for (const [x, y] of [[-0.4, -0.6], [0, -0.32], [-0.42, -0.1], [0.32, -0.7], [-0.7, -0.3]]) {
    c.beginPath();
    c.moveTo(x * R, y * R);
    c.lineTo((x - 0.13) * R, (y - 0.08) * R);
    c.stroke();
  }
  ovale(-0.02 * R, 0.62 * R, 0.24 * R, 0.13 * R, 0.5 + b * 0.5, "#ffdc94");
  for (const y of [-0.34, 0.36]) {
    rond(c, 0.58 * R, y * R, 0.25 * R, "#5a3a10");
    rond(c, 0.58 * R, y * R, 0.21 * R, BLANC);
    rond(c, 0.63 * R, y * R, 0.1 * R, NOIR);
  }
  ovale(0.93 * R, 0, 0.09 * R, 0.13 * R, 0, "#8a4a2a");
}

// ---------- Les poissons ----------

interface Poisson {
  x: number;
  y: number;
  cap: number;
  v: number; // px/s
  virage: number; // -1 à 1, le corps plié
  flanc: number; // -1 à 1 : le côté montré, le dos toujours vers le haut de l'écran
  versFlanc: 1 | -1;
  phase: number;
  taille: number;
  place: P2; // sa place autour du guide, en S
  tourne: number; // sa place tourne lentement, rad/s
  elan: number; // 1 au coup de queue, puis retombe
  reposElan: number; // s avant le prochain coup de queue
  peur: number; // un nageur vient de passer
  panique: number; // s à fuir le requin
  retard: number; // s avant de réagir
  ecart: number; // la fuite n'est jamais droite
  reposEcart: number;
  bulle: number; // s avant la prochaine bulle
}

interface Banc {
  sorte: Sorte;
  planche: Planche | null; // pas encore peinte au tout début
  membres: Poisson[];
  x: number; // le guide, un point que le banc suit
  y: number;
  bx: number; // où va le guide
  by: number;
  cote: -1 | 1;
  repos: number; // s à flâner sur place
  traverse: number; // s avant de changer de côté
  apparu: number; // 0 à 1 : le banc apparaît en fondu quand sa planche est prête
  presse: number; // allure du guide (une traversée se fait d'un bon train)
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
const MAX_BULLES = 40;
const CASES_PAR_IMAGE = 4; // rythme auquel on peint les planches

export class Poissons {
  private s: Scene | null = null;
  private x0 = 0; // le bassin
  private x1 = 0;
  private bancs: Banc[] = [];
  private globe: Poisson | null = null;
  private gonfle = 0; // le poisson-globe : 0 au repos, 1 en boule
  private vGonfle = 0;
  private boule = 0; // s à rester gonflé
  private calme = 0; // s avant de pouvoir se regonfler
  private planches = new Map<Sorte | "boule", Planche>(); // prêtes à servir
  private chantier: { nom: Sorte | "boule"; planche: Planche }[] = []; // en train d'être peintes
  private anime = false; // update() a été appelé depuis le dernier dessin
  private bulles: Bulle[] = [];
  private imgBulle!: HTMLCanvasElement;
  private imgReflet!: HTMLCanvasElement;
  private visiteuse: Visiteur | null = null;
  private nuit = 0;

  get visite() {
    return this.visiteuse !== null;
  }

  visiteur(sorte?: "tortue" | "raie") {
    if (!this.s || this.visiteuse) return;
    this.visiteuse = new Visiteur(sorte ?? pick(["tortue", "raie"] as const), this.s);
  }

  preparer(scene: Scene, nouveau: boolean) {
    const { g, S, dpr } = scene;
    this.s = scene;
    this.x0 = g.wall;
    this.x1 = g.width - g.wall;
    this.preparerPetits(S, dpr);
    if (nouveau || !this.bancs.length) {
      this.bulles = [];
      this.visiteuse = null;
      this.planches.clear();
      this.peupler();
    } else this.visiteuse?.preparer(scene);
    // les anciennes planches servent jusqu'à ce que les nouvelles soient prêtes
    this.chantier = [];
    for (const b of this.bancs) {
      const e = ESPECES[b.sorte], L = e.L * S;
      const planche = new Planche(L * 1.36, L * 0.96, PHASES, VIRAGES, dpr, e.prof, (c, k, r) => {
        c.translate(L * 0.06, 0);
        peindrePoisson(c, e, L, (k / PHASES) * TAU, (r / (VIRAGES - 1)) * 2 - 1);
      });
      this.chantier.push({ nom: b.sorte, planche });
      if (b.sorte === "globe") {
        this.chantier.push({ nom: "boule", planche: new Planche(L * 1.5, L * 1.3, 4, 1, dpr, e.prof, (c, k) => peindreBoule(c, L, (k / 4) * TAU)) });
      }
    }
  }

  /** Peint les planches, n cases au plus, et met en service celles qui sont finies. */
  private avancerChantier(n: number) {
    while (n > 0 && this.chantier.length) {
      const { nom, planche } = this.chantier[0];
      n = planche.avancer(n);
      if (!planche.finie) return;
      this.planches.set(nom, planche);
      for (const b of this.bancs) if (b.sorte === nom) b.planche = planche;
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

  // ---------- Population ----------

  private peupler() {
    const { g } = this.s!;
    this.bancs = [];
    this.globe = null;
    this.gonfle = this.vGonfle = this.boule = 0;
    // Peu de poissons : c'est une piscine, pas un aquarium. Un petit banc et un solitaire de chaque côté
    // (sur téléphone, un seul banc et un solitaire), jamais les mêmes d'une visite à l'autre.
    const petit = g.width < 700;
    const premier = pick(["clown", "chirurgien", "demoiselle", "barbier"] as const);
    const second = pick((["clown", "chirurgien", "demoiselle", "barbier"] as const).filter((x) => x !== premier));
    const seul = pick(["rouge", "papillon"] as const);
    let cote: -1 | 1 = pick([-1, 1] as const);
    for (const sorte of petit ? [premier] : [premier, second]) {
      this.ajouterBanc(sorte, petit ? 3 : 4 + Math.floor(rand(0, 2)), cote);
      cote = cote === 1 ? -1 : 1;
    }
    for (const sorte of petit ? [pick(["globe", seul] as const)] : (["globe", seul] as const)) {
      this.ajouterBanc(sorte, 1, cote);
      cote = cote === 1 ? -1 : 1;
    }
  }

  private ajouterBanc(sorte: Sorte, n: number, cote: -1 | 1) {
    const { g, S } = this.s!;
    // le plus loin possible des bancs déjà là
    let x = 0, y = 0, mieux = -1;
    for (let i = 0; i < 8; i++) {
      const cx = this.xBande(cote), cy = rand(0.8 * S, g.height - 0.8 * S);
      let d = 1e9;
      for (const b of this.bancs) d = Math.min(d, Math.hypot(b.x - cx, b.y - cy));
      if (d > mieux) [x, y, mieux] = [cx, cy, d];
    }
    const banc: Banc = {
      sorte, planche: null, membres: [], apparu: 0, x, y, bx: x, by: y, cote, repos: rand(0, 2), traverse: rand(12, 70), presse: 1,
    };
    const cap = pick([-1, 1]) * (Math.PI / 2) + rand(-0.5, 0.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.4, 0.4), r = n === 1 ? 0 : rand(0.22, 0.34 + 0.05 * n);
      const place: P2 = [Math.cos(a) * r, Math.sin(a) * r];
      const versFlanc = Math.cos(cap) >= 0 ? 1 : -1;
      banc.membres.push({
        x: this.dansBassin(x + place[0] * S), y: y + place[1] * S, cap: cap + rand(-0.3, 0.3), v: 0.2 * S, virage: 0, flanc: versFlanc, versFlanc,
        phase: rand(0, TAU), taille: rand(0.9, 1.1), place, tourne: rand(-0.12, 0.12), elan: 0, reposElan: rand(0, 1.2), peur: 0, panique: 0,
        retard: -1, ecart: 0, reposEcart: 0, bulle: rand(4, 30),
      });
    }
    if (sorte === "globe") this.globe = banc.membres[0];
    this.bancs.push(banc);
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
    for (const b of this.bancs) {
      if (b.planche && b.apparu < 1) b.apparu = Math.min(1, b.apparu + dt / 0.8);
      this.mener(b, dt, corps);
      for (const p of b.membres) this.nager(p, b, dt, corps);
    }
    this.majGlobe(dt);
    this.majBulles(dt);
    const v = this.visiteuse;
    if (v && !v.avancer(dt, corps)) this.visiteuse = null;
  }

  /** Avance le guide du banc : le long d'un mur, avec des pauses, et de temps en temps vers l'autre côté. */
  private mener(b: Banc, dt: number, corps: readonly Corps[]) {
    const { S } = this.s!;
    let mx = 0, my = 0, affole = false;
    for (const p of b.membres) {
      mx += p.x;
      my += p.y;
      if (p.panique > 0) affole = true;
    }
    mx /= b.membres.length;
    my /= b.membres.length;
    b.traverse -= dt;
    if (affole) {
      // plus de guide pendant la fuite : il repart de là où les poissons se retrouvent
      b.x = mx;
      b.y = my;
      b.repos = 0.8;
      b.presse = 1.6; // puis on regagne le bord le plus proche, d'un bon train
      b.cote = b.x < (this.x0 + this.x1) / 2 ? -1 : 1;
      b.bx = b.x;
      b.by = b.y;
      return;
    }
    if (b.repos > 0) {
      b.repos -= dt;
      if (b.repos <= 0) this.viser(b, corps);
      return;
    }
    const dx = b.bx - b.x, dy = b.by - b.y, d = Math.hypot(dx, dy);
    if (d < 0.12 * S) {
      b.presse = 1;
      b.repos = Math.random() < 0.45 ? rand(1.5, 5) : 0.01;
      return;
    }
    // il attend les traînards
    const loin = Math.hypot(mx - b.x, my - b.y) / S;
    const v = ESPECES[b.sorte].vitesse * S * b.presse * (1 - 0.3 * this.nuit) * (1 - lisse(0.5, 1.4, loin));
    b.x += (dx / d) * v * dt;
    b.y += (dy / d) * v * dt;
  }

  /** Choisit la prochaine étape du guide. */
  private viser(b: Banc, corps: readonly Corps[]) {
    const { g, S } = this.s!, h = g.height;
    if (b.traverse <= 0) {
      b.traverse = rand(35, 90);
      b.cote = b.cote === 1 ? -1 : 1;
      b.presse = 1.8;
      b.bx = this.xBande(b.cote);
      // une fois sur deux par la bande d'eau qu'on voit en haut, entre la barre et le catalogue
      const haut = g.top + 0.35 * g.laneH;
      b.by = Math.random() < 0.5 ? (haut > 0.4 * S ? haut : haut + g.laneH) : clamp(b.y + rand(-2, 2) * S, 0.6 * S, h - 0.6 * S);
      if (b.by < 0.3 * h && b.y > 0.5 * h) b.by = b.y; // pas de grande diagonale
      return;
    }
    let mieux = -1e9;
    for (let i = 0; i < 5; i++) {
      const x = this.xBande(b.cote);
      const y = clamp(b.y + pick([-1, 1]) * rand(1.4, 4.5) * S, -1.1 * S, h + 1.1 * S);
      // loin des autres bancs, et surtout du requin
      let note = Math.min(3, Math.abs(y - b.y) / S) + rand(0, 2) - (y < 0 || y > h ? 2.4 : 0);
      for (const o of this.bancs) if (o !== b) note -= 2.5 * Math.max(0, 1 - Math.hypot(o.bx - x, o.by - y) / (2 * S));
      for (const c of corps) if (c.danger) note -= 8 * Math.max(0, 1 - Math.hypot(c.x - x, c.y - y) / (8 * S));
      if (note > mieux) {
        mieux = note;
        b.bx = x;
        b.by = y;
      }
    }
  }

  private nager(p: Poisson, b: Banc, dt: number, corps: readonly Corps[]) {
    const { g, S } = this.s!, e = ESPECES[b.sorte], h = g.height;
    const enBoule = p === this.globe ? clamp01(this.gonfle) : 0;

    // sa place dans le banc, qui tourne lentement autour du guide
    const ca = Math.cos(p.tourne * dt), sa = Math.sin(p.tourne * dt), [px, py] = p.place;
    p.place[0] = px * ca - py * sa;
    p.place[1] = px * sa + py * ca;
    let vx = (this.dansBassin(b.x + p.place[0] * S) - p.x) * 1.1, vy = (b.y + p.place[1] * S - p.y) * 1.1;
    const vise = Math.hypot(vx, vy);
    // loin des autres (après une fuite), il se dépêche de les rejoindre
    const vmax = (e.vitesse * b.presse + 0.75 + 1.3 * lisse(1.1, 2.5, vise / S)) * S;
    if (vise > vmax) {
      vx *= vmax / vise;
      vy *= vmax / vise;
    }
    // ils s'écartent les uns des autres et s'alignent un peu
    const rayon = 1.05 * e.L * S;
    let ax = 0, ay = 0;
    for (const o of b.membres) {
      if (o === p) continue;
      const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) + 0.01;
      if (d < rayon) {
        const f = (1 - d / rayon) * 0.9 * S;
        vx += (dx / d) * f;
        vy += (dy / d) * f;
      }
      ax += Math.cos(o.cap) * o.v;
      ay += Math.sin(o.cap) * o.v;
    }
    const n = b.membres.length;
    if (n > 1) {
      vx += (0.3 * ax) / (n - 1);
      vy += (0.3 * ay) / (n - 1);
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
      if (d < 0.06 * S) {
        // pile dessous : chacun part du côté de sa place dans le banc
        ex = p.place[0] + 0.01;
        ey = p.place[1] + 0.01;
        d = Math.hypot(ex, ey);
      }
      const k = 1 - Math.hypot(dx - ux * l, dy - uy * l) / (PORTEE_NAGEUR * S);
      const f = Math.pow(k, 0.6) * 2.4 * S;
      // un peu dans le sens du nageur : c'est ce qui ouvre l'éventail
      fx += (ex / d) * f + ux * f * 0.25;
      fy += (ey / d) * f + uy * f * 0.25;
      peur = Math.max(peur, k);
    }
    // devant la tortue ou la raie, on s'écarte poliment, sans avoir peur
    const vi = this.visiteuse;
    if (vi) {
      const dx = p.x - vi.x, dy = p.y - vi.y, d = Math.hypot(dx, dy) + 0.01, k = 1 - d / (0.95 * S);
      if (k > 0) {
        vx += (dx / d) * k * 1.8 * S;
        vy += (dy / d) * k * 1.8 * S;
      }
    }
    if (peur > 0.12 && p.peur < 0.1) {
      p.elan = 1;
      if (Math.random() < 0.12) this.lacher(p, e.L);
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
        if (Math.random() < 0.4) this.lacher(p, e.L);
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
    let but = vitesse * (p.panique > 0 ? 0.8 + 0.4 * p.elan : 0.5 + 0.85 * p.elan);
    but = Math.max(but, 0.06 * S) * (1 - 0.88 * enBoule);

    // il tourne la tête vers où il veut aller ; presque arrêté, il regarde autour de lui
    const cap0 = p.cap;
    const envie = vitesse > 0.14 * S ? Math.atan2(vy, vx) : p.cap + p.tourne * 6;
    const ecart = angle(envie - p.cap);
    const pas = rotation * dt * (1 - 0.8 * enBoule);
    p.cap = angle(p.cap + clamp(ecart * Math.min(1, 5 * dt), -pas, pas));
    but *= 0.45 + 0.55 * Math.max(0, Math.cos(ecart)); // on ralentit pour tourner
    p.v = lerp(p.v, but, 1 - Math.exp(-(but > p.v ? 7 : 2.2) * dt));
    p.x += Math.cos(p.cap) * p.v * dt;
    p.y += Math.sin(p.cap) * p.v * dt;
    if (enBoule > 0) {
      // en boule, il ne nage plus : le remous l'emporte
      p.x += fx * 0.22 * enBoule * dt;
      p.y += fy * 0.22 * enBoule * dt;
    }
    p.x = this.dansBassin(p.x);
    p.y = clamp(p.y, -2 * S, h + 2 * S);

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
      this.lacher(p, e.L);
    }
  }

  /** Le poisson-globe se gonfle d'un coup quand il a peur, reste en boule, puis se dégonfle en lâchant ses bulles. */
  private majGlobe(dt: number) {
    const p = this.globe;
    if (!p) return;
    this.calme -= dt;
    // un nageur ne l'impressionne pas à chaque passage ; le requin, toujours
    if (this.boule <= 0 && (p.panique > 0 || (p.peur > 0.45 && this.calme <= 0))) this.boule = rand(3, 4.5);
    else if (p.panique > 0) this.boule = Math.max(this.boule, 1.5);
    if (this.boule > 0) {
      this.boule -= dt;
      if (this.boule <= 0) {
        this.calme = rand(9, 20);
        for (let i = 0; i < 5; i++) this.lacher(p, ESPECES.globe.L);
      }
    }
    // un ressort : il dépasse un peu, puis se stabilise ; il se dégonfle plus mollement
    const cible = this.boule > 0 ? 1 : 0;
    if (cible) this.vGonfle += ((1 - this.gonfle) * 170 - this.vGonfle * 13) * dt;
    else this.vGonfle = -1.5 * this.gonfle;
    this.gonfle = clamp(this.gonfle + this.vGonfle * dt, 0, 1.3);
  }

  private lacher(p: Poisson, L: number) {
    if (this.bulles.length >= MAX_BULLES) return;
    const { S } = this.s!, l = PIVOT * L * S;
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
      for (const b of this.bancs) b.apparu = 1;
    }
    // au plus une planche accordée par image pendant le passage du jour à la nuit
    let faite = false;
    for (const p of this.planches.values()) if ((p.neuve || !faite || !this.anime) && p.accorder(eau)) faite = true;
    this.anime = false;

    this.visiteuse?.dessiner(ctx, eau, nuit);
    ctx.save();
    const m = ctx.getTransform();
    const ombre = 0.2 * (1 - 0.35 * nuit);
    for (const b of this.bancs) {
      ctx.globalAlpha = ombre * b.apparu;
      for (const p of b.membres) this.poser(ctx, m, b, p, true);
    }
    for (const b of this.bancs) {
      ctx.globalAlpha = b.apparu;
      for (const p of b.membres) this.poser(ctx, m, b, p, false);
    }

    if (nuit > 0.05) {
      // les écailles accrochent la lumière des projecteurs, un par mur en face de chaque ligne
      const w = 0.2 * S, h = 0.07 * S;
      for (const b of this.bancs) {
        for (const p of b.membres) {
          const d = Math.min(p.x - this.x0, this.x1 - p.x) / g.laneH;
          if (d > 1.8 || p.y < 0 || p.y > g.height) continue;
          const face = 0.5 + 0.5 * Math.cos(TAU * ((p.y - g.top) / g.laneH - 0.5));
          ctx.globalAlpha = clamp01(b.apparu * nuit * (1 - d / 1.8) * (0.3 + 0.7 * face) * (0.45 + 0.4 * Math.sin(p.phase)));
          placer(ctx, m, p.x, p.y, p.cap, 1, 1);
          ctx.drawImage(this.imgReflet, -0.35 * w, -h * (0.5 + 0.35 * p.flanc), w, h);
        }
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

  private poser(ctx: Contexte, m: DOMMatrix, b: Banc, p: Poisson, ombre: boolean) {
    const { g, S } = this.s!, marge = 0.3 * S;
    let planche = b.planche;
    if (!planche || p.y < -marge || p.y > g.height + marge) return;
    const signe = p.flanc < 0 ? -1 : 1;
    let long = p.taille, large = p.taille * signe * Math.max(FLANC_MIN, Math.abs(p.flanc));
    let k = Math.floor((p.phase / TAU) * PHASES) % PHASES;
    let r = clamp(Math.round(((p.virage * signe + 1) / 2) * (VIRAGES - 1)), 0, VIRAGES - 1);
    const gonfle = p === this.globe ? this.gonfle : 0, boule = gonfle > 0.3 ? this.planches.get("boule") : undefined;
    if (boule) {
      planche = boule;
      k = Math.floor((p.phase / TAU) * 4) % 4;
      r = 0;
      long = lerp(0.45, 1, gonfle);
      large = signe * lerp(0.4, 1, gonfle);
    } else large *= 1 + gonfle;
    if (ombre) {
      placer(ctx, m, p.x + 0.045 * S, p.y + 0.075 * S, p.cap, long, large);
      planche.dessinerOmbre(ctx, k, r);
    } else {
      placer(ctx, m, p.x, p.y, p.cap, long, large);
      planche.dessiner(ctx, k, r);
    }
  }
}

/** Pose le repère du dessin en (x, y), tourné et étiré, par-dessus celui de la page (m) : plus rapide que save et restore. */
function placer(ctx: Contexte, m: DOMMatrix, x: number, y: number, a: number, ex: number, ey: number) {
  const c = Math.cos(a), s = Math.sin(a);
  ctx.setTransform(
    (m.a * c + m.c * s) * ex, (m.b * c + m.d * s) * ex, (m.c * c - m.a * s) * ey, (m.d * c - m.b * s) * ey,
    m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f,
  );
}

// ---------- Le visiteur ----------

/**
 * Une tortue de mer ou une raie léopard, qui traverse l'écran de haut en bas (ou l'inverse) le long d'un mur.
 * Il n'y en a jamais qu'une : elle est peinte à chaque image dans son calque, puis teintée par l'eau d'un coup.
 */
class Visiteur {
  x = 0;
  y = 0;
  private cap = 0;
  private t = 0;
  private phase = rand(0, TAU);
  private cote: -1 | 1 = pick([-1, 1] as const);
  private vert: -1 | 1 = pick([-1, 1] as const);
  private duree = rand(17, 23); // s, la traversée
  private eloigne = rand(1.05, 1.5); // distance au mur, en S
  private onde = rand(0, TAU);
  private rentree = 0; // la tortue rentre dans sa carapace devant le requin
  private s!: Scene;
  private cv!: HTMLCanvasElement;
  private cx!: Contexte;
  private flou!: HTMLCanvasElement;
  private fx!: Contexte;
  private cote2 = 0; // côté du calque, en px
  private carapace: HTMLCanvasElement | null = null;

  constructor(private sorte: "tortue" | "raie", s: Scene) {
    this.preparer(s);
    this.y = this.vert === 1 ? -0.9 * s.S : s.g.height + 0.9 * s.S;
    this.x = this.chemin(this.y);
    this.cap = this.vert * (Math.PI / 2);
  }

  preparer(s: Scene) {
    this.s = s;
    this.cote2 = Math.ceil(1.9 * s.S);
    [this.cv, this.cx] = calque(this.cote2, this.cote2, s.dpr);
    this.cx.lineJoin = this.cx.lineCap = "round";
    const n = Math.max(12, Math.round(this.cote2 * 0.3));
    [this.flou, this.fx] = calque(n, n, 1);
    if (this.sorte === "tortue") {
      const L = 0.6 * s.S;
      const [cv, c] = calque(L * 1.2, L * 1.1, s.dpr);
      c.translate(L * 0.6, L * 0.55);
      c.lineJoin = c.lineCap = "round";
      peindreCarapace(c, L);
      this.carapace = cv;
    }
  }

  /** Le x de sa route à une hauteur donnée : elle ondule doucement le long du mur. */
  private chemin(y: number) {
    const { g, S } = this.s;
    const d = (this.eloigne + 0.28 * Math.sin((y / S) * 0.55 + this.onde)) * S;
    return this.cote < 0 ? g.wall + d : g.width - g.wall - d;
  }

  /** Faux quand elle est sortie de l'écran. */
  avancer(dt: number, corps: readonly Corps[]): boolean {
    const { g, S } = this.s;
    this.t += dt;
    let pres = 0;
    if (this.sorte === "tortue") {
      for (const c of corps) if (c.danger) pres = Math.max(pres, 1 - lisse(2.6, 3.4, Math.hypot(c.x - this.x, c.y - this.y) / S));
    }
    this.rentree = lerp(this.rentree, pres, 1 - Math.exp(-(pres > this.rentree ? 9 : 1.6) * dt));
    const allure = (g.height + 1.8 * S) / this.duree;
    // elle avance à chaque coup de nageoires, puis plane
    const coup = 1 + (this.sorte === "tortue" ? 0.4 : 0.15) * Math.sin(this.phase - 0.9);
    this.y += this.vert * allure * coup * (1 - 0.8 * this.rentree) * dt;
    this.x = this.chemin(this.y);
    const pente = this.chemin(this.y + this.vert * 0.2 * S) - this.x;
    this.cap = Math.atan2(this.vert * 0.2 * S, pente);
    this.phase += dt * TAU * (this.sorte === "tortue" ? 0.36 : 0.5) * (1 - this.rentree);
    return this.vert === 1 ? this.y < g.height + 0.95 * S : this.y > -0.95 * S;
  }

  dessiner(ctx: Contexte, eau: RGB, nuit: number) {
    const { S, dpr } = this.s, c = this.cx, w = this.cote2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, (w / 2) * dpr);
    c.rotate(this.cap + 0.5 * this.rentree * Math.sin(this.t * 1.3));
    if (this.sorte === "tortue") this.tortue(c, S);
    else this.raie(c, S);
    // l'eau par-dessus : elle passe plus profond que les nageurs
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = css(eau, 0.32);
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.globalCompositeOperation = "source-over";
    silhouetteFloue(this.fx, this.cv);
    ctx.save();
    ctx.globalAlpha = 0.2 * (1 - 0.35 * nuit);
    ctx.drawImage(this.flou, this.x - w / 2 + 0.07 * S, this.y - w / 2 + 0.12 * S, w, w);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.cv, this.x - w / 2, this.y - w / 2, w, w);
    ctx.restore();
  }

  // ---- la tortue ----

  private tortue(c: Contexte, S: number) {
    const L = 0.6 * S, r = 1 - this.rentree, phi = this.phase;
    // un « vol » : les grandes nageoires tirent vers l'arrière d'un coup, puis reviennent lentement en se repliant
    const u = 0.5 - 0.5 * Math.cos(phi + 0.5 * Math.sin(phi)); // 0 devant, 1 derrière
    const plie = 1 - 0.2 * bosse(Math.PI, TAU, ((phi % TAU) + TAU) % TAU);
    for (const sg of [-1, 1] as const) {
      this.patte(c, L * 0.27 * lerp(0.4, 1, r), sg * L * 0.27 * lerp(0.4, 1, r), sg * lerp(1.0, 2.15, u), L * 0.66 * plie * r, L * 0.2, sg);
      this.patte(c, -L * 0.38 * lerp(0.6, 1, r), sg * L * 0.17, sg * (2.55 + 0.22 * Math.sin(phi + 1 + sg * 0.6)), L * 0.32 * r, L * 0.15, sg);
    }
    // la tête, qui se balance un peu
    c.save();
    c.translate(L * lerp(0.2, 0.44, r), 0);
    c.rotate(0.1 * Math.sin(phi * 0.5));
    c.beginPath();
    boucle(c, [
      [-0.1 * L, -0.085 * L], [0.08 * L, -0.1 * L], [0.2 * L, -0.075 * L], [0.27 * L, 0], [0.2 * L, 0.075 * L],
      [0.08 * L, 0.1 * L], [-0.1 * L, 0.085 * L],
    ]);
    c.fillStyle = "#7d7a2c";
    c.fill();
    c.strokeStyle = "#e9dd9a";
    c.lineWidth = 0.022 * L;
    c.stroke();
    for (const [x, y, k] of [[0.04, -0.045, 0.036], [0.04, 0.045, 0.036], [0.11, 0, 0.034], [0.17, -0.03, 0.022], [0.17, 0.03, 0.022]]) {
      rond(c, x * L, y * L, k * L, "#4a4212");
    }
    for (const sg of [-1, 1]) rond(c, 0.135 * L, sg * 0.082 * L, 0.024 * L, NOIR);
    c.restore();
    // la petite queue
    polygone(c, [[-0.42 * L, -0.03 * L], [-0.6 * L * lerp(0.8, 1, r), 0], [-0.42 * L, 0.03 * L]], "#7d7a2c");
    c.drawImage(this.carapace!, -L * 0.6, -L * 0.55, L * 1.2, L * 1.1);
  }

  /** Une nageoire en aile, bordée de clair et couverte de grandes écailles ; a : son angle avec l'axe du corps. */
  private patte(c: Contexte, x: number, y: number, a: number, long: number, large: number, sg: 1 | -1) {
    if (long < 1) return;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(1, sg); // le bord d'attaque reste devant
    const p = (u: number, v: number): P2 => [u * long, v * large];
    c.beginPath();
    boucle(c, [p(-0.12, -0.3), p(0.3, -0.62), p(0.7, -0.38), p(1.04, 0.3), p(0.92, 0.42), p(0.6, 0.3), p(0.28, 0.42), p(-0.1, 0.34)]);
    c.fillStyle = "#7d7a2c";
    c.fill();
    c.strokeStyle = "#e9dd9a";
    c.lineWidth = 0.13 * large;
    c.stroke();
    const ecailles = [
      [0.14, -0.12, 0.2], [0.33, -0.2, 0.2], [0.34, 0.12, 0.14], [0.52, -0.14, 0.17], [0.54, 0.1, 0.11], [0.7, 0, 0.14], [0.85, 0.18, 0.1],
    ];
    for (const [u, v, k] of ecailles) {
      const q = p(u, v);
      rond(c, q[0], q[1], k * large, "#4a4212");
    }
    c.restore();
  }

  // ---- la raie ----

  /** Un point de l'aile : f du corps (0) au bout (1), t du bord avant (0) au bord arrière (1). */
  private aile(sg: number, f: number, t: number, W: number): P2 {
    const avant = lerp(0.3, -0.14, Math.pow(f, 1.3)), arriere = lerp(-0.34, -0.17, Math.pow(f, 0.65));
    const z = this.battement(f, t);
    // l'aile levée ou baissée paraît plus courte, et son bout traîne
    const ext = f * (1 - 0.13 * z * z * f);
    return [(lerp(avant, arriere, t) - 0.045 * f * f * this.battement(f, 0.5)) * W, sg * (0.07 + 0.43 * ext) * W];
  }

  /** Hauteur de l'aile (-1 à 1) : une onde qui court du corps vers le bout, et de l'avant vers l'arrière. */
  private battement(f: number, t: number) {
    return Math.pow(f, 1.2) * Math.sin(this.phase - 1.5 * f - 1.1 * t);
  }

  private raie(c: Contexte, S: number) {
    const W = 1.12 * S;
    const dos: RGB = [44, 58, 104], clair: RGB = [96, 122, 178], sombre: RGB = [20, 28, 60];
    // la queue, un long fouet qui suit
    c.beginPath();
    c.moveTo(-0.32 * W, 0);
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      c.lineTo(-0.32 * W - k * 0.46 * W, 0.045 * W * k * Math.sin(this.phase * 0.7 - 2.6 * k));
    }
    c.strokeStyle = css(sombre);
    c.lineWidth = 0.02 * W;
    c.stroke();
    // les petites nageoires de l'arrière
    for (const sg of [-1, 1]) polygone(c, [[-0.26 * W, sg * 0.02 * W], [-0.42 * W, sg * 0.09 * W], [-0.4 * W, sg * 0.02 * W]], css(sombre));
    // les ailes, par tranches : chacune prend la lumière selon sa pente
    const n = 9;
    for (const sg of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = Math.min(1, (i + 1.12) / n), fm = (i + 0.5) / n;
        const pente = this.battement(Math.min(1, fm + 0.08), 0.4) - this.battement(Math.max(0, fm - 0.08), 0.4);
        const k = clamp(pente * 1.5 * -sg, -1, 1); // la lumière vient d'en haut à gauche
        const a = this.aile(sg, f0, 0, W), b = this.aile(sg, f1, 0, W), d = this.aile(sg, f1, 1, W), e = this.aile(sg, f0, 1, W);
        polygone(c, [a, b, d, e], css(k > 0 ? melange(dos, clair, 0.6 * k) : melange(dos, sombre, -0.75 * k)));
      }
      // le liseré clair du bord arrière
      c.beginPath();
      for (let i = 0; i <= 8; i++) {
        const p = this.aile(sg, i / 8, 1, W);
        if (i) c.lineTo(p[0], p[1]);
        else c.moveTo(p[0], p[1]);
      }
      c.strokeStyle = "rgba(226, 238, 250, 0.8)";
      c.lineWidth = 0.012 * W;
      c.stroke();
    }
    // le corps et la tête, au museau en bec
    c.beginPath();
    boucle(c, [
      [0.47 * W, 0], [0.42 * W, 0.05 * W], [0.3 * W, 0.085 * W], [0.08 * W, 0.115 * W], [-0.2 * W, 0.075 * W], [-0.38 * W, 0],
      [-0.2 * W, -0.075 * W], [0.08 * W, -0.115 * W], [0.3 * W, -0.085 * W], [0.42 * W, -0.05 * W],
    ]);
    c.fillStyle = css(dos);
    c.fill();
    c.beginPath();
    c.ellipse(0.06 * W, -0.02 * W, 0.2 * W, 0.045 * W, 0, 0, TAU);
    c.fillStyle = css(clair, 0.35);
    c.fill();
    // les taches blanches, qui suivent les ailes
    c.fillStyle = "rgba(240, 247, 255, 0.92)";
    for (const [f, t, k] of TACHES_RAIE) {
      for (const sg of [-1, 1]) {
        const p = this.aile(sg, f, t, W);
        c.beginPath();
        c.arc(p[0], p[1], k * W, 0, TAU);
        c.fill();
      }
    }
    for (const [x, k] of [[0.16, 0.013], [0.02, 0.014], [-0.12, 0.014], [-0.24, 0.011]]) rond(c, x * W, 0, k * W, "rgba(240, 247, 255, 0.92)");
    for (const sg of [-1, 1]) {
      rond(c, 0.315 * W, sg * 0.083 * W, 0.022 * W, css(sombre));
      rond(c, 0.32 * W, sg * 0.09 * W, 0.009 * W, BLANC);
    }
  }
}

const TACHES_RAIE: [number, number, number][] = [
  [0.02, 0.3, 0.014], [0.04, 0.58, 0.015], [0.02, 0.84, 0.013], [0.18, 0.24, 0.013], [0.2, 0.5, 0.016], [0.2, 0.78, 0.015],
  [0.36, 0.34, 0.014], [0.37, 0.62, 0.015], [0.36, 0.87, 0.012], [0.53, 0.42, 0.013], [0.54, 0.74, 0.013], [0.7, 0.5, 0.011], [0.84, 0.55, 0.009],
];

/** La carapace vue du dessus : une goutte brune, cinq écailles au milieu, quatre de chaque côté, et l'ourlet du bord. */
function peindreCarapace(c: Contexte, L: number) {
  const bord = (k: number): P2[] =>
    [
      [0.5, 0], [0.46, 0.17], [0.32, 0.32], [0.1, 0.39], [-0.14, 0.355], [-0.34, 0.23], [-0.47, 0.08], [-0.52, 0],
      [-0.47, -0.08], [-0.34, -0.23], [-0.14, -0.355], [0.1, -0.39], [0.32, -0.32], [0.46, -0.17],
    ].map(
      ([x, y]) => [x * k * L, y * k * L] as P2,
    );
  const forme = new Path2D();
  boucle(forme, bord(1.03));
  c.fillStyle = "#5d3d12";
  c.fill(forme);
  c.strokeStyle = "#ecd98c";
  c.lineWidth = 0.028 * L;
  c.stroke(forme);
  c.save();
  c.clip(forme);
  // l'ourlet : de petites écailles tout autour
  c.strokeStyle = "rgba(236, 217, 140, 0.75)";
  c.lineWidth = 0.014 * L;
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) / 22) * TAU;
    c.beginPath();
    c.moveTo(Math.cos(a) * 0.38 * L, Math.sin(a) * 0.29 * L);
    c.lineTo(Math.cos(a) * 0.6 * L, Math.sin(a) * 0.46 * L);
    c.stroke();
  }
  c.beginPath();
  boucle(c, bord(0.86));
  c.fillStyle = "#ecc45a";
  c.fill();
  const ecaille = (pts: P2[]) => {
    let mx = 0, my = 0;
    for (const p of pts) {
      mx += p[0] / pts.length;
      my += p[1] / pts.length;
    }
    const vers = (k: number) => pts.map(([x, y]) => [lerp(mx, x, k) * L, lerp(my, y, k) * L] as P2);
    polygone(c, vers(0.9), "#7d3f06");
    polygone(c, vers(0.66), "#b9650c");
    // les rayons clairs de l'écaille
    c.strokeStyle = "rgba(244, 196, 92, 0.75)";
    c.lineWidth = 0.013 * L;
    for (const p of vers(0.72)) {
      c.beginPath();
      c.moveTo(mx * L, my * L);
      c.lineTo(p[0], p[1]);
      c.stroke();
    }
  };
  const xs = [0.42, 0.25, 0.08, -0.09, -0.25, -0.41]; // limites des écailles du milieu
  const large = [0.07, 0.1, 0.115, 0.105, 0.085, 0.05];
  for (let i = 0; i < 5; i++) {
    const xm = (xs[i] + xs[i + 1]) / 2, lm = Math.max(large[i], large[i + 1]) + 0.025;
    ecaille([[xs[i], -large[i]], [xs[i], large[i]], [xm, lm], [xs[i + 1], large[i + 1]], [xs[i + 1], -large[i + 1]], [xm, -lm]]);
  }
  const dehors: P2[] = [[0.42, 0.13], [0.27, 0.27], [0.06, 0.335], [-0.14, 0.3], [-0.33, 0.18]];
  for (const sg of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x0 = (xs[i] + xs[i + 1]) / 2, x1 = (xs[i + 1] + xs[i + 2]) / 2;
      const l0 = Math.max(large[i], large[i + 1]) + 0.025, l1 = Math.max(large[i + 1], large[i + 2]) + 0.025;
      const a = dehors[i], b = dehors[i + 1];
      ecaille([[x0, sg * l0], [xs[i + 1], sg * large[i + 1]], [x1, sg * l1], [b[0], sg * b[1]], [a[0], sg * a[1]]]);
    }
  }
  // le jour qui glisse sur le bombé
  c.beginPath();
  c.ellipse(0.08 * L, -0.12 * L, 0.3 * L, 0.13 * L, 0.1, 0, TAU);
  c.fillStyle = "rgba(255, 246, 214, 0.18)";
  c.fill();
  c.restore();
}
