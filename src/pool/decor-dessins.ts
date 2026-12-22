// Les dessins du décor de saison (voir decor.ts) : objets posés sur la plage, parasols et branches, bouées, flocons, feuilles, oiseaux…
// Tout est vu du dessus et dessiné en mètres autour du centre de la chose, un peu plus grand que nature pour se lire en petit ;
// ce qui a un visage (citrouille, bonhomme de neige) est vu à peine de biais, sinon on ne le reconnaîtrait pas.
// Chaque dessin est fait une fois, à la préparation : les ombres floues et les dégradés ne coûtent rien ensuite.

import type { Cote } from "./plage";
import { TAU, lerp, type P2 } from "./scene";

type Ctx = CanvasRenderingContext2D;

export type Pose =
  | "sapin" | "cadeaux" | "canne"
  | "bonhomme" | "luge" | "skis" | "boules" | "sapinNu"
  | "tulipes" | "jonquilles" | "jardiniere" | "panier" | "arrosoir"
  | "chateau" | "glaciere" | "serviette"
  | "tas" | "champignons" | "parapluie" | "herisson" | "courges"
  | "citrouille" | "citrouilles" | "chaudron" | "chapeau";
/** Plus haut que les gens : dessiné par-dessus eux. */
export type Haut = "parasol" | "palmier" | "branche" | "toile";
export type Sorte = Pose | Haut;

/** Un élément du décor, posé à côté du plot de la ligne k (ou accroché au bord de l'écran, pour les branches et les toiles). */
export interface Element {
  sorte: Sorte;
  cote: Cote;
  k: number;
  u: number; // le long du mur, depuis le milieu de la ligne (m), du côté du matériel
  v: number; // distance au bord de l'eau (m)
  ang: number;
  graine: number; // le même tirage donne le même dessin
  variante: number;
}

/** De quoi dessiner : le contexte (en mètres), un tirage au hasard qui se répète, et les pixels du canvas par mètre (pour les ombres). */
export interface Pinceau {
  c: Ctx;
  h: () => number;
  px: number;
}

/** Un tirage au hasard qui se répète (mulberry32). */
export function alea(graine: number) {
  let a = graine | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const entre = (h: () => number, a: number, b: number) => a + h() * (b - a);
export const choix = <T,>(h: () => number, a: readonly T[]) => a[Math.floor(h() * a.length)];


export const FEUILLES = ["#d8431c", "#ea7a24", "#f2ae30", "#b72d1d", "#cf8a26", "#94552a"];
export const FEUILLES_HALLOWEEN = ["#c2561d", "#8f3f1c", "#d08a2e", "#6f4326"];
export const ROSES = ["#ffd7e5", "#ffc2d8", "#fbaecb", "#fff0f5"];
export const AMPOULES = ["#ff4d4d", "#ffd257", "#3ddc7d", "#58b4ff", "#fff0c9"];

// ---------- Outils de dessin ----------

const PLEIN = "transparent";
/** Ombre portée d'un objet haut de « haut » mètres ; 0 : plus d'ombre. */
export function ombre(p: Pinceau, haut: number, force = 0.32) {
  const { c, px } = p;
  c.shadowColor = haut ? `rgba(4, 34, 54, ${force})` : PLEIN;
  c.shadowBlur = haut * 0.9 * px;
  c.shadowOffsetX = haut * 0.6 * px;
  c.shadowOffsetY = haut * 0.85 * px;
}

export function rond(c: Ctx, x: number, y: number, r: number, couleur?: string | CanvasGradient) {
  if (couleur) c.fillStyle = couleur;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

export function ovale(c: Ctx, x: number, y: number, rx: number, ry: number, ang: number, couleur?: string | CanvasGradient) {
  if (couleur) c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, ang, 0, TAU);
  c.fill();
}

/** Une boule éclairée d'en haut à gauche. */
export function boule(c: Ctx, x: number, y: number, r: number, clair: string, fonce: string) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, clair);
  g.addColorStop(1, fonce);
  rond(c, x, y, r, g);
}

/** Courbe fermée et douce qui passe près des points. */
function douce(c: Ctx, pts: P2[]) {
  const n = pts.length;
  c.beginPath();
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

/** Une tache aux bords irréguliers. */
export function tache(c: Ctx, h: () => number, x: number, y: number, rx: number, ry: number, irregulier = 0.25, n = 11) {
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 1 + (h() - 0.5) * 2 * irregulier;
    pts.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]);
  }
  douce(c, pts);
}

function etoile(c: Ctx, x: number, y: number, n: number, r1: number, r2: number, ang = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < 2 * n; i++) {
    const a = ang + (i * Math.PI) / n, r = i % 2 ? r2 : r1;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

export function trait(c: Ctx, couleur: string, l: number, ...pts: P2[]) {
  c.strokeStyle = couleur;
  c.lineWidth = l;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

// moitié droite d'une feuille d'érable, de la pointe (0, 1) à la tige
const ERABLE: P2[] = [
  [0, 1], [0.12, 0.72], [0.27, 0.8], [0.2, 0.36], [0.44, 0.58], [0.5, 0.45], [0.78, 0.5],
  [0.68, 0.28], [0.8, 0.18], [0.38, -0.14], [0.44, -0.32], [0.05, -0.24],
];

/** Contour d'une feuille de longueur l, tige vers le bas ; 0 : érable, 1 : chêne, 2 : hêtre. */
function contourFeuille(c: Ctx, forme: number, l: number) {
  c.beginPath();
  if (forme === 0) {
    const k = l * 0.62;
    for (const [x, y] of ERABLE) c.lineTo(x * k, -y * k + 0.2 * k);
    for (let i = ERABLE.length - 1; i > 0; i--) c.lineTo(-ERABLE[i][0] * k, -ERABLE[i][1] * k + 0.2 * k);
  } else {
    const n = 22;
    for (const s of [1, -1]) {
      for (let i = 0; i <= n; i++) {
        const t = s > 0 ? i / n : 1 - i / n;
        const large = Math.sin(Math.PI * Math.pow(t, 0.8)) * (forme === 1 ? 0.3 * (0.72 + 0.28 * Math.cos(t * TAU * 3.5)) : 0.27);
        c.lineTo(s * large * l, (t - 0.55) * l * 0.95);
      }
    }
  }
  c.closePath();
}

export function feuille(c: Ctx, forme: number, l: number, couleur: string) {
  c.lineCap = c.lineJoin = "round";
  trait(c, "#7a4a22", l * 0.045, [0, 0.25 * l], [0.05 * l, 0.56 * l]);
  c.fillStyle = couleur;
  contourFeuille(c, forme, l);
  c.fill();
  // les nervures
  const v = "rgba(80, 24, 6, 0.34)";
  trait(c, v, l * 0.035, [0, 0.36 * l], [0, -0.4 * l]);
  if (forme === 0) {
    trait(c, v, l * 0.03, [0.36 * l, -0.12 * l], [0, 0.24 * l], [-0.36 * l, -0.12 * l]);
  } else {
    for (const y of [-0.15, 0.03, 0.2]) trait(c, v, l * 0.025, [0.17 * l, (y - 0.12) * l], [0, y * l], [-0.17 * l, (y - 0.12) * l]);
  }
}

/** Fleur de cerisier. */
export function fleur(c: Ctx, x: number, y: number, r: number, ang: number, couleur: string) {
  c.fillStyle = couleur;
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = ang + (i * TAU) / 5;
    c.moveTo(x, y);
    c.ellipse(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.5, r * 0.37, a, 0, TAU);
  }
  c.fill();
  rond(c, x, y, r * 0.24, "#e0628f");
}

/** Une longue feuille de tulipe. */
export function lance(c: Ctx, x: number, y: number, a: number, l: number, w: number, couleur: string) {
  const ux = Math.cos(a), uy = Math.sin(a);
  c.fillStyle = couleur;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + ux * l * 0.5 - uy * w, y + uy * l * 0.5 + ux * w, x + ux * l, y + uy * l);
  c.quadraticCurveTo(x + ux * l * 0.5 + uy * w, y + uy * l * 0.5 - ux * w, x, y);
  c.fill();
}

function tulipe(p: Pinceau, x: number, y: number, r: number, [clair, fonce]: readonly [string, string]) {
  const { c, h } = p, a0 = h() * TAU;
  ombre(p, 0.04);
  rond(c, x, y, r * 0.8, fonce);
  ombre(p, 0);
  for (let i = 0; i < 6; i++) {
    const a = a0 + ((i % 3) * TAU) / 3 + (i > 2 ? Math.PI / 3 : 0);
    ovale(c, x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46, r * 0.5, r * 0.42, a, i > 2 ? clair : fonce);
  }
  rond(c, x, y, r * 0.26, "rgba(60, 10, 30, 0.55)");
  rond(c, x, y, r * 0.12, "#ffe27a");
}

function jonquille(p: Pinceau, x: number, y: number, r: number) {
  const { c, h } = p, a0 = h() * TAU;
  ombre(p, 0.04);
  c.fillStyle = "#ffdf3a";
  etoile(c, x, y, 6, r * 1.05, r * 0.5, a0);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#fff08a";
  etoile(c, x, y, 6, r * 0.85, r * 0.3, a0);
  c.fill();
  rond(c, x, y, r * 0.42, "#f7931e");
  rond(c, x, y, r * 0.24, "#c65d0a");
}

const TULIPES = [["#ff5d6c", "#d42a45"], ["#ffcf3f", "#e79c12"], ["#ff8fc4", "#e0539a"], ["#b57bea", "#7d42c0"], ["#ffffff", "#e3d5dd"]] as const;

function pot(p: Pinceau, r: number) {
  const { c } = p;
  ombre(p, 0.12);
  rond(c, 0, 0, r, "#b9562f");
  ombre(p, 0);
  rond(c, 0, 0, r * 0.93, "#d87446");
  rond(c, 0, 0, r * 0.8, "#4a2f22");
}

// ---------- Les objets posés (en mètres, autour de leur centre) ----------

/** Les branches d'un sapin vu du dessus : des étages en étoile, de plus en plus petits et clairs. */
function branchesSapin(p: Pinceau, R: number, neige: number) {
  const { c, h } = p;
  const tons = ["#0c3a26", "#13502f", "#1c683b", "#2a8049", "#3f9a5b"];
  for (let e = 0; e < tons.length; e++) {
    const r = R * (1 - e * 0.185), n = 13 - e, a0 = h() * TAU;
    const pointes: number[] = [];
    ombre(p, e ? 0.05 : 0.2, e ? 0.4 : 0.34);
    c.fillStyle = tons[e];
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + (h() - 0.5) * 0.35) / n) * TAU, rp = r * entre(h, 0.9, 1.04), d = (0.5 / n) * TAU;
      pointes.push(a, rp);
      c.lineTo(Math.cos(a - d) * r * 0.66, Math.sin(a - d) * r * 0.66);
      c.quadraticCurveTo(Math.cos(a - d * 0.55) * rp * 0.95, Math.sin(a - d * 0.55) * rp * 0.95, Math.cos(a) * rp, Math.sin(a) * rp);
      c.quadraticCurveTo(Math.cos(a + d * 0.55) * rp * 0.95, Math.sin(a + d * 0.55) * rp * 0.95, Math.cos(a + d) * r * 0.66, Math.sin(a + d) * r * 0.66);
    }
    c.closePath();
    c.fill();
    ombre(p, 0);
    c.lineCap = "round";
    for (let i = 0; i < pointes.length; i += 2) {
      const a = pointes[i], rp = pointes[i + 1], x = Math.cos(a), y = Math.sin(a);
      trait(c, "rgba(160, 220, 160, 0.28)", R * 0.022, [x * r * 0.25, y * r * 0.25], [x * rp * 0.9, y * rp * 0.9]);
      if (h() < neige) trait(c, "rgba(255, 255, 255, 0.92)", R * 0.075, [x * rp * 0.74, y * rp * 0.74], [x * rp * 0.9, y * rp * 0.9]);
    }
  }
}

export const R_SAPIN = 0.62;
/** Les ampoules d'un sapin, le long d'une spirale : position et couleur. */
export function ampoulesSapin(graine: number): [number, number, number][] {
  const h = alea(graine + 7), a0 = h() * TAU, pts: [number, number, number][] = [];
  for (let i = 0; i < 17; i++) {
    const t = i / 16, a = a0 + Math.sqrt(t) * TAU * 2.6, r = R_SAPIN * lerp(0.24, 0.86, t);
    pts.push([Math.cos(a) * r, Math.sin(a) * r, i % 4]);
  }
  return pts;
}

function sapin(p: Pinceau, e: Element) {
  const { c } = p;
  branchesSapin(p, R_SAPIN, 0.35);
  // la guirlande dorée, puis les boules
  const boules = ampoulesSapin(e.graine);
  c.strokeStyle = "rgba(255, 214, 110, 0.85)";
  c.lineWidth = 0.02;
  c.setLineDash([0.03, 0.022]);
  c.beginPath();
  for (const [x, y] of boules) c.lineTo(x, y);
  c.stroke();
  c.setLineDash([]);
  const couleurs = [["#ff7a72", "#c2121f"], ["#ffe48a", "#d99a12"], ["#ff7a72", "#c2121f"], ["#a9dcff", "#2f7fd6"]];
  for (const [x, y, n] of boules) boule(c, x, y, 0.052, couleurs[n][0], couleurs[n][1]);
  // l'étoile, tout en haut
  ombre(p, 0.05, 0.5);
  c.fillStyle = "#f7b51c";
  etoile(c, 0, 0, 5, 0.17, 0.075);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#ffe58a";
  etoile(c, 0, 0, 5, 0.11, 0.045);
  c.fill();
}

function sapinNu(p: Pinceau) {
  branchesSapin(p, 0.58, 0.95);
  boule(p.c, 0, 0, 0.09, "#ffffff", "#dbe8f1");
}

function cadeau(p: Pinceau, x: number, y: number, w: number, l: number, ang: number, papier: string, ruban: string, motif: number) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  ombre(p, 0.13);
  c.fillStyle = papier;
  c.beginPath();
  c.roundRect(-w / 2, -l / 2, w, l, 0.025);
  c.fill();
  ombre(p, 0);
  c.save();
  c.clip();
  c.fillStyle = "rgba(255, 255, 255, 0.4)";
  if (motif === 1) for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) rond(c, i * 0.085 + (j % 2) * 0.042, j * 0.075, 0.016);
  if (motif === 2) for (let i = -6; i < 7; i++) c.fillRect(i * 0.09, -l, 0.035, 2 * l);
  c.fillStyle = ruban;
  c.fillRect(-0.034, -l / 2, 0.068, l);
  c.fillRect(-w / 2, -0.034, w, 0.068);
  c.fillStyle = "rgba(255, 255, 255, 0.22)";
  c.fillRect(-w / 2, -l / 2, w, 0.03);
  c.fillRect(-w / 2, -l / 2, 0.03, l);
  c.restore();
  // le nœud
  ombre(p, 0.03);
  c.fillStyle = ruban;
  c.beginPath();
  for (const a of [0.45, Math.PI - 0.45, Math.PI + 0.45, -0.45]) {
    c.moveTo(0, 0);
    c.ellipse(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.075, 0.04, a, 0, TAU);
  }
  c.fill();
  ombre(p, 0);
  rond(c, 0, 0, 0.032, "rgba(0, 0, 0, 0.22)");
  c.restore();
}

function cadeaux(p: Pinceau, e: Element) {
  const jeux = [
    [["#d22d3a", "#ffd76a"], ["#1f8a4d", "#ffffff"], ["#2f6fd6", "#ffe9a8"]],
    [["#1f8a4d", "#ff5b5b"], ["#f4f1ea", "#d22d3a"], ["#e0a21d", "#a3141f"]],
    [["#6c3fb0", "#ffd76a"], ["#d22d3a", "#ffffff"], ["#17766f", "#ffe9a8"]],
  ][e.variante % 3];
  const { h } = p, m = Math.floor(h() * 3);
  cadeau(p, 0.12, -0.26, 0.52, 0.46, entre(h, -0.2, 0.2), jeux[0][0], jeux[0][1], m);
  cadeau(p, -0.14, 0.2, 0.42, 0.36, entre(h, -0.5, -0.1), jeux[1][0], jeux[1][1], (m + 1) % 3);
  cadeau(p, 0.27, 0.22, 0.28, 0.28, entre(h, 0.2, 0.6), jeux[2][0], jeux[2][1], (m + 2) % 3);
}

function canne(p: Pinceau) {
  const { c } = p;
  c.lineCap = "round";
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.rotate(0.5);
    const chemin = () => {
      c.beginPath();
      c.moveTo(0, 0.52);
      c.lineTo(0, -0.24);
      c.arc(0.145, -0.24, 0.145, Math.PI, TAU);
      c.lineTo(0.29, -0.16);
    };
    ombre(p, 0.05);
    c.strokeStyle = "#fdfdfd";
    c.lineWidth = 0.12;
    chemin();
    c.stroke();
    ombre(p, 0);
    c.lineCap = "butt";
    c.strokeStyle = "#dc2436";
    c.setLineDash([0.075, 0.085]);
    chemin();
    c.stroke();
    c.setLineDash([]);
    c.lineCap = "round";
    c.strokeStyle = "rgba(255, 255, 255, 0.55)";
    c.lineWidth = 0.022;
    c.translate(-0.028, 0);
    chemin();
    c.stroke();
    c.restore();
  }
  // le nœud et deux feuilles de houx
  for (const a of [2.2, 0.94]) lance(c, 0, 0.09, a, 0.3, 0.1, "#1f7a45");
  ombre(p, 0.04);
  c.fillStyle = "#1f8a4d";
  c.beginPath();
  for (const a of [0.3, Math.PI - 0.3]) {
    c.moveTo(0, 0.06);
    c.ellipse(Math.cos(a) * 0.12, 0.06 - Math.sin(a) * 0.1, 0.13, 0.065, -a, 0, TAU);
  }
  c.fill();
  ombre(p, 0);
  rond(c, 0, 0.06, 0.05, "#ffd76a");
}

function bonhomme(p: Pinceau, e: Element) {
  const { c, h } = p;
  const [echarpe, bande] = [["#d8303c", "#ffffff"], ["#2766c9", "#ffd257"], ["#1f8a4d", "#ffffff"]][e.variante % 3];
  c.lineCap = "round";
  // le corps, le buste (et ses bras en branches), puis la tête : trois boules, la plus petite vers le haut
  ombre(p, 0.14);
  boule(c, 0, 0.2, 0.4, "#ffffff", "#c4d8e6");
  ombre(p, 0);
  for (const s of [-1, 1]) {
    trait(c, "#6a4526", 0.036, [s * 0.2, -0.03], [s * 0.42, -0.14], [s * 0.54, -0.1]);
    trait(c, "#6a4526", 0.028, [s * 0.42, -0.14], [s * 0.5, -0.24]);
  }
  ombre(p, 0.05, 0.28);
  boule(c, 0, -0.02, 0.29, "#ffffff", "#cddfeb");
  ombre(p, 0);
  for (const y of [0.13, 0.26, 0.4]) rond(c, 0, y, 0.03, "#26323c");
  ombre(p, 0.05, 0.28);
  // l'écharpe
  c.fillStyle = echarpe;
  c.beginPath();
  c.roundRect(-0.24, -0.16, 0.48, 0.13, 0.06);
  c.roundRect(0.06, -0.1, 0.12, 0.34, 0.03);
  c.fill();
  ombre(p, 0);
  c.fillStyle = bande;
  for (const y of [0.07, 0.16]) c.fillRect(0.06, y, 0.12, 0.035);
  for (const x of [-0.17, -0.06, 0.05]) c.fillRect(x, -0.16, 0.035, 0.13);
  ombre(p, 0.05, 0.28);
  boule(c, 0, -0.3, 0.215, "#ffffff", "#d3e3ee");
  // le chapeau
  c.fillStyle = "#1f2831";
  c.beginPath();
  c.ellipse(0, -0.43, 0.235, 0.075, 0, 0, TAU);
  c.fill();
  ombre(p, 0);
  c.beginPath();
  c.roundRect(-0.145, -0.66, 0.29, 0.25, 0.04);
  c.fill();
  c.fillStyle = echarpe;
  c.fillRect(-0.145, -0.5, 0.29, 0.06);
  ovale(c, 0, -0.645, 0.13, 0.035, 0, "#35424e");
  // les yeux, la carotte et le sourire
  for (const s of [-1, 1]) rond(c, s * 0.08, -0.315, 0.029, "#1b242c");
  for (let i = -2; i < 3; i++) rond(c, i * 0.048, -0.17 - Math.abs(i) * 0.014, 0.014, "#1b242c");
  c.fillStyle = "#f0801e";
  c.beginPath();
  c.moveTo(-0.01, -0.285);
  c.lineTo(-0.01, -0.225);
  c.lineTo(0.17 * (h() < 0.5 ? 1 : -1), -0.235);
  c.fill();
}

function luge(p: Pinceau, e: Element) {
  const { c } = p;
  c.rotate(e.ang);
  c.lineCap = "round";
  // la corde
  c.strokeStyle = "#c23a3a";
  c.lineWidth = 0.022;
  c.beginPath();
  c.moveTo(-0.14, -0.5);
  c.bezierCurveTo(-0.3, -0.78, 0.36, -0.74, 0.14, -0.5);
  c.stroke();
  // les patins, recourbés à l'avant
  ombre(p, 0.1);
  for (const s of [-1, 1]) {
    c.strokeStyle = "#7c4a22";
    c.lineWidth = 0.055;
    c.beginPath();
    c.moveTo(s * 0.18, 0.52);
    c.lineTo(s * 0.18, -0.38);
    c.quadraticCurveTo(s * 0.18, -0.54, s * 0.07, -0.55);
    c.stroke();
  }
  // les lattes
  for (let i = 0; i < 4; i++) {
    c.fillStyle = ["#d99a55", "#e2a862", "#d59350", "#dfa35c"][i];
    c.beginPath();
    c.roundRect(-0.235 + i * 0.12, -0.36, 0.105, 0.82, 0.03);
    c.fill();
  }
  ombre(p, 0);
  c.fillStyle = "#c22f38";
  for (const y of [-0.27, 0.3]) c.fillRect(-0.25, y, 0.5, 0.075);
  c.fillStyle = "rgba(255, 255, 255, 0.95)";
  tache(c, p.h, -0.08, 0.1, 0.13, 0.09);
  c.fill();
}

function skis(p: Pinceau, e: Element) {
  const { c } = p;
  const [ski, trace] = [["#1f6fd6", "#ffd257"], ["#e0323f", "#ffffff"], ["#17a07a", "#10333c"]][e.variante % 3];
  c.rotate(e.ang * 0.5);
  c.lineCap = "round";
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 0.12, s * 0.03);
    c.rotate(s * 0.04);
    ombre(p, 0.05);
    c.fillStyle = ski;
    c.beginPath();
    c.moveTo(-0.055, 0.56);
    c.quadraticCurveTo(-0.045, 0.1, -0.062, -0.44);
    c.quadraticCurveTo(-0.05, -0.6, 0, -0.63);
    c.quadraticCurveTo(0.05, -0.6, 0.062, -0.44);
    c.quadraticCurveTo(0.045, 0.1, 0.055, 0.56);
    c.closePath();
    c.fill();
    ombre(p, 0);
    trait(c, trace, 0.024, [0, -0.5], [0, -0.17]);
    trait(c, trace, 0.024, [0, 0.27], [0, 0.48]);
    c.fillStyle = "#26323c";
    c.beginPath();
    c.roundRect(-0.052, -0.11, 0.104, 0.32, 0.025);
    c.fill();
    c.fillStyle = "#93a4af";
    c.fillRect(-0.036, -0.09, 0.072, 0.07);
    c.fillRect(-0.036, 0.12, 0.072, 0.06);
    c.restore();
    // le bâton
    ombre(p, 0.03);
    trait(c, "#4a5964", 0.026, [s * 0.32, 0.5], [s * 0.38, -0.42]);
    ombre(p, 0);
    trait(c, "#141c23", 0.05, [s * 0.32, 0.5], [s * 0.327, 0.38]);
    c.strokeStyle = ski;
    c.lineWidth = 0.022;
    c.beginPath();
    c.arc(s * 0.374, -0.33, 0.052, 0, TAU);
    c.stroke();
  }
}

function boules(p: Pinceau) {
  const { c, h } = p;
  // une réserve de boules de neige, et la pelle
  c.lineCap = "round";
  c.save();
  c.translate(0.3, 0.02);
  c.rotate(0.12);
  ombre(p, 0.05);
  trait(c, "#c58a4a", 0.045, [0, -0.5], [0, 0.22]);
  trait(c, "#c58a4a", 0.045, [-0.07, -0.52], [0.07, -0.52]);
  c.fillStyle = "#e0323f";
  c.beginPath();
  c.roundRect(-0.14, 0.16, 0.28, 0.34, [0.03, 0.03, 0.07, 0.07]);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "rgba(255, 255, 255, 0.3)";
  c.fillRect(-0.1, 0.2, 0.035, 0.25);
  c.restore();
  const places: P2[] = [[-0.32, 0.22], [-0.13, 0.27], [0.04, 0.2], [-0.36, 0.02], [-0.17, 0.05], [0.0, 0.0], [-0.26, -0.15], [-0.08, -0.17]];
  for (const [x, y] of places) {
    ombre(p, 0.06, 0.26);
    boule(c, x + entre(h, -0.01, 0.01), y, 0.108, "#ffffff", "#bcd2e2");
  }
  for (const [x, y] of [[-0.24, 0.13], [-0.08, 0.11], [-0.18, -0.05]]) {
    ombre(p, 0.06, 0.3);
    boule(c, x, y, 0.108, "#ffffff", "#c9dbe8");
  }
  ombre(p, 0);
}

function tulipes(p: Pinceau, e: Element) {
  const { c, h } = p;
  pot(p, 0.34);
  for (let i = 0; i < 11; i++) lance(c, 0, 0, (i / 11) * TAU + h() * 0.4, entre(h, 0.36, 0.54), 0.12, choix(h, ["#3f9a4c", "#2e7d3e", "#59b45f"]));
  const teinte = TULIPES[e.variante % 4], autre = TULIPES[(e.variante + 1) % TULIPES.length];
  for (let i = 0; i < 8; i++) {
    const a = (i / 7) * TAU + 0.3, r = i === 7 ? 0 : 0.25;
    tulipe(p, Math.cos(a) * r, Math.sin(a) * r, 0.105, i % 3 === 1 ? autre : teinte);
  }
}

function jonquilles(p: Pinceau) {
  const { c, h } = p;
  pot(p, 0.32);
  for (let i = 0; i < 15; i++) lance(c, 0, 0, (i / 15) * TAU + h() * 0.3, entre(h, 0.36, 0.52), 0.05, choix(h, ["#4ba457", "#2e7d3e", "#6abf68"]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 7) * TAU, r = i === 7 ? 0 : 0.25;
    jonquille(p, Math.cos(a) * r, Math.sin(a) * r, 0.125);
  }
}

function jardiniere(p: Pinceau, e: Element) {
  const { c, h } = p;
  ombre(p, 0.12);
  c.fillStyle = "#8a5a33";
  c.beginPath();
  c.roundRect(-0.2, -0.56, 0.4, 1.12, 0.03);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#b98350";
  c.fillRect(-0.18, -0.54, 0.36, 1.08);
  c.fillStyle = "#4a2f22";
  c.fillRect(-0.145, -0.5, 0.29, 1);
  for (let i = 0; i < 26; i++) {
    lance(c, entre(h, -0.1, 0.1), entre(h, -0.46, 0.46), h() * TAU, entre(h, 0.16, 0.26), 0.07, choix(h, ["#3f9a4c", "#2e7d3e", "#59b45f"]));
  }
  for (let i = 0; i < 12; i++) {
    const x = (i % 2 ? 0.085 : -0.085) + entre(h, -0.02, 0.02), y = -0.45 + (i * 0.9) / 11;
    if ((i + e.variante) % 4 === 3) jonquille(p, x, y, 0.105);
    else tulipe(p, x, y, 0.092, TULIPES[(i >> 1) % TULIPES.length]);
  }
}

function oeuf(p: Pinceau, x: number, y: number, a: number, couleur: string, motif: number, r = 0.1) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  ombre(p, 0.03);
  ovale(c, 0, 0, r * 0.76, r, 0, couleur);
  ombre(p, 0);
  c.save();
  c.clip();
  if (motif === 0) {
    c.fillStyle = "rgba(255, 255, 255, 0.85)";
    c.fillRect(-r, -r * 0.42, 2 * r, r * 0.24);
    c.fillRect(-r, r * 0.16, 2 * r, r * 0.24);
  } else if (motif === 1) {
    for (const [dx, dy] of [[-0.35, -0.4], [0.3, -0.45], [0, 0], [-0.4, 0.4], [0.4, 0.35]]) rond(c, dx * r, dy * r, r * 0.17, "rgba(255, 255, 255, 0.9)");
  } else {
    trait(c, "#ffffff", r * 0.2, [-r, 0], [-r * 0.5, -r * 0.3], [0, 0], [r * 0.5, -r * 0.3], [r, 0]);
  }
  c.restore();
  ovale(c, -r * 0.26, -r * 0.42, r * 0.15, r * 0.24, 0.5, "rgba(255, 255, 255, 0.55)");
  c.restore();
}

function panier(p: Pinceau) {
  const { c, h } = p;
  ombre(p, 0.13);
  ovale(c, 0, 0, 0.36, 0.44, 0, "#8f5b2c");
  ombre(p, 0);
  // l'osier tressé
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU, x = Math.cos(a), y = Math.sin(a);
    trait(c, i % 2 ? "#c98d4f" : "#a86d38", 0.045, [x * 0.3, y * 0.38], [x * 0.35, y * 0.43]);
  }
  ovale(c, 0, 0, 0.29, 0.37, 0, "#6f9c3c");
  for (let i = 0; i < 40; i++) {
    const x = entre(h, -0.2, 0.2), y = entre(h, -0.28, 0.28), a = h() * TAU;
    trait(c, choix(h, ["#a5d16a", "#86b84e", "#c3e58c"]), 0.016, [x, y], [x + Math.cos(a) * 0.08, y + Math.sin(a) * 0.08]);
  }
  const couleurs = ["#ff8fb8", "#6cc5ee", "#ffd34d", "#a98be8", "#7bd49a", "#ff9e5e"];
  const places: P2[] = [[-0.12, -0.2], [0.11, -0.22], [-0.15, 0.03], [0.05, 0.0], [-0.08, 0.23], [0.14, 0.2]];
  places.forEach(([x, y], i) => oeuf(p, x, y, entre(h, -0.7, 0.7), couleurs[i], i % 3, 0.115));
  // l'anse
  c.lineCap = "butt";
  ombre(p, 0.12, 0.4);
  trait(c, "#a86d38", 0.055, [-0.37, 0.02], [0, 0.05], [0.37, 0.02]);
  ombre(p, 0);
  oeuf(p, 0.44, 0.38, 0.9, "#ff8fb8", 1, 0.105);
  oeuf(p, -0.4, 0.45, -0.5, "#6cc5ee", 2, 0.105);
}

function arrosoir(p: Pinceau, e: Element) {
  const { c } = p;
  const [clair, fonce] = [["#4fc3b5", "#1c8579"], ["#ffcf4a", "#c98f12"], ["#6fb3f2", "#2c6fc0"]][e.variante % 3];
  c.rotate(e.ang);
  c.lineCap = "round";
  ombre(p, 0.12);
  // l'anse derrière, le bec et sa pomme devant
  c.strokeStyle = fonce;
  c.lineWidth = 0.055;
  c.beginPath();
  c.arc(-0.06, 0.32, 0.13, -0.3, Math.PI + 0.3);
  c.stroke();
  c.fillStyle = fonce;
  c.beginPath();
  c.moveTo(-0.15, -0.1);
  c.lineTo(-0.09, -0.42);
  c.lineTo(-0.03, -0.42);
  c.lineTo(0.03, -0.1);
  c.fill();
  ovale(c, -0.06, -0.46, 0.13, 0.062, 0, clair);
  boule(c, -0.06, 0.08, 0.25, clair, fonce);
  ombre(p, 0);
  for (const x of [-0.14, -0.1, -0.06, -0.02, 0.02]) rond(c, x, -0.46 + (Math.abs(x + 0.06) > 0.05 ? 0.005 : -0.015), 0.012, "rgba(6, 48, 73, 0.6)");
  // l'ouverture, avec un peu d'eau
  c.fillStyle = "rgba(6, 48, 73, 0.75)";
  c.beginPath();
  c.arc(-0.06, 0.08, 0.18, -0.1, Math.PI + 0.1);
  c.fill();
  ovale(c, -0.05, 0.15, 0.11, 0.055, 0, "#8adcea");
  // quelques fleurs coupées à côté
  const { h } = p;
  for (const s of [0, 1, 2]) {
    trait(c, "#3f9a4c", 0.022, [0.36, 0.34], [0.3 + s * 0.07, 0.02]);
    tulipe(p, 0.3 + s * 0.07 + entre(h, -0.01, 0.01), -0.02 - (s % 2) * 0.07, 0.075, TULIPES[(e.variante + s) % 4]);
  }
}

function chateau(p: Pinceau) {
  const { c, h } = p;
  // le château de sable : un donjon, quatre tours et leurs créneaux
  const tour = (x: number, y: number, r: number) => {
    ombre(p, 0.07, 0.4);
    rond(c, x, y, r, "#c79a55");
    ombre(p, 0);
    for (let i = 0; i < 7; i++) rond(c, x + Math.cos((i * TAU) / 7) * r * 0.78, y + Math.sin((i * TAU) / 7) * r * 0.78, r * 0.25, "#f6dda6");
    rond(c, x, y, r * 0.52, "#b18444");
  };
  c.save();
  c.translate(-0.08, -0.12);
  c.rotate(-0.12);
  ombre(p, 0.08, 0.4);
  c.fillStyle = "#e0b872";
  c.beginPath();
  c.roundRect(-0.28, -0.28, 0.56, 0.56, 0.04);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#cfa25a";
  c.fillRect(-0.2, -0.2, 0.4, 0.4);
  for (const x of [-1, 1]) for (const y of [-1, 1]) tour(x * 0.27, y * 0.27, 0.12);
  tour(0, 0, 0.15);
  trait(c, "#7a5026", 0.02, [0, 0], [0.02, -0.14]);
  c.fillStyle = "#e0323f";
  c.beginPath();
  c.moveTo(0.02, -0.15);
  c.lineTo(0.17, -0.1);
  c.lineTo(0.01, -0.05);
  c.fill();
  c.restore();
  // le seau et la pelle
  ombre(p, 0.09);
  rond(c, 0.24, 0.42, 0.13, "#1d6fd6");
  ombre(p, 0);
  rond(c, 0.24, 0.42, 0.1, "#0d3f86");
  ovale(c, 0.25, 0.44, 0.075, 0.06, 0, "#e6c27e");
  c.strokeStyle = "#ffd23f";
  c.lineWidth = 0.022;
  c.beginPath();
  c.arc(0.24, 0.42, 0.14, -0.4, 1.9);
  c.stroke();
  c.save();
  c.translate(-0.25, 0.42);
  c.rotate(1.15);
  c.lineCap = "round";
  ombre(p, 0.03);
  trait(c, "#ff5a5a", 0.045, [0, 0.02], [0, 0.24]);
  c.fillStyle = "#ff5a5a";
  c.beginPath();
  c.roundRect(-0.075, -0.17, 0.15, 0.2, [0.07, 0.07, 0.02, 0.02]);
  c.fill();
  ombre(p, 0);
  c.restore();
  etoileDeMer(p, entre(h, 0.36, 0.42), -0.2, 0.1);
}

export function etoileDeMer(p: Pinceau, x: number, y: number, r: number) {
  const { c, h } = p, a = h() * TAU;
  c.lineJoin = "round";
  c.fillStyle = c.strokeStyle = "#f0703f";
  c.lineWidth = r * 0.35;
  ombre(p, 0.02);
  etoile(c, x, y, 5, r, r * 0.38, a);
  c.fill();
  c.stroke();
  ombre(p, 0);
  for (let i = 0; i < 5; i++) rond(c, x + Math.cos(a + (i * TAU) / 5) * r * 0.55, y + Math.sin(a + (i * TAU) / 5) * r * 0.55, r * 0.09, "#ffd0a8");
}

function glaciere(p: Pinceau, e: Element) {
  const { c } = p;
  const bleu = e.variante % 2 ? "#e0474d" : "#2a7fd8";
  c.save();
  c.translate(-0.04, -0.16);
  c.rotate(e.ang);
  ombre(p, 0.16);
  c.fillStyle = bleu;
  c.beginPath();
  c.roundRect(-0.25, -0.36, 0.5, 0.72, 0.06);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#f7fafb";
  c.beginPath();
  c.roundRect(-0.215, -0.325, 0.43, 0.65, 0.045);
  c.fill();
  c.fillStyle = "#dfe8ec";
  c.beginPath();
  c.roundRect(-0.16, -0.27, 0.32, 0.54, 0.035);
  c.fill();
  ombre(p, 0.05);
  c.fillStyle = bleu;
  c.beginPath();
  c.roundRect(-0.045, -0.38, 0.09, 0.76, 0.045);
  c.fill();
  ombre(p, 0);
  c.restore();
  // une tranche de pastèque
  c.save();
  c.translate(-0.12, 0.42);
  c.rotate(-0.35);
  ombre(p, 0.03);
  for (const [r, col] of [[0.2, "#2f8f46"], [0.172, "#e9f5d8"], [0.15, "#f0475a"]] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(0, -0.05, r, 0, Math.PI);
    c.fill();
    ombre(p, 0);
  }
  for (const [x, y] of [[-0.07, 0], [0, 0.03], [0.07, 0], [-0.03, -0.025], [0.035, -0.025]]) ovale(c, x, y, 0.01, 0.017, 0, "#2a1518");
  c.restore();
  // une canette et un verre
  for (const [x, y, clair, fonce] of [[0.3, 0.25, "#ffd257", "#c98f12"], [0.36, 0.05, "#ff8a8a", "#c22f38"]] as const) {
    ombre(p, 0.08);
    rond(c, x, y, 0.07, fonce);
    ombre(p, 0);
    rond(c, x, y, 0.052, clair);
    rond(c, x + 0.012, y, 0.016, "rgba(0, 0, 0, 0.35)");
  }
}

const SERVIETTES = [["#ff6f61", "#fff3e2"], ["#2a8fd8", "#ffffff"], ["#ffc93c", "#ffffff"], ["#22b39a", "#fff3e2"]] as const;

/** Une serviette de plage rayée, avec ses franges. */
export function toileRayee(p: Pinceau, w: number, l: number, variante: number) {
  const { c } = p, [c1, c2] = SERVIETTES[variante % 4];
  ombre(p, 0.025);
  c.fillStyle = c2;
  c.fillRect(-w / 2, -l / 2, w, l);
  ombre(p, 0);
  c.fillStyle = c1;
  const pas = l / 9;
  for (let i = 0; i < 9; i += 2) c.fillRect(-w / 2, -l / 2 + i * pas, w, pas);
  c.fillStyle = "rgba(6, 48, 73, 0.1)";
  c.fillRect(w / 2 - w * 0.2, -l / 2, w * 0.045, l);
  c.fillRect(-w / 2 + w * 0.3, -l / 2, w * 0.03, l);
  for (let x = -w / 2 + 0.015; x < w / 2; x += 0.045) for (const s of [-1, 1]) trait(c, c1, 0.014, [x, (s * l) / 2], [x, s * (l / 2 + 0.045)]);
}

function tongs(p: Pinceau, x: number, y: number, ang: number, couleur: string) {
  const { c } = p;
  for (const s of [-1, 1]) {
    c.save();
    c.translate(x, y);
    c.rotate(ang + s * 0.12);
    c.translate(s * 0.075, s * 0.02);
    ombre(p, 0.03);
    c.fillStyle = couleur;
    c.beginPath();
    c.ellipse(0, -0.055, 0.062, 0.09, 0, 0, TAU);
    c.ellipse(0, 0.06, 0.048, 0.075, 0, 0, TAU);
    c.fill();
    ombre(p, 0);
    c.lineCap = "round";
    trait(c, "#ffffff", 0.02, [-0.05, 0.02], [0, -0.085], [0.05, 0.02]);
    c.restore();
  }
}

function serviette(p: Pinceau, e: Element) {
  const { c } = p;
  c.save();
  c.translate(-0.08, 0);
  c.rotate(e.ang * 0.6);
  toileRayee(p, 0.54, 1.08, e.variante);
  // des lunettes de soleil, et le livre
  c.lineCap = "round";
  ombre(p, 0.02);
  for (const s of [-1, 1]) ovale(c, s * 0.075, -0.3, 0.062, 0.05, 0, "#182028");
  trait(c, "#182028", 0.022, [-0.13, -0.32], [0.13, -0.32]);
  c.fillStyle = "#7d42c0";
  c.beginPath();
  c.roundRect(-0.19, 0.12, 0.2, 0.26, 0.015);
  c.fill();
  ombre(p, 0);
  c.fillStyle = "#ffe9a8";
  c.fillRect(-0.155, 0.17, 0.13, 0.05);
  c.restore();
  tongs(p, 0.36, 0.3, 0.15, ["#ffc93c", "#ff5f8f", "#ff6f61", "#2a8fd8"][e.variante % 4]);
}

function tas(p: Pinceau, e: Element) {
  const { c, h } = p;
  ombre(p, 0.1, 0.24);
  c.fillStyle = "#8a4a1c";
  tache(c, h, 0, 0.02, 0.36, 0.42, 0.16);
  c.fill();
  // des feuilles jusqu'au sommet du tas, les plus claires en dernier
  const n = 92;
  for (let i = 0; i < n; i++) {
    const a = h() * TAU, r = Math.sqrt(1 - i / n) * entre(h, 0.62, 1.08);
    c.save();
    c.translate(Math.cos(a) * r * 0.42, 0.02 + Math.sin(a) * r * 0.5);
    c.rotate(h() * TAU);
    ombre(p, 0.02, 0.35);
    feuille(c, h() < 0.6 ? 0 : 1 + Math.floor(h() * 2), entre(h, 0.16, 0.23), choix(h, i > n * 0.6 ? FEUILLES.slice(0, 3) : FEUILLES));
    c.restore();
  }
  ombre(p, 0);
  if (e.variante % 2) return;
  // le râteau
  c.save();
  c.translate(0.13, 0.06);
  c.rotate(0.5);
  c.lineCap = "round";
  ombre(p, 0.05, 0.4);
  trait(c, "#c58a4a", 0.045, [0, -0.72], [0, 0.18]);
  for (let i = -4; i < 5; i++) trait(c, "#2f7f86", 0.022, [0, 0.16], [i * 0.05, 0.4], [i * 0.052, 0.46]);
  trait(c, "#2f7f86", 0.022, [-0.15, 0.33], [0.15, 0.33]);
  ombre(p, 0);
  c.restore();
}

function champignons(p: Pinceau) {
  const { c, h } = p;
  // un coin de mousse
  c.fillStyle = "#5d8a3a";
  tache(c, h, 0, 0, 0.42, 0.5, 0.2);
  c.fill();
  for (let i = 0; i < 90; i++) {
    const a = h() * TAU, r = Math.sqrt(h());
    rond(c, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.48, entre(h, 0.015, 0.035), choix(h, ["#7cab4b", "#4b742e", "#93bf5c", "#6a9a42"]));
  }
  const amanite = (x: number, y: number, r: number) => {
    ombre(p, 0.1, 0.42);
    boule(c, x, y, r, "#ff5a45", "#b3131c");
    ombre(p, 0);
    c.strokeStyle = "rgba(255, 236, 220, 0.55)";
    c.lineWidth = 0.014;
    c.beginPath();
    c.arc(x, y, r - 0.008, 0, TAU);
    c.stroke();
    rond(c, x, y, r * 0.19, "#fff8ee");
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + r * 9;
      rond(c, x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * (i % 2 ? 0.13 : 0.17), "#fff8ee");
    }
  };
  const cepe = (x: number, y: number, r: number) => {
    ombre(p, 0.08, 0.42);
    boule(c, x, y, r, "#c98a4e", "#7a431c");
    ombre(p, 0);
    ovale(c, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.2, -0.6, "rgba(255, 235, 205, 0.4)");
  };
  cepe(0.24, 0.27, 0.115);
  cepe(0.1, 0.4, 0.08);
  amanite(-0.08, -0.16, 0.225);
  amanite(0.22, -0.02, 0.145);
  amanite(-0.2, 0.2, 0.165);
  c.save();
  c.translate(0.2, -0.36);
  c.rotate(0.9);
  feuille(c, 0, 0.24, "#ea7a24");
  c.restore();
}

/** Une toile tendue sur des baleines, vue du dessus (parapluie ou parasol) : couleurs des pans, un sur deux. */
function toileTendue(p: Pinceau, R: number, n: number, pans: readonly string[], bord: number, a0: number, cx = 0, cy = 0) {
  const { c } = p;
  const pt = (a: number, r: number): P2 => [Math.cos(a) * r, Math.sin(a) * r];
  const contour = (de: number, a: number) => {
    const p1 = pt(a0 + (de / n) * TAU, R), m = pt(a0 + ((de + 0.5) / n) * TAU, R * bord), p2 = pt(a0 + ((de + a) / n) * TAU, R);
    c.lineTo(p1[0], p1[1]);
    c.quadraticCurveTo(m[0], m[1], p2[0], p2[1]);
  };
  for (let i = 0; i < n; i++) {
    const tout = () => {
      c.beginPath();
      c.moveTo(cx, cy);
      contour(i, 1);
      c.closePath();
    };
    c.fillStyle = pans[i % pans.length];
    tout();
    c.fill();
    // chaque pan prend la lumière à sa façon : le soleil est en haut à gauche
    const lum = Math.cos(a0 + ((i + 0.5) / n) * TAU - (Math.PI * 5) / 4);
    c.fillStyle = lum > 0 ? `rgba(255, 255, 255, ${(lum * 0.2).toFixed(3)})` : `rgba(20, 20, 50, ${(-lum * 0.24).toFixed(3)})`;
    tout();
    c.fill();
  }
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const b = pt(a0 + (i / n) * TAU, R);
    trait(c, "rgba(20, 30, 50, 0.22)", R * 0.018, [cx, cy], b);
    rond(c, b[0], b[1], R * 0.024, "#f4f4f4");
  }
}

function parapluie(p: Pinceau, e: Element) {
  const { c } = p, couleur = ["#d23a31", "#e3a51f", "#2c8a92"][e.variante % 3];
  // le manche dépasse un peu d'un côté : il est posé là, ouvert, à sécher
  c.rotate(e.ang);
  c.lineCap = "round";
  ombre(p, 0.14, 0.34);
  rond(c, 0, 0, 0.5, couleur);
  ombre(p, 0);
  c.strokeStyle = "#7a4a22";
  c.lineWidth = 0.05;
  c.beginPath();
  c.moveTo(0.38, 0.36);
  c.lineTo(0.46, 0.44);
  c.arc(0.42, 0.5, 0.07, -0.6, 2.4);
  c.stroke();
  toileTendue(p, 0.56, 8, [couleur], 0.84, 0.2, -0.07, -0.08);
  rond(c, -0.07, -0.08, 0.035, "#f4e3c8");
  rond(c, -0.07, -0.08, 0.018, "#7a4a22");
}

function herisson(p: Pinceau) {
  const { c, h } = p;
  // des feuilles, des marrons, et lui qui fouille
  for (const [x, y, l, i] of [[-0.28, 0.36, 0.26, 0], [0.26, 0.4, 0.24, 2], [0.32, -0.36, 0.26, 1], [-0.3, -0.4, 0.22, 3]]) {
    c.save();
    c.translate(x, y);
    c.rotate(h() * TAU);
    ombre(p, 0.02);
    feuille(c, i % 2, l, FEUILLES[i]);
    c.restore();
  }
  ombre(p, 0);
  c.save();
  c.translate(-0.02, -0.02);
  c.rotate(entre(h, 0.5, 1.1));
  c.lineCap = "round";
  for (const s of [-1, 1]) for (const x of [-0.12, 0.14]) ovale(c, x, s * 0.17, 0.05, 0.028, s * 0.5, "#7d5a3c");
  // le museau
  ombre(p, 0.07);
  c.fillStyle = "#d9b48c";
  c.beginPath();
  c.moveTo(0.14, -0.14);
  c.quadraticCurveTo(0.33, -0.09, 0.42, 0);
  c.quadraticCurveTo(0.33, 0.09, 0.14, 0.14);
  c.fill();
  ovale(c, -0.03, 0, 0.27, 0.2, 0, "#4a3222");
  ombre(p, 0);
  rond(c, 0.42, 0, 0.028, "#1b1512");
  for (const s of [-1, 1]) {
    rond(c, 0.3, s * 0.06, 0.02, "#1b1512");
    ovale(c, 0.19, s * 0.125, 0.035, 0.028, 0, "#a87e58");
  }
  // les piquants, couchés vers l'arrière
  for (let i = 0; i < 190; i++) {
    const a = h() * TAU, r = Math.sqrt(h()), x = -0.03 + Math.cos(a) * r * 0.25, y = Math.sin(a) * r * 0.185;
    const b = Math.atan2(y * 1.1, x - 0.24) + entre(h, -0.25, 0.25);
    trait(c, choix(h, ["#6e4c34", "#8d6747", "#c9a67e", "#38251a"]), 0.013, [x, y], [x + Math.cos(b) * 0.075, y + Math.sin(b) * 0.075]);
  }
  c.restore();
  marron(p, 0.4, 0.02);
  marron(p, -0.24, 0.17);
  marron(p, -0.36, 0.06);
}

function marron(p: Pinceau, x: number, y: number) {
  const { c, h } = p, a = h() * TAU;
  ombre(p, 0.03);
  ovale(c, x, y, 0.066, 0.056, a, "#6b2f12");
  ombre(p, 0);
  ovale(c, x + Math.cos(a) * 0.035, y + Math.sin(a) * 0.035, 0.022, 0.032, a, "#d9b48c");
  ovale(c, x - 0.018, y - 0.02, 0.018, 0.01, -0.6, "rgba(255, 220, 190, 0.8)");
}

/** Le corps d'une citrouille, à peine de biais : les côtes, et la queue vers le haut. */
function corpsCitrouille(p: Pinceau, r: number, [clair, moyen, fonce]: readonly string[]) {
  const { c } = p;
  c.lineCap = "round";
  ombre(p, 0.14, 0.36);
  ovale(c, 0, 0, r, r * 0.82, 0, fonce);
  ombre(p, 0);
  for (const [x, rx, ry, col] of [[0.66, 0.36, 0.68, moyen], [0.36, 0.38, 0.78, moyen], [0, 0.34, 0.82, clair]] as const) {
    for (const s of x ? [-1, 1] : [1]) {
      const g = c.createRadialGradient(s * x * r - rx * r * 0.3, -r * 0.3, 0, s * x * r, 0, r * 0.85);
      g.addColorStop(0, x > 0.5 ? moyen : clair);
      g.addColorStop(1, x > 0.5 ? fonce : col === clair ? moyen : fonce);
      ovale(c, s * x * r, 0, rx * r, ry * r, 0, g);
    }
  }
  // la queue, et le creux autour
  ovale(c, 0, -r * 0.6, r * 0.3, r * 0.13, 0, "rgba(110, 40, 5, 0.4)");
  ombre(p, 0.05, 0.4);
  c.strokeStyle = "#5e7a2c";
  c.lineWidth = r * 0.17;
  c.beginPath();
  c.moveTo(0, -r * 0.6);
  c.quadraticCurveTo(r * 0.02, -r * 0.85, r * 0.17, -r * 0.92);
  c.stroke();
  ombre(p, 0);
  c.strokeStyle = "#86a845";
  c.lineWidth = r * 0.06;
  c.stroke();
}
const ORANGE = ["#ffa23a", "#f07c18", "#bf4c0b"] as const;

/** Les trous du visage d'une citrouille : yeux, nez et bouche. */
export function visage(c: Ctx, r: number, variante: number) {
  c.beginPath();
  const poly = (...pts: P2[]) => {
    pts.forEach(([x, y], i) => (i ? c.lineTo(x * r, y * r) : c.moveTo(x * r, y * r)));
    c.closePath();
  };
  if (variante % 3 === 2) {
    // l'étonnée
    for (const s of [-1, 1]) c.ellipse(s * 0.32 * r, -0.12 * r, 0.14 * r, 0.18 * r, 0, 0, TAU), c.closePath();
    c.moveTo(0.2 * r, 0.38 * r);
    c.ellipse(0, 0.38 * r, 0.2 * r, 0.21 * r, 0, 0, TAU);
    return;
  }
  for (const s of [-1, 1]) {
    if (variante % 3) poly([s * 0.12, -0.02], [s * 0.54, -0.34], [s * 0.5, 0.04]); // l'air méchant
    else poly([s * 0.14, 0.02], [s * 0.32, -0.36], [s * 0.54, 0.02]);
  }
  poly([0, 0.02], [0.09, 0.17], [-0.09, 0.17]);
  poly(
    [-0.66, 0.2], [-0.46, 0.3], [-0.36, 0.27], [-0.32, 0.4], [-0.14, 0.42], [-0.1, 0.32], [0.1, 0.32], [0.14, 0.42], [0.32, 0.4], [0.36, 0.27],
    [0.46, 0.3], [0.66, 0.2], [0.5, 0.5], [0.24, 0.65], [0.2, 0.54], [0.04, 0.56], [0, 0.69], [-0.24, 0.65], [-0.5, 0.5],
  );
}

function uneCitrouille(p: Pinceau, r: number, variante: number) {
  const { c } = p;
  corpsCitrouille(p, r, ORANGE);
  c.lineJoin = "round";
  visage(c, r, variante);
  c.strokeStyle = "#ffcf6b";
  c.lineWidth = r * 0.07;
  c.stroke();
  c.fillStyle = "#3a1404";
  c.fill();
}

/** Les citrouilles sculptées d'un élément : place, taille et visage. */
export function sculptees(e: Element): [number, number, number, number][] {
  if (e.sorte === "citrouille") return [[0, 0.02, 0.5, e.variante]];
  return [[0.12, -0.24, 0.36, e.variante], [-0.12, 0.3, 0.31, e.variante + 1]];
}

function courges(p: Pinceau) {
  const { c } = p;
  const une = (x: number, y: number, r: number, tons: readonly string[]) => {
    c.save();
    c.translate(x, y);
    corpsCitrouille(p, r, tons);
    c.restore();
  };
  une(0.14, -0.24, 0.33, ORANGE);
  une(-0.2, 0.12, 0.25, ["#a9bf6a", "#6f8f3d", "#3f5a22"]);
  une(0.18, 0.32, 0.24, ["#fff0cc", "#ecd19a", "#c09a5c"]);
}

function chaudron(p: Pinceau) {
  const { c, h } = p;
  // le bois sous le chaudron
  c.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + entre(h, -0.2, 0.2);
    ombre(p, 0.04);
    trait(c, i % 2 ? "#7a4a22" : "#5e3718", 0.085, [Math.cos(a) * 0.25, Math.sin(a) * 0.25], [Math.cos(a) * 0.52, Math.sin(a) * 0.52]);
    rond(c, Math.cos(a) * 0.53, Math.sin(a) * 0.53, 0.036, "#d9a566");
  }
  ombre(p, 0.16);
  rond(c, 0, 0, 0.42, "#161b21");
  ombre(p, 0);
  for (const s of [-1, 1]) {
    c.strokeStyle = "#2b333c";
    c.lineWidth = 0.05;
    c.beginPath();
    c.arc(s * 0.42, 0, 0.08, 0, TAU);
    c.stroke();
  }
  rond(c, 0, 0, 0.4, "#39434e");
  rond(c, 0, 0, 0.335, "#12161b");
  const g = c.createRadialGradient(-0.08, -0.08, 0.02, 0, 0, 0.32);
  g.addColorStop(0, "#c8ff62");
  g.addColorStop(0.6, "#7ed62f");
  g.addColorStop(1, "#3c8f1c");
  rond(c, 0, 0.01, 0.315, g);
  c.strokeStyle = "rgba(230, 255, 160, 0.6)";
  c.lineWidth = 0.02;
  c.beginPath();
  c.arc(0, 0.01, 0.2, 0.4, 2.6);
  c.moveTo(Math.cos(3.6) * 0.12, Math.sin(3.6) * 0.12);
  c.arc(0, 0.01, 0.12, 3.6, 5.6);
  c.stroke();
  // la louche
  ombre(p, 0.08, 0.5);
  trait(c, "#a9743c", 0.045, [0.08, -0.06], [0.36, -0.46]);
  ombre(p, 0);
}

function chapeau(p: Pinceau, e: Element) {
  const { c, h } = p;
  const bande = e.variante % 2 ? "#8d4bd0" : "#f07c18";
  c.lineCap = "round";
  // le balai, posé derrière
  c.save();
  c.translate(0.2, 0.04);
  c.rotate(0.28);
  ombre(p, 0.05);
  trait(c, "#9a6534", 0.045, [0, -0.6], [0, 0.24]);
  c.fillStyle = "#c99643";
  c.beginPath();
  c.moveTo(-0.05, 0.16);
  c.quadraticCurveTo(-0.16, 0.36, -0.15, 0.58);
  c.lineTo(0.15, 0.58);
  c.quadraticCurveTo(0.16, 0.36, 0.05, 0.16);
  c.fill();
  ombre(p, 0);
  for (let i = -5; i < 6; i++) trait(c, "#8f6424", 0.012, [i * 0.009, 0.2], [i * 0.027, 0.56 + h() * 0.03]);
  trait(c, "#6b2f12", 0.03, [-0.075, 0.24], [0.075, 0.24]);
  c.restore();
  // le chapeau de sorcière : le bord, puis le cône qui retombe
  c.save();
  c.translate(-0.08, -0.06);
  c.rotate(-0.15);
  ombre(p, 0.1, 0.42);
  ovale(c, 0, 0, 0.4, 0.36, 0, "#231a38");
  ombre(p, 0);
  c.strokeStyle = "#4b3a72";
  c.lineWidth = 0.02;
  c.beginPath();
  c.ellipse(0, 0, 0.375, 0.335, 0, 0, TAU);
  c.stroke();
  ovale(c, 0, 0, 0.225, 0.205, 0, bande);
  ombre(p, 0.09, 0.5);
  c.fillStyle = "#32264f";
  c.beginPath();
  c.moveTo(-0.175, 0.05);
  c.quadraticCurveTo(-0.17, -0.16, 0.02, -0.21);
  c.quadraticCurveTo(0.2, -0.26, 0.3, -0.44);
  c.quadraticCurveTo(0.32, -0.12, 0.17, 0.08);
  c.quadraticCurveTo(0, 0.24, -0.175, 0.05);
  c.fill();
  ombre(p, 0);
  c.strokeStyle = "rgba(150, 125, 210, 0.6)";
  c.lineWidth = 0.02;
  c.beginPath();
  c.moveTo(-0.1, 0.0);
  c.quadraticCurveTo(-0.06, -0.13, 0.08, -0.16);
  c.stroke();
  // la boucle
  c.strokeStyle = "#ffd257";
  c.lineWidth = 0.034;
  c.strokeRect(-0.06, 0.12, 0.12, 0.09);
  c.restore();
}

export const DESSINS: Record<Pose, (p: Pinceau, e: Element) => void> = {
  sapin, cadeaux, canne, bonhomme, luge, skis, boules, sapinNu, tulipes, jonquilles, jardiniere, panier, arrosoir, chateau, glaciere,
  serviette, tas, champignons, parapluie, herisson, courges, chaudron, chapeau,
  citrouille: (p, e) => uneCitrouille(p, 0.5, e.variante),
  citrouilles: (p, e) => {
    for (const [x, y, r, v] of sculptees(e)) {
      p.c.save();
      p.c.translate(x, y);
      uneCitrouille(p, r, v);
      p.c.restore();
    }
  },
};

// ---------- Plus haut que les gens ----------

const PARASOLS = [["#e8453c", "#ffffff"], ["#2a7fd8", "#ffffff"], ["#ffb92e", "#fff6e0"], ["#18a08c", "#fff6e0"]] as const;
export const R_PARASOL = 0.8;

export function parasol(p: Pinceau, e: Element) {
  const { c } = p, [c1, c2] = PARASOLS[e.variante % 4];
  c.lineJoin = "round";
  toileTendue(p, R_PARASOL, 8, [c1, c2], 0.88, e.ang, -0.02, -0.03);
  // le volant : un liseré plus sombre au bord de chaque pan
  for (const [r, a] of [[0.66, 0.1], [0.36, 0.07]]) {
    c.strokeStyle = `rgba(20, 30, 50, ${a})`;
    c.lineWidth = 0.018;
    c.beginPath();
    for (let i = 0; i <= 8; i++) c.lineTo(Math.cos(e.ang + (i / 8) * TAU) * r, Math.sin(e.ang + (i / 8) * TAU) * r);
    c.stroke();
  }
  ombre(p, 0.03, 0.4);
  rond(c, -0.02, -0.03, 0.075, c2);
  ombre(p, 0);
  rond(c, -0.02, -0.03, 0.05, c1);
  rond(c, -0.035, -0.045, 0.017, "rgba(255, 255, 255, 0.8)");
}

export const R_PALMIER = 0.92;
export function palmier(p: Pinceau) {
  const { c, h } = p;
  c.lineCap = "round";
  // deux étages de palmes : les longues dessous, plus sombres
  for (const [n, L, tons] of [[8, R_PALMIER, ["#1f6b3a", "#2a7f45"]], [7, R_PALMIER * 0.72, ["#3c9c52", "#57b765"]]] as const) {
    const a0 = h() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + entre(h, -0.14, 0.14)) / n) * TAU, courbe = entre(h, -0.5, 0.5), l = L * entre(h, 0.86, 1);
      const pt = (t: number): P2 => [Math.cos(a + courbe * t * t) * l * t, Math.sin(a + courbe * t * t) * l * t];
      ombre(p, 0.05, 0.3);
      c.strokeStyle = tons[i % 2];
      c.lineWidth = 0.027;
      c.beginPath();
      for (let j = 1; j <= 13; j++) {
        const t = 0.12 + (j / 13) * 0.86, [x, y] = pt(t), dir = a + courbe * t * t * 2.4;
        const long = 0.21 * Math.sin(Math.PI * Math.pow(t, 0.7)) * (L / R_PALMIER) + 0.04;
        for (const s of [-1, 1]) {
          c.moveTo(x, y);
          c.lineTo(x + Math.cos(dir + s * 0.85) * long, y + Math.sin(dir + s * 0.85) * long);
        }
      }
      c.stroke();
      ombre(p, 0);
      c.strokeStyle = "rgba(200, 235, 150, 0.55)";
      c.lineWidth = 0.02;
      c.beginPath();
      c.moveTo(0, 0);
      for (let j = 1; j <= 8; j++) c.lineTo(...pt(j / 8));
      c.stroke();
    }
  }
  for (const a of [0.4, 2.5, 4.4]) boule(c, Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.065, "#b9854e", "#5e3a1a");
}

/** Longueur d'une branche, depuis le bord de l'écran. */
export const L_BRANCHE = 1.5;
/** Une branche d'arbre qui dépasse du bord de l'écran (accrochée en 0, 0, elle part vers la droite). */
export function branche(p: Pinceau, saison: "printemps" | "automne" | "halloween", nid: boolean) {
  const { c, h } = p, L = L_BRANCHE;
  c.lineCap = c.lineJoin = "round";
  const nue = saison === "halloween";
  const bois = nue ? "#33272c" : "#6b4a35", clair = nue ? "#574650" : "#8f6a4e";
  const bouts: P2[] = []; // là où il y a des fleurs ou des feuilles
  const s0 = h() < 0.5 ? 1 : -1;
  const tronc = (t: number): P2 => [L * 0.92 * t - 0.12, s0 * (0.2 * Math.sin(t * 2.6) - 0.24 * t * t) + (nue ? 0.05 * Math.sin(t * 13) : 0)];
  const rameau = (pts: P2[], w0: number, w1: number) => {
    for (let i = 1; i < pts.length; i++) {
      const w = lerp(w0, w1, i / pts.length);
      trait(c, bois, w, pts[i - 1], pts[i]);
      trait(c, clair, w * 0.35, [pts[i - 1][0] - w * 0.12, pts[i - 1][1] - w * 0.2], [pts[i][0] - w * 0.12, pts[i][1] - w * 0.2]);
    }
  };
  const axe: P2[] = [];
  for (let i = 0; i <= 12; i++) axe.push(tronc(i / 12));
  ombre(p, 0.04, 0.3);
  rameau(axe, 0.11, 0.03);
  bouts.push(...axe.slice(6));
  let cote = s0;
  for (const t of [0.24, 0.4, 0.55, 0.68, 0.82]) {
    const [x, y] = tronc(t), a = cote * entre(h, 0.75, 1.15), l = entre(h, 0.42, 0.66) * (1.15 - t * 0.5), pts: P2[] = [[x, y]];
    for (let j = 1; j <= 5; j++) {
      const b = a - cote * j * 0.09 + (nue ? entre(h, -0.35, 0.35) : 0), q = pts[j - 1];
      pts.push([q[0] + (Math.cos(b) * l) / 5, q[1] + (Math.sin(b) * l) / 5]);
    }
    rameau(pts, 0.05, 0.016);
    bouts.push(...pts.slice(2));
    if (nue || h() < 0.6) {
      const q = pts[3], b = a + cote * 0.7, r: P2 = [q[0] + Math.cos(b) * l * 0.4, q[1] + Math.sin(b) * l * 0.4];
      rameau([q, r], 0.026, 0.014);
      bouts.push(r);
    }
    cote = -cote;
  }
  ombre(p, 0);
  if (nid) {
    // un nid dans une fourche, avec trois œufs bleus
    const [x, y] = tronc(0.5);
    ombre(p, 0.05, 0.4);
    rond(c, x, y, 0.2, "#7a5230");
    ombre(p, 0);
    for (let i = 0; i < 46; i++) {
      const a = h() * TAU, r = entre(h, 0.13, 0.2);
      c.strokeStyle = choix(h, ["#a8794a", "#5e3d22", "#c79a63"]);
      c.lineWidth = 0.014;
      c.beginPath();
      c.arc(x, y, r, a, a + entre(h, 0.4, 0.9));
      c.stroke();
    }
    rond(c, x, y, 0.12, "#3f2716");
    for (const a of [0.3, 2.4, 4.4]) oeuf(p, x + Math.cos(a) * 0.052, y + Math.sin(a) * 0.052, a, "#7fd0dd", 3, 0.058);
  }
  if (saison === "printemps") {
    for (const [x, y] of bouts) {
      for (let i = 0; i < 2; i++) if (h() < 0.5) lance(c, x, y, h() * TAU, 0.13, 0.04, "#8cc152");
      for (let i = 0; i < 5; i++) {
        ombre(p, 0.015, 0.3);
        fleur(c, x + entre(h, -0.11, 0.11), y + entre(h, -0.11, 0.11), entre(h, 0.062, 0.092), h() * TAU, choix(h, ROSES));
      }
      ombre(p, 0);
    }
  } else {
    const n = nue ? 5 : 44;
    for (let i = 0; i < n; i++) {
      const [x, y] = nue ? choix(h, bouts) : bouts[i % bouts.length];
      c.save();
      c.translate(x + entre(h, -0.08, 0.08), y + entre(h, -0.08, 0.08));
      c.rotate(h() * TAU);
      ombre(p, 0.025, 0.32);
      feuille(c, nue ? 1 : 0, entre(h, 0.19, 0.27), choix(h, nue ? FEUILLES_HALLOWEEN : FEUILLES));
      c.restore();
    }
    ombre(p, 0);
  }
}

export const R_TOILE = 1.25;
/** Une toile d'araignée tendue en éventail depuis le bord (0, 0), entre les angles a0 et a1. */
export function toile(p: Pinceau, a0: number, a1: number) {
  const { c, h } = p, n = 6;
  c.lineCap = "round";
  const rayons: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    rayons.push([lerp(a0, a1, i / n) + (i % n ? entre(h, -0.04, 0.04) : 0), R_TOILE * (i % 2 ? entre(h, 0.78, 0.9) : entre(h, 0.92, 1))]);
  }
  c.shadowColor = "rgba(20, 16, 40, 0.55)";
  c.shadowBlur = 0.03 * p.px;
  for (const [a, r] of rayons) trait(c, "rgba(250, 250, 255, 0.95)", 0.024, [0, 0], [Math.cos(a) * r, Math.sin(a) * r]);
  c.strokeStyle = "rgba(250, 250, 255, 0.9)";
  c.lineWidth = 0.018;
  for (const t of [0.17, 0.31, 0.46, 0.62, 0.79]) {
    c.beginPath();
    rayons.forEach(([a, r], i) => {
      const x = Math.cos(a) * r * t, y = Math.sin(a) * r * t;
      if (!i) c.moveTo(x, y);
      else {
        const m = (a + rayons[i - 1][0]) / 2, rm = ((r + rayons[i - 1][1]) / 2) * t * 0.84;
        c.quadraticCurveTo(Math.cos(m) * rm, Math.sin(m) * rm, x, y);
      }
    });
    c.stroke();
  }
  ombre(p, 0);
}

/** L'araignée au bout de son fil, tête vers le bas. */
export function araignee(p: Pinceau) {
  const { c } = p;
  c.lineCap = c.lineJoin = "round";
  for (const s of [-1, 1]) {
    for (const [a, l] of [[-0.95, 0.2], [-0.35, 0.18], [0.3, 0.18], [0.95, 0.21]]) {
      const x = s * Math.cos(a), y = Math.sin(a);
      trait(c, "#17121f", 0.024, [s * 0.03, y * 0.03], [x * l * 0.6, y * l * 0.6 - 0.05], [x * l * 1.05, y * l * 1.1]);
    }
  }
  ombre(p, 0.03, 0.5);
  boule(c, 0, -0.055, 0.092, "#5a4678", "#17121f");
  boule(c, 0, 0.055, 0.056, "#4a3a64", "#17121f");
  ombre(p, 0);
  ovale(c, 0, -0.06, 0.03, 0.045, 0, "#f07c18");
  for (const s of [-1, 1]) rond(c, s * 0.022, 0.082, 0.014, "#ffffff");
}

/** Un lampion de papier. */
export function lampion(p: Pinceau, couleur: readonly [string, string]) {
  const { c } = p;
  ombre(p, 0.04, 0.3);
  boule(c, 0, 0, 0.15, couleur[0], couleur[1]);
  ombre(p, 0);
  c.strokeStyle = "rgba(90, 30, 10, 0.22)";
  c.lineWidth = 0.011;
  for (const r of [0.05, 0.085, 0.12]) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
  }
  rond(c, 0, 0, 0.03, "#5a4030");
}
export const LAMPIONS = [["#ff9c7a", "#e0452f"], ["#ffe48a", "#eda31c"], ["#9fe6d4", "#27a08a"], ["#ffb3d0", "#e0539a"]] as const;

// ---------- Ce qui flotte (rayon 1, on met à l'échelle) ----------

export type Flotteur = "ballon" | "donut" | "flamant" | "canard" | "pasteque" | "glacon" | "banquise";

function anneau(p: Pinceau, r1: number, r2: number, clair: string, fonce: string) {
  const { c } = p, g = c.createRadialGradient(0, 0, r2, 0, 0, r1);
  g.addColorStop(0, fonce);
  g.addColorStop(0.42, clair);
  g.addColorStop(1, fonce);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r1, 0, TAU);
  c.arc(0, 0, r2, 0, TAU, true);
  c.fill();
}

/** Le reflet du plastique tendu. */
function brillant(c: Ctx, r: number, l: number) {
  c.lineCap = "round";
  c.strokeStyle = "rgba(255, 255, 255, 0.75)";
  c.lineWidth = l;
  c.beginPath();
  c.arc(0, 0, r, Math.PI * 1.08, Math.PI * 1.42);
  c.stroke();
}

export const FLOTTEURS: Record<Flotteur, (p: Pinceau) => void> = {
  ballon({ c }) {
    const couleurs = ["#f03e3e", "#ffffff", "#ffd23f", "#ffffff", "#1d7fe0", "#ffffff"];
    couleurs.forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0.12, -0.1);
      c.arc(0, 0, 0.95, (i / 6) * TAU, ((i + 1.02) / 6) * TAU);
      c.fill();
    });
    rond(c, 0.12, -0.1, 0.17, "#ffffff");
    const g = c.createRadialGradient(-0.35, -0.4, 0.1, 0, 0, 0.96);
    g.addColorStop(0, "rgba(255, 255, 255, 0.55)");
    g.addColorStop(0.4, "rgba(255, 255, 255, 0)");
    g.addColorStop(1, "rgba(10, 30, 70, 0.34)");
    rond(c, 0, 0, 0.95, g);
  },
  donut(p) {
    const { c, h } = p;
    anneau(p, 0.97, 0.36, "#e9b472", "#c98a45");
    // le glaçage rose qui coule un peu
    c.fillStyle = "#ff86b6";
    const bord: P2[] = [];
    for (let i = 0; i < 18; i++) bord.push([Math.cos((i / 18) * TAU) * (i % 2 ? 0.9 : 0.8), Math.sin((i / 18) * TAU) * (i % 2 ? 0.9 : 0.8)]);
    douce(c, bord);
    c.moveTo(0.44, 0);
    c.arc(0, 0, 0.44, 0, TAU, true);
    c.fill();
    c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + entre(h, -0.08, 0.08), r = entre(h, 0.52, 0.76), b = h() * TAU;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      trait(c, choix(h, ["#ffffff", "#ffe14d", "#5cc8f2", "#7a4fd0", "#5fd47a"]), 0.06, [x, y], [x + Math.cos(b) * 0.09, y + Math.sin(b) * 0.09]);
    }
    brillant(c, 0.8, 0.07);
  },
  flamant(p) {
    const { c } = p;
    // la queue et les ailes, la bouée, puis le cou qui se redresse devant
    c.fillStyle = "#ff6fa3";
    for (const a of [Math.PI - 0.24, Math.PI, Math.PI + 0.24]) ovale(c, Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.2, 0.1, a, "#ff5a94");
    anneau(p, 0.84, 0.36, "#ff9cc2", "#f0568f");
    for (const s of [-1, 1]) ovale(c, -0.12, s * 0.7, 0.34, 0.16, s * -0.25, "#ffb3d0");
    brillant(c, 0.62, 0.07);
    c.lineCap = "round";
    ombre(p, 0.12, 0.4);
    c.strokeStyle = "#f7639b";
    c.lineWidth = 0.24;
    c.beginPath();
    c.moveTo(0.58, 0);
    c.bezierCurveTo(0.98, 0.1, 0.98, 0.42, 0.62, 0.36);
    c.stroke();
    boule(c, 0.52, 0.33, 0.19, "#ffa9ca", "#f7639b");
    ombre(p, 0);
    c.fillStyle = "#fff3e4";
    c.beginPath();
    c.moveTo(0.42, 0.24);
    c.quadraticCurveTo(0.2, 0.22, 0.14, 0.34);
    c.quadraticCurveTo(0.24, 0.44, 0.42, 0.42);
    c.fill();
    rond(c, 0.19, 0.335, 0.062, "#1c2229");
    for (const y of [0.24, 0.44]) rond(c, 0.52, y, 0.035, "#1c2229");
  },
  canard(p) {
    const { c } = p;
    ovale(c, -0.86, 0, 0.2, 0.13, 0, "#f2b400");
    anneau(p, 0.86, 0.36, "#ffe14d", "#eeb200");
    for (const s of [-1, 1]) ovale(c, -0.16, s * 0.68, 0.32, 0.15, s * -0.3, "#ffeb80");
    brillant(c, 0.64, 0.07);
    ombre(p, 0.12, 0.4);
    c.fillStyle = "#f5821f";
    c.beginPath();
    c.ellipse(0.93, 0, 0.17, 0.15, 0, 0, TAU);
    c.fill();
    boule(c, 0.63, 0, 0.3, "#fff08a", "#f5bd0a");
    ombre(p, 0);
    trait(c, "#c25a0c", 0.03, [0.94, -0.1], [0.98, 0], [0.94, 0.1]);
    for (const s of [-1, 1]) rond(c, 0.74, s * 0.15, 0.052, "#1c2229");
  },
  pasteque(p) {
    const { c } = p;
    anneau(p, 0.95, 0.38, "#4fbf63", "#1f8a45");
    c.strokeStyle = "#e8f7dc";
    c.lineWidth = 0.07;
    c.beginPath();
    c.arc(0, 0, 0.8, 0, TAU);
    c.stroke();
    anneau(p, 0.77, 0.38, "#ff6677", "#e63e54");
    for (let i = 0; i < 11; i++) ovale(c, Math.cos((i / 11) * TAU) * 0.58, Math.sin((i / 11) * TAU) * 0.58, 0.062, 0.032, (i / 11) * TAU, "#3a141c");
    brillant(c, 0.66, 0.07);
  },
  glacon(p) {
    plaqueDeGlace(p, 0.95, 7);
  },
  banquise(p) {
    plaqueDeGlace(p, 0.97, 9);
    const { c } = p;
    c.save();
    c.translate(0.02, -0.02);
    c.rotate(0.5);
    c.scale(1.15, 1.15);
    manchot(p);
    c.restore();
  },
};

function plaqueDeGlace(p: Pinceau, r: number, n: number) {
  const { c, h } = p, pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + entre(h, -0.25, 0.25)) / n) * TAU, q = r * entre(h, 0.78, 1);
    pts.push([Math.cos(a) * q, Math.sin(a) * q]);
  }
  const contour = (k: number, dx = 0, dy = 0) => {
    c.beginPath();
    for (const [x, y] of pts) c.lineTo(x * k + dx, y * k + dy);
    c.closePath();
  };
  c.lineJoin = "round";
  // la tranche, sous l'eau, puis le dessus enneigé
  c.fillStyle = c.strokeStyle = "rgba(120, 200, 226, 0.75)";
  c.lineWidth = 0.08;
  contour(0.96);
  c.fill();
  c.stroke();
  c.fillStyle = "#e4f4fa";
  contour(0.88, -0.03, -0.04);
  c.fill();
  c.fillStyle = "rgba(255, 255, 255, 0.95)";
  contour(0.66, -0.06, -0.08);
  c.fill();
  const [a, b] = [pts[1], pts[Math.floor(n / 2) + 1]];
  trait(c, "rgba(130, 190, 214, 0.75)", 0.03, [a[0] * 0.86, a[1] * 0.86], [entre(h, -0.1, 0.1), entre(h, -0.1, 0.1)], [b[0] * 0.5, b[1] * 0.5]);
}

/** Un petit manchot debout sur son glaçon, vu à peine de biais. */
function manchot(p: Pinceau) {
  const { c } = p;
  for (const s of [-1, 1]) ovale(c, s * 0.12, 0.33, 0.11, 0.07, s * 0.3, "#f5921e");
  ombre(p, 0.12, 0.4);
  ovale(c, 0, 0.04, 0.29, 0.34, 0, "#1f2a38");
  ombre(p, 0);
  for (const s of [-1, 1]) ovale(c, s * 0.3, 0.06, 0.075, 0.22, s * -0.35, "#151d28");
  ovale(c, 0, 0.13, 0.2, 0.24, 0, "#ffffff");
  ombre(p, 0.05, 0.35);
  rond(c, 0, -0.2, 0.215, "#1f2a38");
  ombre(p, 0);
  for (const s of [-1, 1]) ovale(c, s * 0.085, -0.15, 0.1, 0.12, 0, "#ffffff");
  for (const s of [-1, 1]) rond(c, s * 0.085, -0.185, 0.037, "#10161f");
  c.fillStyle = "#f5921e";
  c.beginPath();
  c.moveTo(-0.062, -0.12);
  c.lineTo(0.062, -0.12);
  c.lineTo(0, -0.01);
  c.fill();
}

// ---------- Ce qui tombe (longueur ou rayon 1) ----------

/** 0 à 2 : cristaux à six branches ; au-delà : une boule de neige floue. */
export function flocon({ c }: Pinceau, sorte: number) {
  if (sorte > 2) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.45, "rgba(255, 255, 255, 0.95)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    rond(c, 0, 0, 1, g);
    return;
  }
  c.lineCap = "round";
  // un fin contour bleu sous le blanc : le flocon se lit aussi sur les reflets clairs de l'eau
  for (const [couleur, l] of [["rgba(20, 92, 130, 0.42)", 0.3], ["#ffffff", 0.16]] as const) {
    c.strokeStyle = couleur;
    c.lineWidth = l;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, x = Math.cos(a), y = Math.sin(a);
      c.moveTo(0, 0);
      c.lineTo(x * 0.84, y * 0.84);
      for (const [d, b] of sorte === 0 ? [[0.5, 0.3]] : sorte === 1 ? [[0.36, 0.22], [0.6, 0.22]] : [[0.62, 0.24]]) {
        for (const s of [-1, 1]) {
          c.moveTo(x * d, y * d);
          c.lineTo(x * d + Math.cos(a + s * 0.95) * b, y * d + Math.sin(a + s * 0.95) * b);
        }
      }
    }
    c.stroke();
  }
}

export function petale({ c }: Pinceau, couleur: string) {
  c.fillStyle = couleur;
  c.beginPath();
  c.moveTo(0, 0.5);
  c.bezierCurveTo(-0.42, 0.2, -0.42, -0.38, -0.12, -0.5);
  c.lineTo(0, -0.38);
  c.lineTo(0.12, -0.5);
  c.bezierCurveTo(0.42, -0.38, 0.42, 0.2, 0, 0.5);
  c.fill();
  c.fillStyle = "rgba(224, 82, 134, 0.45)";
  c.beginPath();
  c.moveTo(0, 0.5);
  c.quadraticCurveTo(-0.16, 0.22, 0, -0.05);
  c.quadraticCurveTo(0.16, 0.22, 0, 0.5);
  c.fill();
}

// ---------- Ce qui vole : le corps, puis une aile (accrochée en 0, 0, étendue vers la droite) ; la tête est en haut ----------

export interface Oiseau {
  corps: (p: Pinceau) => void;
  aile: (p: Pinceau) => void;
}

export const OISEAUX: Record<"mouette" | "oie" | "chauveSouris", Oiseau> = {
  mouette: {
    corps(p) {
      const { c } = p;
      c.fillStyle = "#e9eef2";
      c.beginPath();
      c.moveTo(-0.045, 0.24);
      c.lineTo(-0.1, 0.42);
      c.lineTo(0.1, 0.42);
      c.lineTo(0.045, 0.24);
      c.fill();
      ovale(c, 0, 0.02, 0.085, 0.27, 0, "#ffffff");
      rond(c, 0, -0.25, 0.075, "#ffffff");
      c.fillStyle = "#f7a11b";
      c.beginPath();
      c.moveTo(-0.028, -0.31);
      c.lineTo(0, -0.42);
      c.lineTo(0.028, -0.31);
      c.fill();
    },
    aile({ c }) {
      c.fillStyle = "#c9d5de";
      c.beginPath();
      c.moveTo(0, -0.12);
      c.quadraticCurveTo(0.28, -0.3, 0.46, -0.2);
      c.quadraticCurveTo(0.72, -0.12, 0.96, 0.1);
      c.quadraticCurveTo(0.6, 0.02, 0.44, 0.02);
      c.quadraticCurveTo(0.2, 0.04, 0, 0.12);
      c.fill();
      c.fillStyle = "#27323c";
      c.beginPath();
      c.moveTo(0.74, -0.09);
      c.lineTo(0.97, 0.11);
      c.lineTo(0.72, 0.045);
      c.fill();
      trait(c, "#ffffff", 0.028, [0, 0.1], [0.44, 0.015], [0.72, 0.04]);
    },
  },
  oie: {
    corps(p) {
      const { c } = p;
      c.lineCap = "round";
      trait(c, "#2a2420", 0.085, [0, -0.2], [0, -0.52]);
      ovale(c, 0, -0.55, 0.055, 0.075, 0, "#2a2420");
      trait(c, "#f2efe9", 0.05, [-0.035, -0.5], [0.035, -0.5]);
      ovale(c, 0, 0.03, 0.12, 0.29, 0, "#8a6f55");
      ovale(c, 0, 0.3, 0.075, 0.09, 0, "#f2efe9");
      ovale(c, 0, 0.36, 0.06, 0.045, 0, "#2a2420");
    },
    aile({ c }) {
      c.fillStyle = "#6f5742";
      c.beginPath();
      c.moveTo(0, -0.14);
      c.quadraticCurveTo(0.3, -0.24, 0.5, -0.14);
      c.quadraticCurveTo(0.76, -0.04, 0.95, 0.16);
      c.quadraticCurveTo(0.6, 0.12, 0.4, 0.12);
      c.quadraticCurveTo(0.2, 0.14, 0, 0.16);
      c.fill();
      c.fillStyle = "#3d3027";
      c.beginPath();
      c.moveTo(0.55, -0.12);
      c.quadraticCurveTo(0.78, -0.03, 0.95, 0.16);
      c.quadraticCurveTo(0.68, 0.11, 0.45, 0.115);
      c.fill();
    },
  },
  chauveSouris: {
    corps(p) {
      const { c } = p;
      ovale(c, 0, 0.04, 0.1, 0.2, 0, "#3a2a52");
      rond(c, 0, -0.16, 0.095, "#3a2a52");
      for (const s of [-1, 1]) {
        c.fillStyle = "#3a2a52";
        c.beginPath();
        c.moveTo(s * 0.09, -0.17);
        c.lineTo(s * 0.085, -0.34);
        c.lineTo(s * 0.01, -0.24);
        c.fill();
        rond(c, s * 0.038, -0.19, 0.017, "#ffcf4a");
      }
    },
    aile({ c }) {
      c.fillStyle = "#2a1c3e";
      c.beginPath();
      c.moveTo(0, -0.12);
      c.quadraticCurveTo(0.16, -0.12, 0.3, -0.34);
      c.quadraticCurveTo(0.66, -0.3, 0.96, 0.06);
      c.quadraticCurveTo(0.78, -0.02, 0.66, 0.16);
      c.quadraticCurveTo(0.54, 0.02, 0.38, 0.2);
      c.quadraticCurveTo(0.26, 0.06, 0, 0.18);
      c.fill();
      c.lineCap = "round";
      for (const [x, y] of [[0.94, 0.05], [0.65, 0.14], [0.37, 0.17]]) trait(c, "rgba(130, 100, 180, 0.6)", 0.018, [0.3, -0.31], [x, y]);
    },
  },
};

const PAPILLONS = [["#ff9d2e", "#5a2a0a"], ["#5bb8f5", "#17406e"], ["#fff27a", "#a87a10"]] as const;
/** Les deux ailes d'un côté du papillon. */
export function ailePapillon({ c }: Pinceau, variante: number) {
  const [clair, fonce] = PAPILLONS[variante % 3];
  for (const [k, couleur] of [[1, fonce], [0.78, clair]] as const) {
    c.fillStyle = couleur;
    c.beginPath();
    c.ellipse(0.42, -0.26, 0.46 * k, 0.29 * k, -0.6, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(0.32, 0.26, 0.33 * k, 0.24 * k, 0.65, 0, TAU);
    c.fill();
  }
  rond(c, 0.62, -0.42, 0.065, "#ffffff");
  rond(c, 0.42, 0.34, 0.06, fonce);
}
export function corpsPapillon({ c }: Pinceau) {
  c.lineCap = "round";
  trait(c, "#2a1d14", 0.13, [0, -0.24], [0, 0.32]);
  for (const s of [-1, 1]) trait(c, "#2a1d14", 0.04, [0, -0.28], [s * 0.15, -0.52]);
}

/** Un petit fantôme ; pose : 0 ou 1, pour que le bas du drap ondule. */
export function fantome({ c, px }: Pinceau, pose: number) {
  c.shadowColor = "rgba(170, 215, 255, 0.85)";
  c.shadowBlur = 0.35 * px;
  const g = c.createLinearGradient(0, -0.6, 0, 0.75);
  g.addColorStop(0, "rgba(250, 253, 255, 0.98)");
  g.addColorStop(0.6, "rgba(222, 238, 255, 0.86)");
  g.addColorStop(1, "rgba(190, 215, 250, 0.25)");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-0.44, 0.62);
  c.bezierCurveTo(-0.5, 0.2, -0.46, -0.62, 0, -0.62);
  c.bezierCurveTo(0.46, -0.62, 0.5, 0.2, 0.44, 0.62);
  const d = pose ? 0.13 : -0.02;
  c.quadraticCurveTo(0.36, 0.58 + d, 0.27, 0.6 + d);
  c.quadraticCurveTo(0.16, 0.76 - d, 0.02, 0.62 - d);
  c.quadraticCurveTo(-0.12, 0.6 + d, -0.2, 0.72 + d);
  c.quadraticCurveTo(-0.34, 0.74 - d, -0.44, 0.62);
  c.fill();
  // les petits bras
  for (const s of [-1, 1]) ovale(c, s * 0.46, 0.06, 0.15, 0.09, s * -0.5);
  c.shadowColor = PLEIN;
  for (const s of [-1, 1]) ovale(c, s * 0.16, -0.18, 0.075, 0.11, 0, "#1a2440");
  ovale(c, 0, 0.08, 0.08, 0.1, 0, "#1a2440");
  for (const s of [-1, 1]) ovale(c, s * 0.28, 0.0, 0.07, 0.045, 0, "rgba(255, 150, 180, 0.55)");
}
