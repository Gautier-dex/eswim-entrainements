// Les passages : toutes les quelques minutes, quelque chose d'inattendu traverse la piscine, selon la saison.
//
// Le Père Noël et ses rennes, des manchots qui plongent, une cane et ses canetons, un flamant gonflable, un chien
// qui va chercher sa balle, une sorcière, un nageur fantôme, un drone de la télé. Chacun dure de 8 à 20 s, puis
// disparaît. Ici, on les fait bouger et on les dessine ; le bassin décide quand ils ont lieu.
//
// Le catalogue cache le milieu de l'écran : chaque passage suit donc les bords, là où l'eau et la plage se voient,
// et ne fait que traverser le milieu. Le côté, le sens et la hauteur sont tirés au hasard à chaque fois.
//
// Repère des dessins : tout est vu du dessus, tourné vers la droite (x vers l'avant, y vers la droite de l'animal),
// et mesuré en longueurs de nageur (S). Chaque dessin est peint une fois dans une « planche » (les images d'une
// petite boucle, de jour, de nuit et en ombre), qu'il ne reste plus qu'à poser le long d'un trajet.

import type { Geometrie } from "./swimmers";
import { TAU, angle, bosse, calque, clamp, clamp01, lerp, lisse, pick, rand, type Corps, type P2, type Scene } from "./scene";
import { allee, xEau, xPlage, yLigne, type Cote } from "./plage";

export type SortePassage = "traineau" | "manchots" | "canards" | "flamant" | "chien" | "sorciere" | "fantome" | "drone";

/** Les passages possibles pour une saison (clés de saison.ts). Le premier est la vedette de la saison. */
export const PASSAGES: Record<string, SortePassage[]> = {
  noel: ["traineau", "manchots", "drone"],
  hiver: ["manchots", "chien", "drone"],
  printemps: ["canards", "chien", "drone"],
  ete: ["flamant", "chien", "drone"],
  automne: ["chien", "canards", "drone"],
  halloween: ["sorciere", "fantome", "drone"],
};

type C = CanvasRenderingContext2D;
type Peinture = string | CanvasGradient;
type Gerbe = [number, number, number];

const COTES = [1, -1] as const;
const autre = (cote: Cote): Cote => (cote === 1 ? -1 : 1);
/** x d'un point de l'eau, à d longueurs de nageur du bord. */
const auLarge = (g: Geometrie, S: number, cote: Cote, d: number) => xEau(g, cote) - cote * d * S;
/** x du couloir derrière les plots, où courir et glisser sans sortir de l'écran. */
const couloir = (g: Geometrie, S: number, cote: Cote) => xEau(g, cote) + cote * Math.min(g.wall - 0.35 * S, cote * (allee(g, cote) - xEau(g, cote)));
/** La ligne d'eau la plus proche de cette hauteur d'écran (0 en haut, 1 en bas). */
const ligneA = (g: Geometrie, f: number) => clamp(Math.round((f * g.height - g.top) / g.laneH - 0.5), 0, g.lanes - 1);
/** Hauteur où l'on passe le bord de l'eau sans marcher sur le plot ni sur le matériel. */
const yLibre = (g: Geometrie, cote: Cote, k: number) => yLigne(g, k) + cote * 0.32 * g.laneH;

// ---------- Outils de dessin ----------

function ovale(c: C, x: number, y: number, rx: number, ry: number, couleur: Peinture, a = 0) {
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, a, 0, TAU);
  c.fill();
}

const rond = (c: C, x: number, y: number, r: number, couleur: Peinture) => ovale(c, x, y, r, r, couleur);

/** Trait souple aux bouts ronds, qui passe près des points [x, y, x, y, …]. */
function courbe(c: C, couleur: Peinture, w: number, p: number[]) {
  c.strokeStyle = couleur;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  c.lineTo(p[p.length - 2], p[p.length - 1]);
  c.stroke();
}

/** Contour fermé et lisse, qui passe près des points. */
function contour(c: C, p: number[]) {
  const n = p.length;
  c.beginPath();
  c.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
  for (let i = 0; i < n; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[(i + 2) % n]) / 2, (p[i + 1] + p[(i + 3) % n]) / 2);
  c.closePath();
}

function forme(c: C, couleur: Peinture, p: number[]) {
  contour(c, p);
  c.fillStyle = couleur;
  c.fill();
}

/** Contour anguleux. */
function polygone(c: C, couleur: Peinture, p: number[]) {
  c.fillStyle = couleur;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}

/** Un profil (de l'arrière vers l'avant, d'un seul côté) refermé en miroir de l'autre côté. */
function miroir(p: number[]) {
  const q = p.slice();
  for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], -p[i + 1]);
  return q;
}

/** Dégradé en travers du corps : les bords plus sombres, le dos éclairé. */
function dos(c: C, h: number, ...couleurs: string[]) {
  const d = c.createLinearGradient(0, -h, 0, h);
  const tout = [...couleurs, ...couleurs.slice(0, -1).reverse()];
  tout.forEach((k, i) => d.addColorStop(i / (tout.length - 1), k));
  return d;
}

function halo(c: C, x: number, y: number, r: number, ...couleurs: string[]) {
  const d = c.createRadialGradient(x, y, 0, x, y, r);
  couleurs.forEach((k, i) => d.addColorStop(i / (couleurs.length - 1), k));
  c.fillStyle = d;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

interface OptionsPlanche {
  /** Dessiné plus grand que nature : ce qui vole est plus près de nous. */
  grossi?: number;
  /** Liseré autour de la silhouette : couleur, épaisseur (en S). */
  lisere?: [string, number];
  /** Force du voile de nuit (0 à 1), seulement pour ce qui est posé après celui du bassin. */
  nuit?: number;
}

/** Taille de l'écran : ce qui en est sorti n'est ni peint ni posé. */
const ecran = { l: 0, h: 0 };

/** Le même dessin, recouvert d'une couleur : tout entier (« source-in ») ou en voile (« source-atop »). */
function teinter(source: HTMLCanvasElement, couleur: string, k: number, op: GlobalCompositeOperation) {
  const [cv, c] = calque(source.width, source.height, k);
  c.drawImage(source, 0, 0);
  c.globalCompositeOperation = op;
  c.fillStyle = couleur;
  c.fillRect(0, 0, source.width, source.height);
  return cv;
}

/**
 * Les images d'une petite boucle, peintes une fois pour toutes. `dessin` reçoit le temps de la boucle, de 0 à 2π.
 * Chaque image n'est peinte que la première fois qu'on la pose : le travail se répartit sur le début du passage.
 */
class Planche {
  private jours: HTMLCanvasElement[] = [];
  private sombres: HTMLCanvasElement[] = [];
  private ombres: HTMLCanvasElement[] = [];
  private e: number;
  private l: number;
  private h: number;

  constructor(
    private S: number,
    private dpr: number,
    l: number,
    h: number,
    private n: number,
    private dessin: (c: C, phi: number) => void,
    private o: OptionsPlanche = {},
  ) {
    this.e = S * (o.grossi ?? 1);
    this.l = Math.ceil(l * this.e * dpr) / dpr;
    this.h = Math.ceil(h * this.e * dpr) / dpr;
  }

  private jour(i: number) {
    if (this.jours[i]) return this.jours[i];
    const { l, h, e, dpr, o } = this;
    let [cv, c] = calque(l, h, dpr);
    c.translate(l / 2, h / 2);
    c.scale(e, e);
    this.dessin(c, (i / this.n) * TAU);
    if (o.lisere) {
      const plat = teinter(cv, o.lisere[0], 1, "source-in"), r = o.lisere[1] * e;
      const [t, x] = calque(l, h, dpr);
      for (let k = 0; k < 8; k++) x.drawImage(plat, Math.cos((k / 8) * TAU) * r, Math.sin((k / 8) * TAU) * r, l, h);
      x.drawImage(cv, 0, 0, l, h);
      cv = t;
    }
    return (this.jours[i] = cv);
  }

  private sombre(i: number) {
    return (this.sombres[i] ??= teinter(this.jour(i), `rgba(3, 18, 38, ${0.42 * (this.o.nuit ?? 1)})`, 1, "source-atop"));
  }

  /** L'ombre est peinte tout petit (par moitiés, sinon elle scintille) : agrandie, elle devient floue toute seule. */
  private ombre(i: number) {
    if (this.ombres[i]) return this.ombres[i];
    let cv = teinter(this.jour(i), "#063049", 0.5, "source-in");
    for (let d = this.dpr / 2; d * this.S > 34; d /= 2) cv = teinter(cv, "#063049", 0.5, "source-in");
    return (this.ombres[i] = cv);
  }

  private tirer(quoi: "jour" | "sombre" | "ombre", ctx: C, x: number, y: number, a: number, k: number, phi: number) {
    const { l, h, n } = this, r = (l + h) * 0.5 * k;
    if (x < -r || y < -r || x > ecran.l + r || y > ecran.h + r) return;
    const cv = this[quoi](n > 1 ? ((Math.floor((phi / TAU) * n) % n) + n) % n : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.scale(k, k);
    ctx.drawImage(cv, -l / 2, -h / 2, l, h);
    ctx.restore();
  }

  /** a : cap ; k : agrandissement ; phi : où l'on en est dans la boucle. */
  poser(ctx: C, x: number, y: number, a: number, k = 1, phi = 0) {
    this.tirer("jour", ctx, x, y, a, k, phi);
  }

  /** Pour les poussières, posées par dizaines : sans tourner, au plus simple. */
  poserDroit(ctx: C, x: number, y: number, k: number) {
    const l = this.l * k, h = this.h * k;
    ctx.drawImage(this.jour(0), x - l / 2, y - h / 2, l, h);
  }

  /** Comme `poser`, pour ce qui vole au-dessus du voile de nuit : s'assombrit avec la nuit. */
  poserAir(ctx: C, x: number, y: number, a: number, k: number, phi: number, nuit: number) {
    if (nuit < 1) this.tirer("jour", ctx, x, y, a, k, phi);
    if (nuit <= 0) return;
    const avant = ctx.globalAlpha;
    ctx.globalAlpha = avant * nuit;
    this.tirer("sombre", ctx, x, y, a, k, phi);
    ctx.globalAlpha = avant;
  }

  poserOmbre(ctx: C, x: number, y: number, a: number, k: number, phi: number, alpha: number) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    this.tirer("ombre", ctx, x, y, a, k, phi);
    ctx.globalAlpha = 1;
  }
}

// ---------- Trajets ----------

/** Une courbe souple qui passe par des points, parcourue à la distance que l'on veut (elle continue tout droit aux bouts). */
class Trajet {
  x = 0;
  y = 0;
  cap = 0;
  readonly longueur: number;
  /** Distance de chacun des points donnés, le long de la courbe. */
  readonly jalons: number[] = [0];
  private xs: number[] = [];
  private ys: number[] = [];
  private ds: number[] = [];
  private caps: number[] = [];

  constructor(p: P2[]) {
    const { xs, ys, ds, caps } = this, n = p.length, PAS = 20;
    xs.push(p[0][0]);
    ys.push(p[0][1]);
    ds.push(0);
    // Catmull-Rom, avec des tangentes proportionnelles à l'écart entre les points (pas de boucle si l'un est tout près)
    const d = (i: number) => Math.sqrt(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])) || 1;
    const tangente = (i: number, axe: 0 | 1) => {
      if (i === 0) return (p[1][axe] - p[0][axe]) / d(0);
      if (i === n - 1) return (p[n - 1][axe] - p[n - 2][axe]) / d(n - 2);
      const a = d(i - 1), b = d(i);
      return (p[i][axe] - p[i - 1][axe]) / a - (p[i + 1][axe] - p[i - 1][axe]) / (a + b) + (p[i + 1][axe] - p[i][axe]) / b;
    };
    for (let i = 0; i < n - 1; i++) {
      const e = d(i);
      const [mx0, my0, mx1, my1] = [tangente(i, 0) * e, tangente(i, 1) * e, tangente(i + 1, 0) * e, tangente(i + 1, 1) * e];
      for (let j = 1; j <= PAS; j++) {
        const t = j / PAS, t2 = t * t, t3 = t2 * t;
        const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2;
        const x = h0 * p[i][0] + h1 * mx0 + h2 * p[i + 1][0] + h3 * mx1;
        const y = h0 * p[i][1] + h1 * my0 + h2 * p[i + 1][1] + h3 * my1;
        const k = xs.length - 1;
        ds.push(ds[k] + Math.hypot(x - xs[k], y - ys[k]));
        xs.push(x);
        ys.push(y);
      }
      this.jalons.push(ds[ds.length - 1]);
    }
    const fin = xs.length - 1;
    for (let k = 0; k <= fin; k++) {
      const a = Math.max(0, k - 1), b = Math.min(fin, k + 1);
      caps.push(Math.atan2(ys[b] - ys[a], xs[b] - xs[a]));
    }
    this.longueur = ds[fin];
  }

  /** Place x, y et cap à la distance s ; `cote` : décalage vers la droite de la marche. */
  lire(s: number, cote = 0) {
    const { xs, ys, ds, caps } = this, fin = ds.length - 1;
    let a = 0, b = fin;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (ds[m] <= s) a = m;
      else b = m;
    }
    const u = clamp01((s - ds[a]) / (ds[b] - ds[a] || 1));
    const cap = (this.cap = caps[a] + angle(caps[b] - caps[a]) * u);
    const dehors = s < 0 ? s : Math.max(0, s - this.longueur);
    this.x = lerp(xs[a], xs[b], u) + Math.cos(cap) * dehors - Math.sin(cap) * cote;
    this.y = lerp(ys[a], ys[b], u) + Math.sin(cap) * dehors + Math.cos(cap) * cote;
    return this;
  }
}

// ---------- Poussières : étoiles, étincelles, gouttes ----------

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  k: number;
  a: number; // décalage du scintillement
  sorte: number;
  t: number;
  max: number;
}

/** Une réserve de petites choses qui brillent puis s'éteignent. Les plus vieilles laissent la place. */
class Poussieres {
  private grains: Grain[] = [];
  private suivant = 0;
  constructor(private combien: number, private frein = 1.2) {}

  semer(x: number, y: number, vx: number, vy: number, k: number, max: number, sorte = 0) {
    let p = this.grains[this.suivant];
    if (!p) this.grains.push((p = {} as Grain));
    this.suivant = (this.suivant + 1) % this.combien;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.k = k;
    p.a = Math.random() * TAU;
    p.sorte = sorte;
    p.t = 0;
    p.max = max;
  }

  avancer(dt: number) {
    const f = Math.exp(-this.frein * dt);
    for (const p of this.grains) {
      if ((p.t += dt) >= p.max) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= f;
      p.vy *= f;
    }
  }

  dessiner(ctx: C, sortes: Planche[], alpha = 1) {
    for (const p of this.grains) {
      if (p.t >= p.max) continue;
      const u = p.t / p.max;
      ctx.globalAlpha = alpha * (1 - u * u) * (0.75 + 0.25 * Math.sin(p.t * 17 + p.a));
      sortes[p.sorte].poserDroit(ctx, p.x, p.y, p.k * (1 - 0.6 * u));
    }
    ctx.globalAlpha = 1;
  }
}

/** Petite étoile à quatre branches, avec son halo. */
const etoile = (S: number, dpr: number, coeur: string, lueur: string) =>
  new Planche(S, dpr, 0.34, 0.34, 1, (c) => {
    halo(c, 0, 0, 0.16, lueur, "rgba(255, 255, 255, 0)");
    c.fillStyle = coeur;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, r = i % 2 ? 0.028 : 0.13;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
  });

/** Le sillage en V de ce qui nage : la pointe au milieu du dessin, les branches vers l'arrière. */
const sillageV = (S: number, dpr: number, l: number, ouverture: number) =>
  new Planche(S, dpr, 2 * l, 2 * ouverture + 0.1, 1, (c) => {
    for (const s of COTES) {
      for (const [k, w, a] of [[1, 0.03, 0.75], [0.62, 0.02, 0.45]]) {
        const d = c.createLinearGradient(0, 0, -l, 0);
        d.addColorStop(0, `rgba(255, 255, 255, ${a})`);
        d.addColorStop(1, "rgba(255, 255, 255, 0)");
        courbe(c, d, w, [0.02 * l, 0.04 * s, -0.3 * l, ouverture * 0.42 * k * s, -l * 0.97, ouverture * k * s]);
      }
    }
  });

/** Un rond dans l'eau, de rayon r, qui s'efface. */
function onde(ctx: C, x: number, y: number, r: number, a: number, w: number) {
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.94, 0, 0, TAU);
  ctx.stroke();
}

// ---------- Ce que tous les passages ont en commun ----------

abstract class Numero {
  protected g!: Geometrie;
  protected S = 1;
  protected dpr = 1;
  protected t = 0;
  protected nuit = 0;
  fini = false;
  readonly corps: Corps[] = [];
  readonly gerbes: Gerbe[] = [];

  adapter(scene: Scene) {
    if (this.g) this.recaler(scene.g.width / this.g.width, scene.g.height / this.g.height);
    this.g = scene.g;
    this.S = scene.S;
    this.dpr = scene.dpr;
    ecran.l = scene.g.width;
    ecran.h = scene.g.height;
    this.preparer();
  }

  avancer(dt: number) {
    this.gerbes.length = 0;
    this.t += dt;
    this.jouer(dt);
  }

  dessinerAir(ctx: C, t: number, nuit: number) {
    this.nuit = nuit;
    this.air(ctx, t);
  }

  /** Une planche à l'échelle de la scène. */
  protected planche(w: number, h: number, n: number, peindre: (c: C, phi: number) => void, o?: OptionsPlanche) {
    return new Planche(this.S, this.dpr, w, h, n, peindre, o);
  }

  /** Tient à jour un corps qui écarte ce qui flotte ; hors de l'écran s'il n'est pas dans l'eau. */
  protected suivre(i: number, x: number, y: number, dt: number, dansLEau = true) {
    const c = (this.corps[i] ??= { x: -9999, y: -9999, vx: 0, vy: 0 });
    const continu = dansLEau && c.x > -9000 && dt > 0;
    c.vx = continu ? (x - c.x) / dt : 0;
    c.vy = continu ? (y - c.y) / dt : 0;
    c.x = dansLEau ? x : -9999;
    c.y = dansLEau ? y : -9999;
  }

  /** La fenêtre a changé de taille : remet à l'échelle les rares positions gardées en px. */
  protected recaler(_kx: number, _ky: number) {}
  /** Planches et trajet, au départ et quand la piscine change de taille : tout le reste ne dépend que du temps. */
  protected abstract preparer(): void;
  protected abstract jouer(dt: number): void;
  plage(_ctx: C, _t: number) {}
  eau(_ctx: C, _t: number) {}
  protected air(_ctx: C, _t: number) {}
}

// ---------- Le Père Noël ----------

const OR = "#f2c14e";
const ROUGE_NOEL = "#d42534";
const PAPIERS: [string, string][] = [
  ["#1f7a4d", "#ffd86b"],
  ["#d42534", "#ffffff"],
  ["#2f6fe0", "#ffe08a"],
  ["#8a4fd0", "#ffd1ec"],
  ["#ffc53d", "#d42534"],
];

/** Un renne au galop dans le ciel : les pattes avant s'étirent quand les pattes arrière se ramassent. */
function dessinerRenne(c: C, phi: number) {
  for (const s of COTES) {
    const xa = 0.35 + 0.13 * Math.sin(phi + 0.4 * s), xb = -0.4 - 0.11 * Math.sin(phi + 2.7 + 0.4 * s);
    courbe(c, "#5b3820", 0.045, [0.16, 0.08 * s, (0.16 + xa) / 2 + 0.03, 0.135 * s, xa, 0.11 * s]);
    courbe(c, "#5b3820", 0.055, [-0.2, 0.08 * s, (-0.2 + xb) / 2, 0.145 * s, xb, 0.115 * s]);
    ovale(c, xa + 0.015, 0.11 * s, 0.036, 0.026, "#24140c");
    ovale(c, xb - 0.015, 0.115 * s, 0.036, 0.026, "#24140c");
  }
  ovale(c, -0.37, 0, 0.065, 0.036, "#fbf3e2");
  forme(c, dos(c, 0.14, "#6b4224", "#a9733f", "#c48f58"), miroir([-0.38, 0.03, -0.31, 0.125, -0.12, 0.115, 0.04, 0.11, 0.17, 0.14, 0.28, 0.1, 0.36,
    0.05]));
  ovale(c, -0.3, 0, 0.05, 0.075, "rgba(250, 240, 220, 0.6)");
  // le tapis de selle et le collier à grelots
  c.beginPath();
  c.moveTo(-0.17, -0.12);
  c.quadraticCurveTo(-0.19, 0, -0.17, 0.12);
  c.lineTo(0.05, 0.115);
  c.quadraticCurveTo(0.03, 0, 0.05, -0.115);
  c.closePath();
  c.fillStyle = ROUGE_NOEL;
  c.fill();
  c.strokeStyle = OR;
  c.lineWidth = 0.022;
  c.stroke();
  // la fourrure claire du cou
  forme(c, "#ecd9b6", miroir([0.18, 0.03, 0.2, 0.115, 0.28, 0.1, 0.38, 0.055, 0.42, 0.02]));
  courbe(c, ROUGE_NOEL, 0.045, [0.175, -0.13, 0.225, 0, 0.175, 0.13]);
  for (const [x, y] of [[0.18, 0.1], [0.197, 0.05], [0.203, 0], [0.197, -0.05], [0.18, -0.1]]) rond(c, x, y, 0.017, "#ffe08a");
  // la tête : oreilles, museau
  for (const s of COTES) ovale(c, 0.37, 0.1 * s, 0.055, 0.024, "#7d4e2b", 1.1 * s);
  forme(c, dos(c, 0.07, "#7a4b2a", "#a06a3c"), miroir([0.33, 0.03, 0.37, 0.068, 0.46, 0.062, 0.54, 0.04, 0.58, 0.03, 0.6, 0.01]));
  ovale(c, 0.555, 0, 0.036, 0.036, "#e2c69c");
  ovale(c, 0.585, 0, 0.018, 0.024, "#24140c");
  for (const s of COTES) ovale(c, 0.465, 0.05 * s, 0.014, 0.01, "#150c07");
  // les bois, par-dessus : c'est à eux qu'on reconnaît un renne
  for (const [couleur, w] of [["#6d4a26", 0.052], ["#f3e2b8", 0.032]] as const) {
    for (const s of COTES) {
      courbe(c, couleur, w, [0.39, 0.035 * s, 0.38, 0.14 * s, 0.31, 0.25 * s, 0.19, 0.3 * s, 0.08, 0.32 * s]);
      courbe(c, couleur, w * 0.85, [0.365, 0.15 * s, 0.42, 0.19 * s, 0.47, 0.2 * s]);
      courbe(c, couleur, w * 0.85, [0.3, 0.245 * s, 0.34, 0.31 * s, 0.38, 0.33 * s]);
      courbe(c, couleur, w * 0.85, [0.2, 0.295 * s, 0.17, 0.35 * s, 0.16, 0.38 * s]);
    }
  }
}

/** Un paquet cadeau vu du dessus. */
function paquet(c: C, x: number, y: number, d: number, a: number, [papier, ruban]: [string, string]) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(d, d);
  c.fillStyle = papier;
  c.beginPath();
  c.roundRect(-0.5, -0.42, 1, 0.84, 0.07);
  c.fill();
  c.fillStyle = "rgba(0, 0, 0, 0.16)";
  c.fillRect(-0.5, 0.24, 1, 0.16);
  c.fillStyle = "rgba(255, 255, 255, 0.2)";
  c.fillRect(-0.44, -0.37, 0.88, 0.1);
  c.fillStyle = ruban;
  c.fillRect(-0.09, -0.42, 0.18, 0.84);
  c.fillRect(-0.5, -0.09, 1, 0.18);
  for (const s of COTES) {
    ovale(c, 0.16 * s, -0.1 * s, 0.2, 0.11, ruban, -0.6);
    ovale(c, 0.17 * s, -0.11 * s, 0.09, 0.04, "rgba(0, 0, 0, 0.22)", -0.6);
  }
  rond(c, 0, 0, 0.09, ruban);
  c.restore();
}

function dessinerTraineau(c: C) {
  // les patins dorés, recourbés devant
  for (const [couleur, w] of [["#8a6414", 0.06], [OR, 0.036]] as const) {
    for (const s of COTES) {
      courbe(c, couleur, w, [-0.66, 0.36 * s, -0.2, 0.375 * s, 0.35, 0.37 * s, 0.6, 0.32 * s, 0.7, 0.23 * s, 0.63, 0.16 * s]);
      courbe(c, couleur, w * 0.9, [-0.42, 0.37 * s, -0.42, 0.28 * s]);
      courbe(c, couleur, w * 0.9, [0.14, 0.37 * s, 0.14, 0.26 * s]);
    }
  }
  // la caisse
  const caisse = miroir([-0.62, 0.12, -0.63, 0.31, -0.5, 0.32, -0.1, 0.32, 0.25, 0.3, 0.46, 0.19, 0.54, 0.06]);
  forme(c, dos(c, 0.32, "#7d0f1b", "#b81d2c", "#e23a48"), caisse);
  contour(c, caisse);
  c.strokeStyle = OR;
  c.lineWidth = 0.034;
  c.stroke();
  forme(c, "#4d0a13", miroir([-0.55, 0.1, -0.55, 0.245, -0.44, 0.255, -0.05, 0.255, 0.2, 0.22, 0.34, 0.1, 0.36, 0.03]));
  c.fillStyle = OR;
  c.beginPath();
  for (let i = 0; i < 10; i++) c.lineTo(0.44 + Math.cos((i / 10) * TAU) * (i % 2 ? 0.022 : 0.05), Math.sin((i / 10) * TAU) * (i % 2 ? 0.022 : 0.05));
  c.closePath();
  c.fill();
  // la hotte qui déborde
  forme(c, "#8a5c31", [-0.6, 0.02, -0.55, 0.22, -0.36, 0.27, -0.16, 0.2, -0.1, 0.02, -0.15, -0.2, -0.36, -0.27, -0.55, -0.2]);
  forme(c, "#a97642", [-0.55, 0.02, -0.51, 0.16, -0.36, 0.21, -0.2, 0.15, -0.16, 0.02, -0.2, -0.15, -0.36, -0.21, -0.51, -0.15]);
  // un sucre d'orge, un ours, des paquets
  courbe(c, "#ffffff", 0.05, [-0.44, 0.1, -0.52, 0.24, -0.6, 0.27, -0.63, 0.2]);
  c.setLineDash([0.035, 0.035]);
  c.lineCap = "butt";
  c.strokeStyle = ROUGE_NOEL;
  c.stroke();
  c.setLineDash([]);
  paquet(c, -0.46, -0.12, 0.2, 0.4, PAPIERS[0]);
  paquet(c, -0.27, 0.13, 0.19, -0.3, PAPIERS[2]);
  paquet(c, -0.26, -0.12, 0.17, 0.9, PAPIERS[4]);
  paquet(c, -0.36, 0.02, 0.17, 0.15, PAPIERS[3]);
  for (const s of COTES) rond(c, -0.47 + 0.05 * s, 0.045, 0.026, "#9c6634");
  rond(c, -0.47, 0.085, 0.058, "#b57a42");
  rond(c, -0.47, 0.115, 0.028, "#e8cda4");
  // le Père Noël
  forme(c, dos(c, 0.24, "#8e1522", "#c81f2f", "#e13a48"), miroir([-0.09, 0.08, -0.08, 0.19, 0.03, 0.245, 0.13, 0.2, 0.17, 0.06]));
  for (const s of COTES) {
    courbe(c, "#a81a28", 0.115, [0.04, 0.195 * s, 0.16, 0.225 * s, 0.27, 0.14 * s]);
    courbe(c, ROUGE_NOEL, 0.085, [0.04, 0.19 * s, 0.16, 0.22 * s, 0.27, 0.135 * s]);
    ovale(c, 0.295, 0.125 * s, 0.032, 0.056, "#ffffff", -0.5 * s);
    ovale(c, 0.345, 0.1 * s, 0.046, 0.042, "#1d5a37");
  }
  forme(c, "#ffffff", miroir([0.05, 0.11, 0.14, 0.13, 0.22, 0.1, 0.27, 0.05, 0.3, 0.015]));
  courbe(c, "rgba(120, 140, 155, 0.5)", 0.01, [0.17, 0.06, 0.25, 0.03]);
  courbe(c, "rgba(120, 140, 155, 0.5)", 0.01, [0.17, -0.06, 0.25, -0.03]);
  ovale(c, 0.12, 0, 0.05, 0.075, "#f2b999");
  for (const s of COTES) ovale(c, 0.165, 0.036 * s, 0.022, 0.042, "#ffffff", 0.5 * s);
  rond(c, 0.158, 0, 0.022, "#e8806c");
  rond(c, 0.02, 0, 0.115, "#f3f6f8");
  forme(c, "#b81d2c", [0.07, 0.06, 0.09, -0.03, 0.02, -0.085, -0.07, -0.05, -0.15, 0.06, -0.17, 0.15, -0.09, 0.13, 0, 0.09]);
  rond(c, 0.02, 0, 0.08, "#dc2f3e");
  ovale(c, 0.035, -0.025, 0.035, 0.022, "rgba(255, 255, 255, 0.28)", -0.5);
  rond(c, -0.155, 0.13, 0.045, "#ffffff");
}

/** Le parachute vu du dessus : des fuseaux rouges et blancs. */
function dessinerParachute(c: C) {
  const N = 12, R = 0.36;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, m = (a + b) / 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    c.quadraticCurveTo(Math.cos(m) * R * 0.93, Math.sin(m) * R * 0.93, Math.cos(b) * R, Math.sin(b) * R);
    c.closePath();
    c.fillStyle = i % 2 ? "#ffffff" : ROUGE_NOEL;
    c.fill();
    c.strokeStyle = "rgba(70, 20, 30, 0.35)";
    c.lineWidth = 0.008;
    c.stroke();
  }
  halo(c, -0.1, -0.12, 0.26, "rgba(255, 255, 255, 0.45)", "rgba(255, 255, 255, 0)");
  rond(c, 0, 0, 0.035, "#8e1522");
}

interface Largage {
  /** Quand le traîneau est à cette fraction de son trajet, il lâche le paquet. */
  quand: number;
  cote: Cote;
  d: number; // où il tombe : distance au bord de l'eau (en S)
  chute: number; // s
  parachute: boolean;
  couleurs: [string, string];
  a: number;
  image: Planche | null;
  t: number; // temps depuis le lâcher ; négatif : pas encore
  x0: number;
  y0: number;
  y: number; // hauteur d'arrivée
}

const FLOTTE = 5.5; // s, un paquet tombé à l'eau flotte puis disparaît

class Traineau extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  private forme = [rand(0.6, 0.75), rand(0.3, 0.44), rand(-0.08, 0.08)];
  private trajet!: Trajet;
  private renne!: Planche;
  private luge!: Planche;
  private voile!: Planche;
  private etoiles!: Planche[];
  private nez!: Planche;
  private lueur!: Planche;
  private poussiere = new Poussieres(64);
  private semis = 0;
  private largages: Largage[] = [];
  private avance = 0; // le long du trajet, en fraction
  private static readonly DUREE = 14.5;
  private static readonly RANGS = [1.32, 2.28, 3.24]; // distance des rennes devant le traîneau, en S
  /** Les rênes : distance devant le traîneau, écart au milieu de l'attelage (en S). */
  private static readonly RENES: P2[] = [
    [0.43, 0.125], [0.7, 0.17], [1, 0.2], [1.3, 0.2], [1.62, 0.19], [1.9, 0.18], [2.15, 0.17], [2.4, 0.165], [2.7, 0.16], [3, 0.14], [3.3, 0.12],
      [3.6, 0.09], [3.86, 0.05],
  ];

  constructor() {
    super();
    const couleurs = [...PAPIERS].sort(() => Math.random() - 0.5);
    const largage = (quand: number, cote: Cote, parachute: boolean, c: [string, string]): Largage => ({
      quand, cote, d: rand(0.9, 1.7), chute: parachute ? 2.6 : 0.95, parachute, couleurs: c, a: rand(0, TAU), image: null, t: -1, x0: 0, y0: 0, y: 0,
    });
    const premier = Math.random() < 0.5;
    this.largages = [largage(rand(0.24, 0.29), this.cote, premier, couleurs[0]), largage(rand(0.8, 0.84), autre(this.cote), !premier, couleurs[1])];
  }

  protected preparer() {
    const { g, S, cote, sens } = this;
    const [f1, f2, milieu] = this.forme;
    // dans un bassin étroit (téléphone), les virages sont plus doux : l'attelage ne doit pas se replier
    const ample = lisse(7, 13, (g.width - 2 * g.wall) / S), haut = lerp(0.47, f1, ample), bas = lerp(0.57, f2, ample);
    const y = (f: number) => (sens > 0 ? 1 - f : f) * g.height;
    const loin = autre(cote);
    // il longe un bord, vire, traverse, et remonte le long de l'autre bord
    this.trajet = new Trajet([
      [auLarge(g, S, cote, 1.05), y(-0.06)],
      [auLarge(g, S, cote, 0.95), y(0.3)],
      [auLarge(g, S, cote, 1.7), y(haut)],
      [g.width / 2, y(0.52 + milieu * ample)],
      [auLarge(g, S, loin, 1.7), y(bas)],
      [auLarge(g, S, loin, 0.95), y(0.72)],
      [auLarge(g, S, loin, 1.05), y(1.06)],
    ]);
    const air = { grossi: 1.12, nuit: 0.72 };
    this.renne = this.planche(1.3, 0.86, 8, dessinerRenne, { ...air, lisere: ["rgba(52, 28, 14, 0.75)", 0.012] });
    this.luge = this.planche(1.56, 0.94, 1, dessinerTraineau, { ...air, grossi: 1.25, lisere: ["rgba(60, 10, 18, 0.7)", 0.012] });
    this.voile = this.planche(0.8, 0.8, 1, dessinerParachute, air);
    this.etoiles = [etoile(S, this.dpr, "#fff8d8", "rgba(255, 205, 90, 0.75)"), etoile(S, this.dpr, "#ffffff", "rgba(190, 225, 255, 0.7)")];
    this.nez = this.planche(0.5, 0.5, 1, (c) => {
      halo(c, 0, 0, 0.24, "rgba(255, 60, 60, 0.75)", "rgba(255, 60, 60, 0.18)", "rgba(255, 60, 60, 0)");
      rond(c, 0, 0, 0.046, "#f0202c");
      rond(c, 0.012, -0.014, 0.015, "#ffd9d9");
    }, { grossi: 1.12 });
    // la nuit, la lueur chaude de ses lanternes
    this.lueur = this.planche(3, 3, 1, (c) => halo(c, 0, 0, 1.5, "rgba(255, 190, 95, 0.6)", "rgba(255, 170, 70, 0.2)", "rgba(255, 160, 60, 0)"));
    for (const l of this.largages) {
      l.image = this.planche(0.46, 0.46, 1, (c) => paquet(c, 0, 0, 0.34, 0, l.couleurs), { lisere: ["rgba(20, 20, 40, 0.5)", 0.01] });
    }
  }

  protected recaler(kx: number, ky: number) {
    for (const l of this.largages) {
      l.x0 *= kx;
      l.y0 *= ky;
      l.y *= ky;
    }
  }

  /** Distance du traîneau le long du trajet ; l'attelage est devant. */
  private get s() {
    const attelage = 4.1 * this.S;
    return lerp(-attelage, this.trajet.longueur + 1 * this.S, this.avance);
  }

  protected jouer(dt: number) {
    const { S, g, trajet } = this;
    this.avance += dt / Traineau.DUREE;
    this.poussiere.avancer(dt);
    // la traînée d'étoiles
    const p = trajet.lire(this.s - 0.75 * S);
    if (this.avance < 1) {
      for (this.semis += dt * 24; this.semis > 1; this.semis--) {
        const l = rand(-0.42, 0.42) * S;
        this.poussiere.semer(
          p.x - Math.sin(p.cap) * l, p.y + Math.cos(p.cap) * l, Math.cos(p.cap) * S * 0.5 + rand(-0.25, 0.25) * S,
            Math.sin(p.cap) * S * 0.5 + rand(-0.25, 0.25) * S,
          rand(0.45, 1.15), rand(0.9, 2.2), Math.random() < 0.3 ? 1 : 0,
        );
      }
    }
    let encore = this.avance < 1;
    this.largages.forEach((l, i) => {
      if (l.t < 0) {
        if (this.avance < l.quand) return;
        const q = trajet.lire(this.s - 0.4 * S);
        l.x0 = q.x;
        l.y0 = q.y;
        l.y = clamp(q.y + Math.sin(q.cap) * S * (l.parachute ? 0.5 : 0.9), 0.1 * g.height, 0.92 * g.height);
        l.t = 0;
      }
      const avant = l.t;
      l.t += dt;
      if (avant < l.chute && l.t >= l.chute) {
        const x = auLarge(g, S, l.cote, l.d);
        this.gerbes.push([x, l.y, l.parachute ? 0.6 : 1.4]);
        if (!l.parachute) this.gerbes.push([x + 0.12 * S, l.y, 0.9], [x - 0.1 * S, l.y + 0.1 * S, 0.9]);
      }
      const flotte = l.t - l.chute;
      this.suivre(i, auLarge(g, S, l.cote, l.d), l.y, dt, flotte > 0 && flotte < FLOTTE);
      if (flotte < FLOTTE) encore = true;
    });
    this.fini = !encore;
  }

  eau(ctx: C, _t: number) {
    const { S, trajet } = this;
    // les ombres qui glissent sur l'eau et sur la plage
    const a = 0.24 * (1 - 0.4 * this.nuit), dx = 0.5 * S, dy = 0.75 * S;
    if (this.avance < 1) {
      const s = this.s;
      trajet.lire(s);
      this.luge.poserOmbre(ctx, trajet.x + dx, trajet.y + dy, trajet.cap, 0.95, 0, a);
      this.attelage((x, y, cap, k, phi) => this.renne.poserOmbre(ctx, x + dx, y + dy, cap, 0.95 * k, phi, a));
    }
    for (const l of this.largages) {
      if (l.t < 0) continue;
      const x = auLarge(this.g, S, l.cote, l.d), u = l.t / l.chute;
      if (u < 1) {
        const [px, py, k] = this.enChute(l, u);
        const image = l.parachute ? this.voile : l.image!;
        image.poserOmbre(ctx, px + dx * (1 - u), py + dy * (1 - u), l.a, k, 0, a);
        continue;
      }
      // il flotte : des ronds dans l'eau, un léger ballottement, puis il s'enfonce
      const f = l.t - l.chute, fin = lisse(FLOTTE - 1.4, FLOTTE, f);
      for (let j = 0; j < 3; j++) {
        const o = (f - j * 0.45) / 1.6;
        if (o > 0 && o < 1) onde(ctx, x, l.y, S * (0.15 + 0.75 * o), 0.6 * (1 - o), 0.025 * S);
      }
      const o = (f % 1.9) / 1.9;
      onde(ctx, x, l.y, S * (0.16 + 0.22 * o), 0.4 * (1 - o) * (1 - fin), 0.016 * S);
      if (l.parachute && f < 1.6) {
        // la toile se pose à côté et disparaît
        ctx.globalAlpha = 0.85 * (1 - lisse(0.3, 1.6, f));
        this.voile.poser(ctx, x + 0.22 * S, l.y - 0.16 * S, l.a, 1 + 0.25 * f);
      }
      const k = 1 - 0.18 * Math.exp(-f * 3) * Math.cos(f * 9) - 0.22 * fin;
      l.image!.poserOmbre(ctx, x + 0.06 * S, l.y + 0.09 * S, l.a, k, 0, 0.16 * (1 - fin));
      ctx.globalAlpha = 1 - fin;
      l.image!.poser(ctx, x, l.y + 0.02 * S * Math.sin(f * 2.4), l.a + 0.16 * Math.sin(f * 1.7) + 0.05 * f, k);
      ctx.globalAlpha = 1;
    }
  }

  private enChute(l: Largage, u: number): [number, number, number] {
    const x = auLarge(this.g, this.S, l.cote, l.d), k = l.parachute ? u : u * (2 - u);
    return [lerp(l.x0, x, k) + (l.parachute ? 0.12 * this.S * Math.sin(l.t * 3.2) * (1 - u) : 0), lerp(l.y0, l.y, k), lerp(1.3, 1, u)];
  }

  /** Les rennes : deux paires, et le premier tout seul devant. */
  private attelage(f: (x: number, y: number, cap: number, k: number, phi: number, premier: boolean) => void) {
    const { S, t, trajet } = this, s = this.s;
    Traineau.RANGS.forEach((rang, i) => {
      const premier = i === 2;
      for (const c of premier ? [0] : COTES) {
        const phi = t * 13 + i * 1.7 + c * 0.6;
        const p = trajet.lire(s + rang * S * 1.12, c * 0.36 * S);
        f(p.x, p.y, p.cap + 0.03 * Math.sin(t * 2.3 + i + c), 1 + 0.02 * Math.sin(phi), phi, premier);
      }
    });
  }

  protected air(ctx: C, t: number) {
    const { S, trajet, nuit } = this;
    this.poussiere.dessiner(ctx, this.etoiles);
    for (const l of this.largages) {
      const u = l.t / l.chute;
      if (l.t < 0 || u >= 1) continue;
      const [x, y, k] = this.enChute(l, u);
      if (l.parachute) {
        // le paquet se balance sous la toile
        const b = 0.2 * S * Math.sin(l.t * 3.2 + 1), bx = x + b, by = y + 0.42 * S * k;
        const ouvert = lisse(0, 0.14, u);
        l.image!.poserAir(ctx, bx, by, l.a, k * 0.86, 0, nuit);
        ctx.strokeStyle = "rgba(70, 50, 50, 0.6)";
        ctx.lineWidth = Math.max(0.6, 0.01 * S);
        ctx.beginPath();
        for (const e of [-0.3, 0, 0.3]) {
          ctx.moveTo(bx, by);
          ctx.lineTo(x + e * S * k * ouvert, y + 0.12 * S);
        }
        ctx.stroke();
        this.voile.poserAir(ctx, x, y, l.a + 0.2 * l.t, k * ouvert, 0, nuit);
      } else l.image!.poserAir(ctx, x, y, l.a + l.t * 5, k, 0, nuit);
    }
    if (this.avance >= 1) return;
    // les rênes, des mains du Père Noël au premier renne
    const s = this.s;
    if (nuit > 0) {
      trajet.lire(s);
      ctx.globalAlpha = nuit * (0.92 + 0.08 * Math.sin(t * 9) * Math.sin(t * 5.3));
      this.lueur.poser(ctx, trajet.x, trajet.y, 0);
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [couleur, w] of [["rgba(50, 20, 12, 0.7)", 0.034], [nuit > 0.5 ? "#a8843a" : "#e9bd58", 0.018]] as const) {
      ctx.strokeStyle = couleur;
      ctx.lineWidth = w * S;
      ctx.beginPath();
      for (const c of COTES) {
        for (const [d, l] of Traineau.RENES) {
          const p = trajet.lire(s + d * S, c * l * S);
          if (d > Traineau.RENES[0][0]) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }
    this.attelage((x, y, cap, k, phi, premier) => {
      this.renne.poserAir(ctx, x, y, cap, k, phi, nuit);
      if (!premier) return;
      const d = 0.6 * 1.12 * S * k;
      this.nez.poser(ctx, x + Math.cos(cap) * d, y + Math.sin(cap) * d, cap, 1 + 0.12 * Math.sin(t * 6) + 0.5 * nuit);
    });
    trajet.lire(s);
    this.luge.poserAir(ctx, trajet.x, trajet.y, trajet.cap + 0.025 * Math.sin(this.t * 2.1), 1 + 0.012 * Math.sin(this.t * 3.4), 0, nuit);
  }
}

// ---------- La sorcière ----------

const NOIR_VIOLET = "#1a1030";
const PEAU_VERTE = "#86c552";

/** La sorcière à plat ventre sur son balai : le chapeau, la cape, les bas rayés, et le chat à l'arrière. */
function dessinerSorciere(c: C, phi: number) {
  const o = (x: number, a = 0.03) => a * Math.sin(phi - x * 7);
  // le balai
  courbe(c, "#3a210f", 0.065, [-0.62, 0, -0.1, 0.014, 0.4, -0.014, 0.98, 0.02]);
  courbe(c, "#9a6631", 0.042, [-0.62, 0, -0.1, 0.014, 0.4, -0.014, 0.98, 0.02]);
  forme(c, "#a8741f", [-0.55, 0.05, -0.72, 0.15, -0.95, 0.2 + o(-0.95), -1.1, 0.14 + o(-1.1), -1.05, 0, -1.12, -0.12 + o(-1.1), -0.95,
    -0.2 + o(-0.95), -0.72, -0.15, -0.55, -0.05]);
  for (let j = -6; j <= 6; j++) {
    const l = 1.13 - 0.012 * Math.abs(j) - (j % 2 ? 0.05 : 0);
    courbe(c, j % 3 ? "#f0c257" : "#cf9632", 0.02, [-0.55, j * 0.008, -0.75, j * 0.022, -l, j * 0.029 + o(-1.05)]);
  }
  courbe(c, "#8b5cf6", 0.045, [-0.58, -0.055, -0.6, 0, -0.58, 0.055]);
  // les jambes en bas rayés, et les souliers pointus
  for (const s of COTES) {
    const pied = 0.17 + 0.02 * Math.sin(phi + s);
    const p = (u: number): P2 => {
      const v = 1 - u;
      return [v * v * -0.12 + 2 * u * v * -0.4 + u * u * -0.66, (v * v * 0.09 + 2 * u * v * 0.24 + u * u * pied) * s];
    };
    c.lineCap = "butt";
    c.lineWidth = 0.068;
    for (let i = 0; i < 12; i++) {
      const a = p(i / 12), b = p((i + 1.06) / 12);
      c.strokeStyle = i % 2 ? "#231536" : "#ff8a2b";
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    forme(c, "#120a20", [-0.63, (pied - 0.045) * s, -0.63, (pied + 0.045) * s, -0.72, (pied + 0.05) * s, -0.84, (pied + 0.03) * s, -0.9,
      (pied + 0.08) * s, -0.82, (pied - 0.02) * s, -0.72, (pied - 0.045) * s]);
    ovale(c, -0.67, pied * s, 0.016, 0.03, OR);
  }
  // la cape au vent, son ourlet déchiré
  const hem: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const y = lerp(0.36, -0.36, i / 10);
    hem.push((i % 2 ? -0.36 : -0.5) - 0.06 * Math.cos(y * 4) + o(y * 2, 0.03), y * (1 + 0.12 * Math.sin(phi + y * 5)));
  }
  const cape = c.createLinearGradient(0.15, 0, -0.5, 0);
  cape.addColorStop(0, "#3b2168");
  cape.addColorStop(1, "#6d3fb4");
  polygone(c, cape, [0.16, 0.12, 0.05, 0.21, -0.14, 0.27 + o(-0.14), ...hem, -0.14, -0.27 + o(-0.14), 0.05, -0.21, 0.16, -0.12]);
  for (const y of [-0.17, -0.06, 0.07, 0.18]) courbe(c, "rgba(20, 8, 44, 0.45)", 0.016, [0.02, y * 0.7, -0.2, y * 1.1 + o(-0.2), -0.42,
    y * 1.5 + o(-0.45)]);
  // les bras tendus vers le manche
  for (const s of COTES) {
    courbe(c, "#2a164d", 0.1, [0.06, 0.16 * s, 0.22, 0.2 * s, 0.4, 0.07 * s]);
    courbe(c, "#4d2c86", 0.066, [0.06, 0.155 * s, 0.22, 0.19 * s, 0.39, 0.07 * s]);
    ovale(c, 0.44 + 0.03 * s, 0.022 * s, 0.042, 0.034, PEAU_VERTE);
  }
  // les cheveux roux, le nez crochu
  for (let j = -4; j <= 4; j++) courbe(c, j % 2 ? "#ff7a2f" : "#d8501c", 0.034, [0.04, 0.035 * j, -0.12, 0.05 * j, -0.27 - 0.02 * (j % 2),
    0.058 * j + o(-0.3 + j * 0.05, 0.035)]);
  ovale(c, 0.245, 0, 0.05, 0.06, PEAU_VERTE);
  forme(c, "#74b443", [0.25, 0.024, 0.31, 0.02, 0.35, 0.004, 0.31, -0.014, 0.25, -0.022]);
  // le chapeau : un grand bord rond, la pointe cassée vers l'arrière
  ovale(c, 0.06, 0, 0.215, 0.215, "#0d0719");
  ovale(c, 0.06, 0, 0.2, 0.2, "#33205a");
  ovale(c, 0.05, 0, 0.165, 0.165, "rgba(10, 4, 24, 0.35)");
  ovale(c, 0.05, 0, 0.13, 0.13, "#ff8a2b");
  const pointe = 0.13 + o(-0.3, 0.02);
  forme(c, "#1c1036", [0.15, 0, 0.12, 0.085, 0.04, 0.108, -0.08, 0.1, -0.22, pointe, -0.31, pointe + 0.08, -0.25, pointe - 0.04, -0.14, -0.02, -0.03,
    -0.09, 0.08, -0.1]);
  forme(c, "#4b2f85", [0.12, 0.02, 0.06, 0.07, -0.06, 0.07, -0.2, pointe - 0.01, -0.1, 0.02, 0.02, -0.03]);
  c.strokeStyle = "#ffd86b";
  c.lineWidth = 0.018;
  c.strokeRect(0.128, -0.035, 0.045, 0.07);
  // le chat, assis sur la paille, la queue en l'air
  const q = Math.sin(phi);
  courbe(c, NOIR_VIOLET, 0.05, [-0.86, 0, -0.98, 0.05 * q, -1.04, 0.13 * q + 0.06, -1.12, 0.1 * q + 0.12]);
  ovale(c, -0.79, 0, 0.125, 0.088, NOIR_VIOLET);
  ovale(c, -0.8, 0, 0.085, 0.045, "#372653");
  for (const s of COTES) {
    ovale(c, -0.68, 0.055 * s, 0.04, 0.024, NOIR_VIOLET);
    polygone(c, NOIR_VIOLET, [-0.66, 0.03 * s, -0.635, 0.108 * s, -0.59, 0.05 * s]);
    polygone(c, "#e88bb5", [-0.645, 0.05 * s, -0.633, 0.088 * s, -0.612, 0.056 * s]);
  }
  rond(c, -0.625, 0, 0.076, NOIR_VIOLET);
  for (const s of COTES) {
    ovale(c, -0.59, 0.03 * s, 0.02, 0.016, "#f6ee5a");
    ovale(c, -0.587, 0.03 * s, 0.014, 0.005, "#120a20");
  }
}

/** La lanterne-citrouille pendue au bout du balai. */
function dessinerCitrouille(c: C) {
  ovale(c, 0, 0, 0.1, 0.11, "#d9600f");
  for (const s of COTES) ovale(c, 0, 0.045 * s, 0.092, 0.05, "#f27d1c");
  ovale(c, 0, 0, 0.098, 0.036, "#ff9c3a");
  // le visage découpé, tourné vers l'arrière pour qu'on le voie venir
  for (const s of COTES) polygone(c, "#fff3a6", [0.062, 0.04 * s, 0.018, 0.066 * s, 0.018, 0.016 * s]);
  polygone(c, "#fff3a6", [-0.012, 0.07, -0.03, 0.045, -0.018, 0.028, -0.036, 0, -0.018, -0.028, -0.03, -0.045, -0.012, -0.07, -0.05, -0.045, -0.066,
    0, -0.05, 0.045]);
}

class Sorciere extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  private forme = [rand(-0.06, 0.06), rand(-0.08, 0.08), rand(0.85, 1.15)];
  private trajet!: Trajet;
  private image!: Planche;
  private lanterne!: Planche;
  private lueur!: Planche;
  private etincelles!: Planche[];
  private poussiere = new Poussieres(80, 1.6);
  private semis = 0;
  private avance = 0;
  private lacet = 0;
  private static readonly DUREE = 11.5;

  protected preparer() {
    const { g, S, cote, sens } = this;
    const [a, b, r] = this.forme, loin = autre(cote), h = g.height;
    const y = (f: number) => (sens > 0 ? f : 1 - f) * h;
    // un looping au-dessus du bord, puis elle file vers l'autre côté en ondulant
    const cx = auLarge(g, S, cote, 1.2), cy = y(0.46 + a), R = r * S * sens;
    this.trajet = new Trajet([
      [auLarge(g, S, cote, -3), y(0.04 + a)],
      [auLarge(g, S, cote, -0.3), y(0.17 + a)],
      [cx - cote * R * sens, cy],
      [cx, cy + R],
      [cx + cote * R * sens, cy],
      [cx, cy - R],
      [cx - cote * 2.2 * S, cy - 0.35 * R],
      [g.width / 2, y(0.62 + b)],
      [auLarge(g, S, loin, 2), y(0.44 + b)],
      [auLarge(g, S, loin, 0.95), y(0.66 + b)],
      [auLarge(g, S, loin, -0.4), y(0.86 + b)],
      [auLarge(g, S, loin, -3), y(0.98 + b)],
    ]);
    const air = { grossi: 1.25, nuit: 0.7 };
    this.image = this.planche(2.4, 1.05, 8, dessinerSorciere, { ...air, lisere: ["#9a6bff", 0.016] });
    this.lanterne = this.planche(0.3, 0.3, 1, dessinerCitrouille, { grossi: 1.25, lisere: ["rgba(80, 30, 4, 0.7)", 0.01] });
    this.lueur = this.planche(1.6, 1.6, 1, (c) => halo(c, 0, 0, 0.8, "rgba(255, 170, 60, 0.75)", "rgba(255, 130, 30, 0.22)",
      "rgba(255, 120, 20, 0)"));
    this.etincelles = [etoile(S, this.dpr, "#f1e4ff", "rgba(160, 90, 255, 0.85)"), etoile(S, this.dpr, "#fff0c2", "rgba(255, 140, 40, 0.8)")];
  }

  private get s() {
    return lerp(0.5 * this.S, this.trajet.longueur, this.avance);
  }

  protected jouer(dt: number) {
    const { S, trajet } = this;
    this.avance += dt / Sorciere.DUREE;
    this.poussiere.avancer(dt);
    // elle penche dans les virages
    const cap0 = trajet.lire(this.s - 0.2 * S).cap;
    this.lacet = lerp(this.lacet, clamp(angle(trajet.lire(this.s + 0.2 * S).cap - cap0) * 0.5, -0.3, 0.3), 1 - Math.exp(-6 * dt));
    const p = trajet.lire(this.s - 1.15 * S);
    for (this.semis += dt * 34; this.semis > 1; this.semis--) {
      const l = rand(-0.2, 0.2) * S;
      this.poussiere.semer(
        p.x - Math.sin(p.cap) * l, p.y + Math.cos(p.cap) * l, Math.cos(p.cap) * 0.4 * S + rand(-0.3, 0.3) * S, Math.sin(p.cap) * 0.4 * S + rand(-0.3,
          0.3) * S,
        rand(0.35, 1), rand(0.6, 1.5), Math.random() < 0.25 ? 1 : 0,
      );
    }
    this.fini = this.avance >= 1;
  }

  eau(ctx: C) {
    const { S, trajet } = this;
    trajet.lire(this.s);
    this.image.poserOmbre(ctx, trajet.x + 0.5 * S, trajet.y + 0.75 * S, trajet.cap + this.lacet, 0.92, this.t * 11, 0.28 * (1 - 0.35 * this.nuit));
  }

  protected air(ctx: C, t: number) {
    const { S, trajet, nuit } = this;
    this.poussiere.dessiner(ctx, this.etincelles);
    trajet.lire(this.s);
    const { x, y } = trajet, a = trajet.cap + this.lacet, k = 1 + 0.03 * Math.sin(t * 2.6);
    this.image.poserAir(ctx, x, y, a, k, this.t * 11, nuit);
    // la citrouille éclaire même la nuit
    const d = 1.2 * S * k, ox = x + Math.cos(a) * d, oy = y + Math.sin(a) * d;
    ctx.globalAlpha = (0.35 + 0.65 * nuit) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3));
    this.lueur.poser(ctx, ox, oy, 0);
    ctx.globalAlpha = 1;
    this.lanterne.poser(ctx, ox, oy, a + 0.25 * Math.sin(t * 4), k);
  }
}

// ---------- La cane et ses canetons ----------

/** Les pattes palmées qui pagaient sous l'eau. */
function pattes(c: C, phi: number, x: number, y: number, r: number) {
  for (const s of COTES) ovale(c, x + 0.9 * r * Math.sin(phi + (s > 0 ? 0 : Math.PI)), y * s, r, 0.72 * r, "rgba(240, 132, 32, 0.6)");
}

function dessinerCane(c: C, phi: number) {
  pattes(c, phi, -0.14, 0.13, 0.055);
  // la queue, le corps, les plumes en écailles
  forme(c, "#e6d3b2", miroir([-0.2, 0.08, -0.32, 0.075, -0.4, 0.03]));
  const corps = miroir([-0.34, 0.04, -0.25, 0.115, -0.08, 0.158, 0.08, 0.15, 0.2, 0.09, 0.27, 0.04]);
  forme(c, dos(c, 0.17, "#8a6239", "#b98c59", "#d8b27e"), corps);
  c.save();
  contour(c, corps);
  c.clip();
  c.strokeStyle = "rgba(84, 54, 28, 0.75)";
  c.lineWidth = 0.012;
  for (let x = 0.18; x > -0.1; x -= 0.055) {
    for (let y = -0.15; y <= 0.151; y += 0.06) {
      c.beginPath();
      c.arc(x, y + (Math.round(x / 0.055) % 2) * 0.03, 0.03, 1.8, 4.5);
      c.stroke();
    }
  }
  c.restore();
  // les ailes repliées, avec leur miroir bleu
  for (const s of COTES) {
    const aile = [0.1, 0.055 * s, 0.07, 0.138 * s, -0.1, 0.163 * s, -0.24, 0.095 * s, -0.37, 0.018 * s, -0.16, 0.014 * s];
    forme(c, "#916a41", aile);
    contour(c, aile);
    c.strokeStyle = "rgba(70, 44, 22, 0.8)";
    c.lineWidth = 0.012;
    c.stroke();
    courbe(c, "#ffffff", 0.05, [-0.05, 0.122 * s, -0.12, 0.12 * s, -0.19, 0.094 * s]);
    courbe(c, "#2b57d6", 0.03, [-0.055, 0.122 * s, -0.12, 0.12 * s, -0.185, 0.096 * s]);
    courbe(c, "rgba(70, 44, 22, 0.6)", 0.012, [0.04, 0.06 * s, -0.1, 0.07 * s, -0.24, 0.035 * s]);
  }
}

function dessinerTeteCane(c: C) {
  forme(c, "#f2921f", [0.12, 0.045, 0.19, 0.036, 0.25, 0.048, 0.28, 0, 0.25, -0.048, 0.19, -0.036, 0.12, -0.045]);
  forme(c, "#a35a10", miroir([0.15, 0.006, 0.18, 0.018, 0.23, 0.01, 0.24, 0.003]));
  ovale(c, -0.01, 0, 0.09, 0.056, "#b98c59");
  ovale(c, 0.08, 0, 0.088, 0.074, "#dcb988");
  ovale(c, 0.07, 0, 0.088, 0.032, "#5f4022");
  for (const s of COTES) {
    courbe(c, "#5f4022", 0.014, [0.145, 0.045 * s, 0.07, 0.064 * s, 0.01, 0.056 * s]);
    rond(c, 0.108, 0.055 * s, 0.016, "#150c07");
    rond(c, 0.113, 0.058 * s, 0.006, "#ffffff");
  }
}

/** Un caneton : une boule jaune à dos brun. `ailes` : il se presse, ses moignons d'ailes battent. */
function dessinerCaneton(c: C, phi: number, ailes: boolean) {
  pattes(c, phi, -0.06, 0.062, 0.03);
  if (ailes) {
    for (const s of COTES) ovale(c, -0.03, (0.105 + 0.02 * Math.sin(phi * 2)) * s, 0.026, 0.06, "#f0b92b", 0.5 * s * Math.sin(phi * 2));
  }
  forme(c, "#f2bd2c", miroir([-0.16, 0.012, -0.11, 0.065, -0.02, 0.092, 0.05, 0.075, 0.09, 0.03]));
  ovale(c, -0.02, 0, 0.09, 0.066, "#ffd84d");
  ovale(c, -0.05, 0, 0.075, 0.03, "#8d6a2a");
  if (!ailes) for (const s of COTES) ovale(c, -0.02, 0.066 * s, 0.045, 0.016, "#d99f1f", -0.2 * s);
  forme(c, "#f2811f", miroir([0.14, 0.024, 0.19, 0.026, 0.215, 0.01]));
  rond(c, 0.1, 0, 0.064, "#ffdf62");
  ovale(c, 0.085, 0, 0.045, 0.02, "#8d6a2a");
  for (const s of COTES) rond(c, 0.125, 0.04 * s, 0.011, "#150c07");
}

class Canards extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  private combien = pick([5, 6]);
  private forme = [0, 1, 2, 3, 4].map(() => rand(-0.28, 0.28));
  private trajet!: Trajet;
  private cane!: Planche;
  private tete!: Planche;
  private caneton!: Planche;
  private presse!: Planche;
  private vague!: Planche;
  private petiteVague!: Planche;
  private avance = 0;
  private duree = 17;

  protected preparer() {
    const { g, S, cote, sens } = this, h = g.height;
    const y = (f: number) => (sens > 0 ? f : 1 - f) * h;
    // ils longent le bord en se promenant, d'un bout à l'autre de l'écran
    const bord = [1.15, 1.5, 0.95, 1.55, 1.1].map((d, i) => d + this.forme[i]);
    this.trajet = new Trajet(bord.map((d, i) => [auLarge(g, S, cote, d), y(-0.04 + 0.27 * i)]));
    this.duree = clamp(this.trajet.longueur / (0.95 * S) + 3, 13, 18);
    const o: OptionsPlanche = { lisere: ["rgba(60, 34, 12, 0.7)", 0.009] };
    this.cane = this.planche(0.9, 0.5, 6, dessinerCane, o);
    this.tete = this.planche(0.62, 0.24, 1, dessinerTeteCane, o);
    this.caneton = this.planche(0.48, 0.32, 6, (c, phi) => dessinerCaneton(c, phi, false), o);
    this.presse = this.planche(0.48, 0.36, 6, (c, phi) => dessinerCaneton(c, phi, true), o);
    this.vague = sillageV(S, this.dpr, 1.15, 0.42);
    this.petiteVague = sillageV(S, this.dpr, 0.5, 0.17);
  }

  /** Le petit dernier : très en retard, il finit par se dépêcher. */
  private get retard() {
    return 1.5 * (1 - lisse(0.42, 0.62, this.avance)) + 0.12 * Math.sin(this.avance * 40) * lisse(0.6, 0.7, this.avance);
  }
  private get sePresse() {
    return this.avance > 0.43 && this.avance < 0.6;
  }

  /** Distance de chacun le long du trajet : 0 la cane, puis les canetons. */
  private rang(i: number) {
    const file = (0.62 + 0.42 * this.combien + 1.5) * this.S;
    const s = lerp(-0.6 * this.S, this.trajet.longueur + file, this.avance);
    if (!i) return s;
    return s - (0.28 + 0.42 * i + (i === this.combien ? this.retard : 0.03 * Math.sin(this.t * 1.3 + i * 2))) * this.S;
  }

  /** Petit saut quand il passe par-dessus une ligne de flotteurs. */
  private saut(y: number) {
    const { g, S } = this, d = (((y - g.top) % g.laneH) + g.laneH) % g.laneH;
    return bosse(-0.16 * S, 0.16 * S, d > g.laneH / 2 ? d - g.laneH : d);
  }

  protected jouer(dt: number) {
    const { S } = this;
    this.avance += dt / this.duree;
    for (let i = 0; i <= this.combien; i++) {
      const p = this.trajet.lire(this.rang(i));
      if (i === 0 || i === 3) this.suivre(i ? 1 : 0, p.x, p.y, dt);
      if (i === this.combien && this.sePresse && Math.random() < dt * 14) {
        this.gerbes.push([p.x - Math.cos(p.cap) * 0.14 * S, p.y - Math.sin(p.cap) * 0.14 * S, 0.35]);
      }
    }
    this.fini = this.avance >= 1;
  }

  eau(ctx: C, _t: number) {
    const { S, trajet, t, combien } = this;
    for (let i = combien; i >= 0; i--) {
      const p = trajet.lire(this.rang(i)), petit = i > 0, vite = i === combien && this.sePresse;
      const phi = t * (vite ? 24 : petit ? 11 : 7) + i;
      const cote = petit ? 0.035 * S * Math.sin(t * 2.1 + i * 1.9) : 0;
      const x = p.x - Math.sin(p.cap) * cote, y = p.y + Math.cos(p.cap) * cote;
      const a = p.cap + (petit ? 0.12 : 0.05) * Math.sin(t * (vite ? 9 : 2.4) + i * 1.3);
      const h = this.saut(y), k = (1 + 0.09 * h) * (petit ? 1 + 0.02 * Math.sin(t * 3 + i) : 1);
      const image = !petit ? this.cane : vite ? this.presse : this.caneton;
      image.poserOmbre(ctx, x + (0.05 + 0.05 * h) * S, y + (0.08 + 0.08 * h) * S, a, 1, phi, 0.2);
      ctx.globalAlpha = 0.85 - 0.5 * h;
      (petit ? this.petiteVague : this.vague).poser(ctx, x + Math.cos(a) * (petit ? 0.12 : 0.2) * S, y + Math.sin(a) * (petit ? 0.12 : 0.2) * S, a,
        vite ? 1.35 : 1);
      ctx.globalAlpha = 1;
      image.poser(ctx, x, y, a, k, phi);
      if (petit) continue;
      // la cane se retourne pour attendre le dernier
      const u = this.avance, regard = 1.45 * (lisse(0.24, 0.27, u) - lisse(0.33, 0.36, u) + lisse(0.44, 0.47, u) - lisse(0.55, 0.58, u));
      const b = a + regard * this.cote * this.sens + 0.1 * Math.sin(t * 1.7), av = 0.23 * S * k + 0.02 * S * Math.sin(t * 7);
      this.tete.poser(ctx, x + Math.cos(a) * av, y + Math.sin(a) * av, b, k);
    }
  }
}

// ---------- Le chien et sa balle ----------

const DORE = ["#b57a30", "#dca04a", "#efc47c"];

/** Tête de golden vue du dessus, l'origine au cou. ecart : les oreilles qui s'envolent ; langue : il court. */
function teteChien(c: C, ecartD: number, ecartG: number, langue: boolean) {
  if (langue) ovale(c, 0.185, 0.045, 0.045, 0.022, "#f0788c", 0.35);
  ovale(c, 0.05, 0, 0.115, 0.098, "#dca04a");
  forme(c, "#f1cf95", miroir([0.09, 0.03, 0.12, 0.062, 0.2, 0.05, 0.25, 0.034, 0.262, 0.01]));
  ovale(c, 0.04, 0, 0.09, 0.05, "#efc47c");
  for (const [s, e] of [[1, ecartD], [-1, ecartG]] as const) {
    forme(c, "#a9691f", [0.09, 0.06 * s, 0.1, 0.1 * s, 0.05 - 0.05 * e, (0.15 + 0.08 * e) * s, -0.02 - 0.05 * e, (0.15 + 0.1 * e) * s, -0.02,
      0.09 * s, 0.03, 0.062 * s]);
    rond(c, 0.125, 0.047 * s, 0.017, "#1c110a");
    rond(c, 0.13, 0.051 * s, 0.006, "#ffffff");
  }
  ovale(c, 0.248, 0, 0.024, 0.029, "#1c110a");
  ovale(c, 0.254, -0.008, 0.008, 0.007, "rgba(255, 255, 255, 0.6)");
}

/** La queue en panache, qui remue. */
function queueChien(c: C, q: number, x = -0.3) {
  for (const [couleur, w] of [["#b57a30", 0.1], ["#efc47c", 0.062]] as const) courbe(c, couleur, w, [x, 0, x - 0.12, 0.02 * q, x - 0.23, 0.12 * q,
    x - 0.3, 0.15 * q]);
}

function corpsChien(c: C, e: number, decal = 0) {
  forme(c, dos(c, 0.16, ...DORE), miroir([-0.34 * e, 0.05, -0.28 * e, 0.135, -0.1 * e, 0.12, 0.06 * e, 0.128, 0.2 * e, 0.15, 0.3 * e, 0.1, 0.35 * e,
    0.05]));
  for (let j = 0; j < 9; j++) {
    const x = lerp(-0.26, 0.22, j / 8) * e, y = (j % 3 - 1) * 0.062 + decal;
    courbe(c, j % 2 ? "rgba(255, 236, 200, 0.75)" : "rgba(150, 94, 30, 0.45)", 0.014, [x, y, x - 0.035, y + 0.006, x - 0.07,
      y + 0.016 * (j % 3 - 1)]);
  }
}

function dessinerChienCourt(c: C, phi: number) {
  const e = 1 + 0.07 * Math.sin(phi);
  for (const s of COTES) {
    const av = 0.36 + 0.13 * Math.sin(phi + 0.35 * s), ar = -0.36 - 0.14 * Math.sin(phi + 0.35 * s + 0.3);
    courbe(c, "#c98f3f", 0.07, [0.2 * e, 0.09 * s, (0.2 + av) / 2, 0.14 * s, av, 0.12 * s]);
    courbe(c, "#c98f3f", 0.08, [-0.22 * e, 0.09 * s, (ar - 0.22) / 2, 0.16 * s, ar, 0.13 * s]);
    ovale(c, av + 0.02, 0.12 * s, 0.042, 0.034, "#f1cf95");
    ovale(c, ar - 0.01, 0.13 * s, 0.042, 0.034, "#f1cf95");
  }
  queueChien(c, Math.sin(phi * 2), -0.3 * e);
  corpsChien(c, e);
  courbe(c, "#e0323f", 0.045, [0.3 * e, -0.105, 0.34 * e, 0, 0.3 * e, 0.105]);
  c.translate(0.36 * e, 0);
  const o = 0.5 + 0.5 * Math.sin(phi + 1);
  teteChien(c, o, o, true);
}

/** Dans l'eau, on ne voit bien que la tête et le haut du dos ; les pattes pagaient dessous. */
function dessinerChienNage(c: C, phi: number) {
  c.globalAlpha = 0.5;
  for (const s of COTES) {
    const a = 0.34 + 0.1 * Math.sin(phi + (s > 0 ? 0 : Math.PI)), b = -0.34 + 0.09 * Math.sin(phi + (s > 0 ? Math.PI : 0));
    courbe(c, "#a8772f", 0.065, [0.16, 0.09 * s, 0.26, 0.17 * s, a, 0.15 * s]);
    ovale(c, a + 0.02, 0.15 * s, 0.045, 0.038, "#d9b67a");
    courbe(c, "#a8772f", 0.065, [-0.2, 0.08 * s, -0.28, 0.14 * s, b, 0.12 * s]);
  }
  queueChien(c, 0.7 * Math.sin(phi * 0.5 + 1));
  c.globalAlpha = 0.72;
  corpsChien(c, 1);
  c.globalAlpha = 1;
  forme(c, "#dca04a", miroir([-0.24, 0.02, -0.16, 0.06, 0.05, 0.075, 0.2, 0.1, 0.32, 0.07, 0.36, 0.03]));
  courbe(c, "rgba(255, 236, 200, 0.7)", 0.018, [-0.16, 0, 0, 0.012, 0.18, 0]);
  courbe(c, "#e0323f", 0.045, [0.3, -0.09, 0.335, 0, 0.3, 0.09]);
  c.translate(0.36, 0);
  teteChien(c, 0.1, 0.1, false);
}

/** Il s'ébroue : le corps roule d'un côté à l'autre, les oreilles volent, le poil est en pétard. */
function dessinerChienEbroue(c: C, phi: number) {
  const r = Math.sin(phi), q = Math.sin(phi - 1.4);
  for (const s of COTES) {
    ovale(c, 0.22, 0.15 * s, 0.05, 0.04, "#f1cf95");
    ovale(c, -0.26, 0.15 * s, 0.05, 0.04, "#f1cf95");
  }
  queueChien(c, 1.3 * q);
  for (const [couleur, k] of [["#b57a30", 1], ["#dca04a", 0.88]] as const) {
    const poil: number[] = [];
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU, touffe = i % 2 ? 0.88 : 1.14 + 0.12 * Math.sin(i * 5.3) + 0.14 * r * Math.sin(a);
      const tourne = a + (i % 2 ? 0 : 0.09 * r);
      poil.push(-0.01 + 0.34 * k * Math.cos(tourne) * (0.85 + 0.15 * touffe), 0.16 * k * Math.sin(tourne) * touffe);
    }
    polygone(c, couleur, poil);
  }
  c.save();
  c.translate(0, 0.03 * r);
  corpsChien(c, 0.97, 0.05 * r);
  c.restore();
  courbe(c, "#e0323f", 0.045, [0.29, -0.1 + 0.02 * r, 0.33, 0.02 * r, 0.29, 0.1 + 0.02 * r]);
  c.translate(0.34, 0.03 * r);
  c.rotate(0.42 * Math.sin(phi + 0.9));
  const v = Math.sin(phi + 0.6);
  teteChien(c, 1.1 + 0.8 * v, 1.1 - 0.8 * v, false);
}

function dessinerBalle(c: C) {
  rond(c, 0, 0, 0.075, "#b9d420");
  rond(c, -0.008, -0.01, 0.064, "#d9f03a");
  c.beginPath();
  c.arc(0, 0, 0.072, 0, TAU);
  c.clip();
  c.strokeStyle = "#ffffff";
  c.lineWidth = 0.015;
  for (const s of COTES) {
    c.beginPath();
    c.arc(0.092 * s, 0, 0.062, 0, TAU);
    c.stroke();
  }
}

class Chien extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  /** Il ressort de l'autre côté du bassin, ou plus loin du même côté. */
  private traverse = Math.random() < 0.5;
  private forme = [rand(0.24, 0.36), rand(0.3, 0.42), rand(0.6, 0.72), rand(1.45, 1.9)];
  private trajet!: Trajet;
  private court!: Planche;
  private nage!: Planche;
  private ebroue!: Planche;
  private balle!: Planche;
  private vague!: Planche;
  private goutte!: Planche;
  private gouttes = new Poussieres(70, 2.6);
  /** 0 il court, 1 il saute, 2 vers la balle, 3 vers le bord, 4 il sort, 5 il s'ébroue, 6 il repart. */
  private phase = 0;
  private f = 0; // où il en est dans la phase
  private semis = 0;
  private plouf = false;
  private static readonly VITESSES = [4.8, 3.6, 1.9, 1.75, 1.7, 0, 4.4]; // S/s
  private static readonly LANCER = 1.7; // s, la balle arrive dans l'eau

  protected preparer() {
    const { g, S, cote, sens } = this, h = g.height;
    const y = (f: number) => (sens > 0 ? f : 1 - f) * h;
    const [y1, y2, y3, large] = this.forme;
    const loin = this.traverse ? autre(cote) : cote;
    const saut = yLibre(g, cote, ligneA(g, sens > 0 ? y1 : 1 - y1));
    const sortie = yLibre(g, loin, ligneA(g, this.traverse ? (sens > 0 ? y2 + 0.14 : 0.86 - y2) : sens > 0 ? y3 : 1 - y3));
    const balle = this.traverse ? sortie - sens * 1.1 * S : lerp(saut, sortie, 0.52);
    this.trajet = new Trajet([
      [couloir(g, S, cote), y(0) - sens * 1.2 * S],
      [couloir(g, S, cote) - cote * 0.12 * S, saut - sens * 0.75 * S],
      [xEau(g, cote) + cote * 0.1 * S, saut - sens * 0.12 * S],
      [auLarge(g, S, cote, 1.15), saut + sens * 0.3 * S],
      [auLarge(g, S, loin, this.traverse ? 1.7 : large), balle],
      [auLarge(g, S, loin, 0.3), sortie],
      [xPlage(g, loin, 1.2), sortie + sens * 0.1 * S],
      [couloir(g, S, loin), sortie + sens * 1.4 * S],
      [couloir(g, S, loin), y(1) + sens * 1.2 * S],
    ]);
    const o: OptionsPlanche = { lisere: ["rgba(88, 52, 14, 0.75)", 0.011] };
    this.court = this.planche(1.36, 0.6, 8, dessinerChienCourt, o);
    this.nage = this.planche(1.36, 0.56, 8, dessinerChienNage);
    this.ebroue = this.planche(1.36, 0.76, 8, dessinerChienEbroue, o);
    this.balle = this.planche(0.2, 0.2, 1, dessinerBalle, { lisere: ["rgba(70, 90, 0, 0.7)", 0.009] });
    this.vague = sillageV(S, this.dpr, 1.3, 0.5);
    this.goutte = this.planche(0.12, 0.12, 1, (c) => {
      rond(c, 0, 0, 0.042, "rgba(120, 190, 215, 0.95)");
      rond(c, -0.01, -0.012, 0.022, "#ffffff");
    });
  }

  private get s() {
    const j = this.trajet.jalons;
    const [a, b] = [[0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6], [6, 8]][this.phase];
    return lerp(j[a], j[b], this.f);
  }

  protected jouer(dt: number) {
    const { S, trajet } = this, s0 = this.s, avant = this.phase;
    this.gouttes.avancer(dt);
    if (this.t > 0.25) {
      const j = trajet.jalons, [a, b] = [[0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6], [6, 8]][this.phase];
      if (this.phase === 5) this.f += dt / 1.7;
      else {
        // il se dépêche quand la balle est de l'autre côté du bassin, il prend son temps quand elle est tout près
        const nage = this.phase === 2 || this.phase === 3;
        const v = Chien.VITESSES[this.phase] * (!nage ? 1 : !this.traverse ? 0.72 : this.phase === 2 ? Math.max(1, (j[4] - j[3]) / S / 9) : 1);
        // il ne part pas avant la balle, et ralentit en arrivant sur elle
        const lent = this.phase === 0 ? lerp(0.75, 1, this.f) : this.phase === 2 ? 1 - 0.45 * lisse(0.85, 1, this.f) : 1;
        this.f += (v * lent * S * dt) / Math.max(1, j[b] - j[a]);
      }
      if (this.f >= 1) {
        this.f = 0;
        this.phase++;
      }
    }
    if (this.phase > 6) {
      this.phase = 6;
      this.f = 1;
      this.fini = true;
      return;
    }
    if (!this.plouf && this.t >= Chien.LANCER) {
      this.plouf = true;
      const [x, y] = this.ici();
      this.gerbes.push([x, y, 0.6]);
    }
    const p = trajet.lire(this.s), c = Math.cos(p.cap), n = Math.sin(p.cap);
    if (avant === 1 && this.phase === 2) {
      // plat ventre !
      for (const [d, l, f] of [[0.25, 0, 1.5], [0, 0.28, 1.3], [0, -0.28, 1.3], [-0.3, 0, 1]]) this.gerbes.push([p.x + (c * d - n * l) * S,
        p.y + (n * d + c * l) * S, f]);
    }
    if (avant === 3 && this.phase === 4) this.gerbes.push([p.x, p.y, 0.9]);
    if (this.phase === 2 || this.phase === 3) {
      // l'eau remuée devant les pattes
      if (Math.random() < dt * 11) this.gerbes.push([p.x + (c * 0.3 - n * rand(-0.2, 0.2)) * S, p.y + (n * 0.3 + c * rand(-0.2, 0.2)) * S, 0.35]);
    }
    if (this.phase === 5) {
      const force = bosse(0, 1, this.f);
      for (this.semis += dt * 60 * force; this.semis > 1; this.semis--) {
        const cote = pick(COTES), d = rand(-0.3, 0.45) * S, v = rand(1.2, 3.4) * S * cote, l = 0.12 * S * cote;
        this.gouttes.semer(p.x + c * d - n * l, p.y + n * d + c * l, -n * v + rand(-0.5, 0.5) * S, c * v + rand(-0.5, 0.5) * S, rand(0.5, 1.3),
          rand(0.35, 0.75));
      }
    }
    this.suivre(0, p.x, p.y, s0 === this.s ? 0 : dt, this.phase >= 2 && this.phase <= 3);
  }

  /** Où est la balle : lancée, à l'eau, puis dans la gueule. */
  private ici(): [number, number, number] {
    const { S, g, trajet, t } = this, j = trajet.jalons;
    if (this.phase >= 3) {
      const p = trajet.lire(this.s), d = (this.phase === 5 ? 0.6 : 0.64) * S;
      return [p.x + Math.cos(p.cap) * d, p.y + Math.sin(p.cap) * d, 0];
    }
    // elle flotte là où la gueule l'attrapera
    const p = trajet.lire(j[4]), bx = p.x + Math.cos(p.cap) * 0.6 * S, by = p.y + Math.sin(p.cap) * 0.6 * S;
    const u = clamp01(t / Chien.LANCER);
    if (u >= 1) return [bx + 0.02 * S * Math.sin(t * 1.7), by + 0.03 * S * Math.sin(t * 2.3), 0];
    const cote = this.traverse ? autre(this.cote) : this.cote;
    return [lerp(xEau(g, cote) + cote * (g.wall + 0.3 * S), bx, u), lerp(by - this.sens * 1.8 * S, by, u), Math.sin(Math.PI * u)];
  }

  private chien(ctx: C) {
    const { S, trajet, t, phase } = this, p = trajet.lire(this.s), { x, y, cap } = p;
    if (phase === 2 || phase === 3) {
      const a = cap + 0.05 * Math.sin(t * 7);
      this.nage.poserOmbre(ctx, x + 0.07 * S, y + 0.11 * S, a, 1, t * 13, 0.16);
      ctx.globalAlpha = 0.9;
      this.vague.poser(ctx, x + Math.cos(a) * 0.46 * S, y + Math.sin(a) * 0.46 * S, a);
      ctx.globalAlpha = 1;
      this.nage.poser(ctx, x, y, a, 1 + 0.012 * Math.sin(t * 13), t * 13);
    } else if (phase === 5) {
      const secoue = lisse(0.08, 0.2, this.f) * (1 - lisse(0.82, 0.95, this.f));
      this.court.poserOmbre(ctx, x + 0.05 * S, y + 0.07 * S, cap, 1, 0, 0.22);
      if (secoue > 0.05) this.ebroue.poser(ctx, x, y, cap + 0.06 * secoue * Math.sin(t * 38 + 2), 1, t * 38);
      else this.court.poser(ctx, x, y, cap, 1, 0);
    } else {
      // le saut : il grandit, son ombre s'écarte
      const h = phase === 1 ? Math.sin(Math.PI * this.f) : phase === 4 ? 0.35 * bosse(0, 0.7, this.f) : 0;
      const phi = phase === 1 ? 1.2 : phase === 4 ? t * 9 : t * 17;
      this.court.poserOmbre(ctx, x + (0.05 + 0.3 * h) * S, y + (0.07 + 0.45 * h) * S, cap, 1, phi, 0.22);
      this.court.poser(ctx, x, y, cap, 1 + 0.22 * h, phi);
    }
  }

  private poserBalle(ctx: C) {
    const { S, t } = this, [x, y, h] = this.ici();
    if (this.phase < 3 && t >= Chien.LANCER) {
      const o = ((t - Chien.LANCER) % 1.5) / 1.5;
      onde(ctx, x, y, S * (0.08 + 0.4 * o), 0.5 * (1 - o), 0.018 * S);
    }
    if (this.phase < 3) this.balle.poserOmbre(ctx, x + (0.03 + 0.5 * h) * S, y + (0.04 + 0.75 * h) * S, 0, 1, 0, 0.22);
    this.balle.poser(ctx, x, y, t < Chien.LANCER ? t * 9 : 0.3 * Math.sin(t), 1.15 + 0.7 * h);
  }

  plage(ctx: C) {
    if (this.phase === 1 || this.phase === 2 || this.phase === 3) return;
    this.chien(ctx);
    if (this.phase >= 3) this.poserBalle(ctx);
  }

  eau(ctx: C) {
    if (this.phase >= 1 && this.phase <= 3) this.chien(ctx);
    if (this.phase <= 3) this.poserBalle(ctx);
    if (this.phase >= 5) this.gouttes.dessiner(ctx, [this.goutte]);
  }
}

// ---------- Le flamant gonflable ----------

const PEAUX = ["#efc09b", "#d79a6e", "#b27650", "#8a573a", "#f3cdb0"];

/** La bouée : un gros anneau rose brillant, les ailes et la queue, et le cou qui se dresse devant. */
function dessinerFlamant(c: C) {
  // la queue
  for (const [a, l] of [[0.5, 0.2], [-0.5, 0.2], [0, 0.27]]) ovale(c, -0.66 - 0.03 * Math.cos(a), 0.15 * Math.sin(a * 2), l, 0.09,
    a ? "#f0588f" : "#ff86b3", Math.PI - a);
  // l'anneau
  const R = 0.64, r = 0.29;
  const anneau = c.createRadialGradient(-0.03, -0.04, r, 0, 0, R);
  for (const [i, k] of [[0, "#d63d78"], [0.16, "#f56a9d"], [0.42, "#ffa9c8"], [0.58, "#ffbdd5"], [0.8, "#ff7fae"], [1,
    "#d43a76"]] as const) anneau.addColorStop(i, k);
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.arc(0, 0, r, 0, TAU, true);
  c.fillStyle = anneau;
  c.fill();
  // les soudures du plastique, et le reflet du soleil
  c.strokeStyle = "rgba(190, 40, 95, 0.35)";
  c.lineWidth = 0.012;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    c.beginPath();
    c.moveTo(Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02));
    c.lineTo(Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02));
    c.stroke();
  }
  // les ailes, en plumes qui se chevauchent
  for (const s of COTES) {
    for (const [x, y, l, k] of [[-0.3, 0.66, 0.25, "#e8447f"], [-0.17, 0.63, 0.25, "#f7659b"], [-0.02, 0.58, 0.24, "#ff8ab5"]] as const) {
      ovale(c, x, y * s, l, 0.1, "rgba(150, 20, 70, 0.35)", (Math.PI - 0.55) * s);
      ovale(c, x + 0.015, (y - 0.012) * s, l, 0.095, k, (Math.PI - 0.55) * s);
    }
  }
  c.lineCap = "round";
  for (const [a, b, w, o] of [[-2.7, -1.75, 0.05, 0.75], [-1.6, -1.5, 0.05, 0.75], [0.6, 1.1, 0.03, 0.35]]) {
    c.strokeStyle = `rgba(255, 255, 255, ${o})`;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, 0.5, a, b);
    c.stroke();
  }
}

/** Le cou en S et la tête, par-dessus la bouée : le bec noir et blanc dit tout de suite « flamant ». */
function dessinerCouFlamant(c: C) {
  const cou = [-0.02, 0, 0.16, 0.05, 0.34, 0.06, 0.45, -0.06, 0.42, -0.2];
  courbe(c, "#cf3873", 0.215, cou);
  courbe(c, "#ff78aa", 0.18, cou);
  courbe(c, "#ffb3cf", 0.06, cou.map((v, i) => v + (i % 2 ? -0.035 : 0.02)));
  forme(c, "#14181f", [0.33, -0.44, 0.26, -0.5, 0.15, -0.5, 0.09, -0.42, 0.13, -0.4, 0.22, -0.4]);
  forme(c, "#fff4ee", [0.42, -0.4, 0.34, -0.49, 0.25, -0.485, 0.24, -0.41, 0.32, -0.35]);
  ovale(c, 0.41, -0.3, 0.125, 0.135, "#cf3873", 0.3);
  ovale(c, 0.41, -0.3, 0.11, 0.12, "#ff78aa", 0.3);
  ovale(c, 0.44, -0.27, 0.04, 0.055, "#ffb3cf", 0.3);
  rond(c, 0.365, -0.325, 0.034, "#ffffff");
  rond(c, 0.36, -0.33, 0.021, "#14181f");
}

/** Le vacancier, allongé au milieu : lunettes de soleil, chapeau de paille, pieds sur la bouée. */
function dessinerVacancier(c: C, peau: string, maillot: string) {
  const ombre = "rgba(120, 20, 60, 0.28)";
  // jambes croisées
  courbe(c, ombre, 0.12, [0.14, 0.08, 0.34, 0.14, 0.52, 0.06]);
  courbe(c, peau, 0.095, [0.1, 0.08, 0.32, 0.12, 0.54, -0.02]);
  courbe(c, "rgba(60, 20, 10, 0.25)", 0.11, [0.12, -0.07, 0.32, -0.09, 0.52, 0.05]);
  courbe(c, peau, 0.095, [0.1, -0.08, 0.32, -0.1, 0.54, 0.04]);
  ovale(c, 0.575, 0.055, 0.03, 0.055, peau, -0.3);
  ovale(c, 0.57, -0.035, 0.03, 0.05, peau, 0.3);
  // le bras qui se repose
  courbe(c, ombre, 0.09, [-0.26, 0.17, -0.12, 0.43, 0.1, 0.46]);
  courbe(c, peau, 0.075, [-0.26, 0.15, -0.14, 0.4, 0.08, 0.43]);
  ovale(c, 0.1, 0.43, 0.04, 0.032, peau);
  // le torse, le maillot à fleurs
  forme(c, peau, miroir([-0.36, 0.05, -0.33, 0.165, -0.24, 0.19, -0.08, 0.14, 0.06, 0.14, 0.12, 0.06]));
  courbe(c, "rgba(60, 20, 10, 0.2)", 0.012, [-0.2, 0, -0.04, 0]);
  forme(c, maillot, miroir([-0.05, 0.12, -0.03, 0.155, 0.1, 0.155, 0.23, 0.17, 0.24, 0.03, 0.14, 0.01]));
  for (const [x, y] of [[0.03, 0.07], [0.1, -0.05], [0.16, 0.12], [0.02, -0.11], [0.18, -0.11]]) {
    for (let i = 0; i < 5; i++) rond(c, x + 0.018 * Math.cos((i / 5) * TAU), y + 0.018 * Math.sin((i / 5) * TAU), 0.012, "#ffffff");
    rond(c, x, y, 0.009, "#ffcf3f");
  }
  // le chapeau de paille, sous la tête renversée
  rond(c, -0.52, 0, 0.215, "#a87a2c");
  rond(c, -0.52, 0, 0.202, "#f0cd7e");
  c.strokeStyle = "rgba(168, 122, 44, 0.55)";
  c.lineWidth = 0.01;
  for (const r of [0.185, 0.165, 0.145]) {
    c.beginPath();
    c.arc(-0.52, 0, r, 0, TAU);
    c.stroke();
  }
  c.strokeStyle = "#e0323f";
  c.lineWidth = 0.035;
  c.beginPath();
  c.arc(-0.52, 0, 0.118, 0, TAU);
  c.stroke();
  // la tête, visage au soleil
  courbe(c, peau, 0.08, [-0.4, 0, -0.32, 0]);
  ovale(c, -0.52, 0, 0.09, 0.09, "#5a3517");
  ovale(c, -0.475, 0, 0.098, 0.084, peau);
  for (const s of COTES) {
    ovale(c, -0.5, 0.036 * s, 0.024, 0.032, "#10161f");
    ovale(c, -0.508, 0.028 * s, 0.007, 0.012, "rgba(255, 255, 255, 0.75)");
  }
  courbe(c, "#10161f", 0.01, [-0.505, -0.07, -0.51, 0, -0.505, 0.07]);
  ovale(c, -0.462, 0, 0.016, 0.01, "rgba(120, 50, 30, 0.35)");
  courbe(c, "#a33a34", 0.013, [-0.432, -0.03, -0.413, 0, -0.432, 0.03]);
}

/** Le bras qui tient le cocktail ; l'origine à l'épaule. */
function dessinerCocktail(c: C, peau: string) {
  courbe(c, "rgba(120, 20, 60, 0.28)", 0.085, [0.01, -0.01, 0.1, -0.23, 0.29, -0.29]);
  courbe(c, peau, 0.075, [0, 0, 0.08, -0.25, 0.28, -0.31]);
  rond(c, 0.35, -0.33, 0.082, "rgba(255, 255, 255, 0.9)");
  rond(c, 0.35, -0.33, 0.066, "#ff9a2e");
  rond(c, 0.335, -0.345, 0.04, "#ffc04a");
  rond(c, 0.375, -0.31, 0.022, "rgba(255, 255, 255, 0.7)");
  courbe(c, "#e0323f", 0.018, [0.36, -0.32, 0.45, -0.25]);
  // la petite ombrelle
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? "#ffffff" : "#28b4c8";
    c.beginPath();
    c.moveTo(0.32, -0.4);
    c.arc(0.32, -0.4, 0.07, (i / 8) * TAU, ((i + 1) / 8) * TAU);
    c.closePath();
    c.fill();
  }
  ovale(c, 0.27, -0.315, 0.036, 0.045, peau, 0.4);
}

class Flamant extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  private peau = pick(PEAUX);
  private maillot = pick(["#1f8fd6", "#17a37a", "#f47b20", "#7c3aed"]);
  private forme = [rand(-0.1, 0.1), rand(-0.1, 0.1), rand(-0.1, 0.1), rand(0, TAU), pick([-1, 1]) * rand(0.17, 0.25)];
  private trajet!: Trajet;
  private bouee!: Planche;
  private cou!: Planche;
  private vacancier!: Planche;
  private bras!: Planche;
  private avance = 0;
  private static readonly DUREE = 20;

  protected preparer() {
    const { g, S, cote, sens } = this, [a, b, d] = this.forme;
    const y = (f: number) => (sens > 0 ? f : 1 - f) * g.height;
    const m = S * 1.1; // il entre et sort tout entier
    this.trajet = new Trajet([
      [auLarge(g, S, cote, 1.25 + a), y(0) - sens * m],
      [auLarge(g, S, cote, 1.15 + b), y(0.3)],
      [auLarge(g, S, cote, 1.4 + d), y(0.62)],
      [auLarge(g, S, cote, 1.15 + a), y(1) + sens * m],
    ]);
    const bord: [string, number] = ["rgba(120, 14, 62, 0.75)", 0.01];
    this.bouee = this.planche(2, 1.6, 1, dessinerFlamant, { lisere: bord });
    this.cou = this.planche(1.16, 1.2, 1, dessinerCouFlamant, { lisere: bord });
    this.vacancier = this.planche(1.6, 1.1, 1, (c) => dessinerVacancier(c, this.peau, this.maillot), { lisere: ["rgba(60, 24, 12, 0.6)", 0.007] });
    this.bras = this.planche(1.1, 1.1, 1, (c) => dessinerCocktail(c, this.peau), { lisere: ["rgba(60, 24, 12, 0.6)", 0.007] });
  }

  protected jouer(dt: number) {
    this.avance += dt / Flamant.DUREE;
    const p = this.trajet.lire(this.avance * this.trajet.longueur);
    this.suivre(0, p.x, p.y, dt);
    this.fini = this.avance >= 1;
  }

  eau(ctx: C) {
    const { S, t } = this, p = this.trajet.lire(this.avance * this.trajet.longueur);
    // il tourne doucement, dans un sens puis un peu dans l'autre, et se balance
    const a = this.forme[3] + this.forme[4] * t + 0.22 * Math.sin(t * 0.5);
    const k = 1 + 0.008 * Math.sin(t * 1.6), c = Math.cos(a), n = Math.sin(a);
    const x = p.x + 0.03 * S * Math.sin(t * 0.9), y = p.y + 0.03 * S * Math.cos(t * 1.1);
    for (let j = 0; j < 2; j++) {
      const o = (t * 0.32 + j * 0.5) % 1;
      onde(ctx, x, y, S * (0.64 + 0.42 * o), 0.42 * (1 - o) * Math.min(1, o * 5), 0.022 * S);
    }
    this.bouee.poserOmbre(ctx, x + 0.1 * S, y + 0.15 * S, a, k, 0, 0.24);
    this.bouee.poser(ctx, x, y, a, k);
    this.vacancier.poser(ctx, x + c * 0.02 * S, y + n * 0.02 * S, a, k);
    // de temps en temps, il boit une gorgée
    const gorgee = lisse(0.3, 0.42, (t / 7) % 1) - lisse(0.62, 0.74, (t / 7) % 1);
    this.bras.poser(ctx, x + (c * -0.25 + n * 0.15) * S, y + (n * -0.25 - c * 0.15) * S, a - 1.05 * gorgee, k * (1 - 0.12 * gorgee));
    // le cou monte vers nous : son ombre tombe plus loin, et il se balance
    const b = a + 0.05 * Math.sin(t * 1.3), cx = x + c * 0.48 * S * k, cy = y + n * 0.48 * S * k;
    this.cou.poserOmbre(ctx, cx + 0.16 * S, cy + 0.22 * S, b, 1, 0, 0.2);
    this.cou.poser(ctx, cx, cy, b, k * 1.04);
  }
}

// ---------- Les manchots ----------

/** Un manchot sur le ventre. Les ailerons battent ; les pattes suivent. */
function dessinerManchot(c: C, phi: number) {
  const f = Math.sin(phi);
  for (const s of COTES) {
    forme(c, "#f08c1e", [-0.27, 0.03 * s, -0.36, 0.05 * s + 0.01 * f, -0.42, 0.1 * s, -0.38, 0.03 * s, -0.42, 0.01 * s, -0.3, 0.01 * s]);
    forme(c, "#1d2836", [0.13, 0.1 * s, 0.1, 0.17 * s, -0.02 - 0.05 * f, (0.29 + 0.03 * f) * s, -0.13 - 0.06 * f, (0.3 + 0.05 * f) * s,
      -0.09 - 0.03 * f, 0.21 * s, 0, 0.12 * s]);
  }
  // le ventre blanc dépasse sur les côtés, le dos ardoise
  forme(c, "#ffffff", miroir([-0.32, 0.04, -0.24, 0.13, -0.04, 0.182, 0.12, 0.165, 0.23, 0.09, 0.26, 0.03]));
  forme(c, dos(c, 0.15, "#18222f", "#33465c", "#4a6078"), miroir([-0.36, 0.025, -0.25, 0.1, -0.04, 0.145, 0.12, 0.132, 0.24, 0.08, 0.28, 0.03]));
  // la tête noire, les joues d'or, le bec
  forme(c, "#f08c1e", miroir([0.36, 0.028, 0.43, 0.022, 0.49, 0.008]));
  courbe(c, "#18222f", 0.02, [0.38, 0, 0.47, 0]);
  ovale(c, 0.3, 0, 0.105, 0.092, "#141b26");
  for (const s of COTES) {
    courbe(c, "#ffc83d", 0.036, [0.32, 0.075 * s, 0.26, 0.092 * s, 0.2, 0.07 * s]);
    ovale(c, 0.345, 0.05 * s, 0.017, 0.013, "#ffffff");
    rond(c, 0.349, 0.051 * s, 0.008, "#0a0e14");
  }
  ovale(c, 0.28, -0.025, 0.04, 0.02, "rgba(255, 255, 255, 0.22)", -0.4);
}

/** Le bonnet et les lunettes du dernier : il est venu s'entraîner. */
function dessinerBonnetManchot(c: C) {
  ovale(c, 0.29, 0, 0.1, 0.1, "#b3202c");
  ovale(c, 0.285, 0, 0.09, 0.092, "#e0323f");
  courbe(c, "#ffffff", 0.018, [0.2, 0, 0.375, 0]);
  ovale(c, 0.28, -0.045, 0.035, 0.016, "rgba(255, 255, 255, 0.5)", -0.2);
  courbe(c, "#0b2a3d", 0.018, [0.355, -0.085, 0.378, 0, 0.355, 0.085]);
  for (const s of COTES) ovale(c, 0.372, 0.043 * s, 0.024, 0.03, "#5fd0ee");
}

class Manchots extends Numero {
  private cote: Cote = pick([-1, 1]);
  private sens = pick([-1, 1]);
  private combien = pick([3, 4]);
  private forme = [rand(0.3, 0.48), rand(0.35, 0.65), rand(-0.12, 0.12), pick([-1, 1])];
  private trajet!: Trajet;
  private manchot!: Planche;
  private bonnet!: Planche;
  private trainee!: Planche;
  private avant: boolean[] = []; // en l'air à l'image d'avant : pour les gerbes
  private static readonly ECART = 0.62; // s, entre deux manchots

  protected preparer() {
    const { g, S, cote, sens } = this, loin = autre(cote), [f1, f2, f3, sortie] = this.forme, h = g.height;
    const y1 = yLibre(g, cote, ligneA(g, sens > 0 ? f1 : 1 - f1)), y2 = yLibre(g, loin, ligneA(g, f2));
    this.trajet = new Trajet([
      [couloir(g, S, cote), sens > 0 ? -S : h + S],
      [couloir(g, S, cote) - cote * 0.18 * S, y1 - sens * 0.7 * S],
      [xEau(g, cote) + cote * 0.05 * S, y1],
      [auLarge(g, S, cote, 1.35), y1 + sens * 0.7 * S],
      [auLarge(g, S, cote, 1.35), y1 + sens * 2.3 * S],
      [auLarge(g, S, cote, 2.7), y1 + sens * 3.3 * S],
      [g.width / 2, (y1 + y2) / 2 + f3 * h],
      [auLarge(g, S, loin, 1.8), y2 - sortie * 0.75 * S],
      [xEau(g, loin) + loin * 0.05 * S, y2],
      [couloir(g, S, loin) - loin * 0.18 * S, y2 + sortie * 0.7 * S],
      [couloir(g, S, loin), sortie > 0 ? h + S : -S],
    ]);
    this.manchot = this.planche(1.06, 0.8, 8, dessinerManchot, { lisere: ["rgba(10, 18, 30, 0.8)", 0.009] });
    this.bonnet = this.planche(1.06, 0.8, 1, dessinerBonnetManchot);
    this.trainee = this.planche(1.6, 0.34, 1, (c) => {
      // les bulles que laisse une torpille
      for (let i = 0; i < 46; i++) {
        const u = i / 46;
        c.globalAlpha = 0.7 * (1 - u);
        rond(c, 0.75 - 1.5 * u, Math.sin(i * 12.9) * (0.03 + 0.1 * u), 0.012 + 0.02 * Math.abs(Math.sin(i * 4.7)), "#ffffff");
      }
      c.globalAlpha = 1;
    });
  }

  /** Où en est le manchot i : sur la plage il glisse, dans l'eau il file ; le dernier hésite au bord. */
  private distance(i: number) {
    const { S } = this, j = this.trajet.jalons, bord = j[2] - 0.42 * S;
    let t = this.t - i * Manchots.ECART;
    const v1 = 3.9 * S, v2 = Math.max(4.4 * S, (j[8] - j[2]) / 4.6);
    const t1 = bord / v1;
    if (t < t1) return v1 * t;
    t -= t1;
    // un petit temps d'arrêt avant de plonger ; le dernier regarde l'eau, puis se jette
    const arret = i === this.combien - 1 ? 1.5 : 0.12;
    if (t < arret) return bord + (arret > 1 ? 0.05 * S * Math.sin(t * 9) * bosse(0.3, 1.3, t) : 0);
    t -= arret;
    const t2 = (j[8] - bord) / v2;
    if (t < t2) return bord + v2 * t;
    return j[8] + 3.6 * S * (t - t2);
  }

  /** Hauteur au-dessus de l'eau : le plongeon, des bonds dans le bassin, et le dernier pour remonter sur la plage. */
  private hauteur(s: number) {
    const { S } = this, j = this.trajet.jalons, bond = 1.5 * S, a = s - j[2] + 0.4 * S, b = j[8] + 0.45 * S - s;
    if (a < 0 || b < 0) return -1; // sur la plage
    if (a < bond) return bosse(0, bond, a);
    if (b < bond) return bosse(0, bond, b);
    // des bonds réguliers, calés sur les deux bords
    const libre = j[8] - j[2] + 0.85 * S - 2 * bond, n = Math.max(1, Math.round(libre / (3.1 * S)));
    const u = ((a - bond) / libre) * n, pas = libre / n, d = (u - Math.floor(u)) * pas - (pas - bond) * 0.5;
    return d > 0 && d < bond ? bosse(0, bond, d) : 0;
  }

  protected jouer(dt: number) {
    const { S, trajet } = this;
    let encore = false;
    for (let i = 0; i < this.combien; i++) {
      const s = this.distance(i), h = this.hauteur(s), p = trajet.lire(s), vole = h > 0;
      if (s < trajet.longueur) encore = true;
      const plage = h < 0;
      if (vole !== !!this.avant[i] && !plage && s > trajet.jalons[2]) {
        const dernier = i === this.combien - 1 && s < trajet.jalons[3];
        this.gerbes.push([p.x, p.y, vole ? 0.8 : dernier ? 1.5 : 1.1]);
        if (dernier && !vole) this.gerbes.push([p.x + 0.2 * S, p.y + 0.1 * S, 1.3], [p.x - 0.2 * S, p.y - 0.1 * S, 1.3]);
      }
      this.avant[i] = vole;
      this.suivre(i, p.x, p.y, dt, h === 0);
    }
    this.fini = !encore;
  }

  private dessiner(ctx: C, surPlage: boolean) {
    const { S, trajet, t } = this;
    for (let i = this.combien - 1; i >= 0; i--) {
      const s = this.distance(i), h = this.hauteur(s);
      if (h < 0 !== surPlage || s < -S || s > trajet.longueur) continue;
      const { x, y, cap } = trajet.lire(s), dernier = i === this.combien - 1;
      const hesite = dernier && Math.abs(s - trajet.jalons[2] + 0.42 * S) < 0.06 * S;
      const phi = h < 0 ? (hesite ? t * 22 : t * 5 + i) : h > 0 ? 1.2 : t * 24 + i;
      const k = 1 + 0.26 * Math.max(0, h), a = cap + (hesite ? 0.12 * Math.sin(t * 6) : h < 0 ? 0.05 * Math.sin(t * 7 + i * 2) : 0);
      if (h === 0) {
        // sous l'eau : une torpille et ses bulles
        this.manchot.poserOmbre(ctx, x + 0.05 * S, y + 0.08 * S, a, 1, phi, 0.12);
        ctx.globalAlpha = 0.85;
        this.trainee.poser(ctx, x - Math.cos(a) * 0.95 * S, y - Math.sin(a) * 0.95 * S, a);
        ctx.globalAlpha = 0.72;
      } else this.manchot.poserOmbre(ctx, x + (0.04 + 0.32 * Math.max(0, h)) * S, y + (0.06 + 0.48 * Math.max(0, h)) * S, a, 1, phi, 0.22);
      this.manchot.poser(ctx, x, y, a, k, phi);
      if (dernier) this.bonnet.poser(ctx, x, y, a, k);
      ctx.globalAlpha = 1;
    }
  }

  plage(ctx: C) {
    this.dessiner(ctx, true);
  }

  eau(ctx: C) {
    this.dessiner(ctx, false);
  }
}

// ---------- Le nageur fantôme ----------

/** Un drap qui nage le dos crawlé, avec bonnet et lunettes ; il s'effiloche vers les pieds. */
function dessinerFantome(c: C, phi: number) {
  const o = (x: number, a: number) => a * Math.sin(phi - x * 6);
  // les bras tournent en moulin : dans l'air (devant) on les voit bien, dans l'eau (derrière) à peine
  for (const [s, d] of [[1, 0], [-1, Math.PI]]) {
    const b = (((phi + d) % TAU) + TAU) % TAU, u = b / TAU, air = u < 0.55;
    const x = 0.42 * Math.cos(air ? (1 - u / 0.55) * Math.PI : ((u - 0.55) / 0.45) * Math.PI),
      y = 0.15 + (air ? 0.1 : 0.24) * Math.sin(air ? (u / 0.55) * Math.PI : ((u - 0.55) / 0.45) * Math.PI);
    c.globalAlpha = air ? 0.95 : 0.45;
    const main: P2 = [0.24 + x, y * s], creux: P2 = [0.24 + x * 0.5, (y * 0.5 + 0.12) * s];
    courbe(c, "#9fc6de", 0.15, [0.24, 0.13 * s, creux[0], creux[1], main[0], main[1]]);
    courbe(c, "#ffffff", 0.12, [0.24, 0.13 * s, creux[0], creux[1], main[0], main[1]]);
    c.globalAlpha = 1;
  }
  // le drap
  const drap = c.createLinearGradient(0.4, 0, -0.85, 0);
  for (const [i, k] of [[0, "rgba(255, 255, 255, 0.98)"], [0.5, "rgba(244, 251, 255, 0.92)"], [0.8, "rgba(214, 236, 248, 0.6)"], [1,
    "rgba(190, 222, 240, 0)"]] as const) drap.addColorStop(i, k);
  const bas: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const y = lerp(0.24, -0.24, i / 8);
    bas.push((i % 2 ? -0.62 : -0.88) + o(y * 3, 0.05), y * 1.25 + o(-0.8 + y, 0.035));
  }
  forme(c, drap, [0.36, 0.13, 0.26, 0.21, 0.02, 0.2 + o(0, 0.012), -0.3, 0.23 + o(-0.3, 0.025), ...bas, -0.3, -0.23 + o(-0.3, 0.025), 0.02,
    -0.2 + o(0, 0.012), 0.26, -0.21, 0.36, -0.13]);
  for (const y of [-0.13, 0.02, 0.14]) courbe(c, "rgba(130, 172, 200, 0.5)", 0.02, [0.16, y * 0.8, -0.15, y + o(-0.15, 0.02), -0.5, y * 1.3 + o(-0.5,
    0.04)]);
  // la tête, renversée vers l'avant : bonnet, lunettes, bouche ronde
  ovale(c, 0.44, 0, 0.165, 0.15, "#ffffff");
  c.save();
  c.beginPath();
  c.ellipse(0.44, 0, 0.168, 0.153, 0, 0, TAU);
  c.clip();
  ovale(c, 0.59, 0, 0.13, 0.19, "#ff8a2b");
  courbe(c, "#d9600f", 0.014, [0.48, -0.14, 0.455, 0, 0.48, 0.14]);
  ovale(c, 0.55, -0.06, 0.03, 0.05, "rgba(255, 255, 255, 0.45)", 0.3);
  c.restore();
  courbe(c, "#1b2436", 0.022, [0.42, -0.15, 0.43, 0, 0.42, 0.15]);
  for (const s of COTES) {
    ovale(c, 0.42, 0.058 * s, 0.045, 0.05, "#1b2436");
    ovale(c, 0.42, 0.058 * s, 0.03, 0.035, "#8a5cff");
    ovale(c, 0.432, 0.046 * s, 0.01, 0.014, "#ffffff");
  }
  ovale(c, 0.335, 0, 0.03, 0.04, "#1b2436");
}

class Fantome extends Numero {
  private cote: Cote = pick([-1, 1]);
  private hauteurLigne = rand(0.22, 0.8);
  private y = 0;
  private image!: Planche;
  private lueur!: Planche;
  private brumes!: Planche[];
  private brume = new Poussieres(46, 0.8);
  private semis = 0;
  private avance = 0;
  private static readonly DUREE = 12;

  protected preparer() {
    const { g, S } = this;
    this.y = yLigne(g, ligneA(g, this.hauteurLigne));
    this.image = this.planche(2, 0.96, 12, dessinerFantome, { grossi: 1.12, lisere: ["rgba(70, 116, 160, 0.4)", 0.012] });
    this.lueur = this.planche(2.6, 2.6, 1, (c) => {
      c.scale(1, 0.62);
      halo(c, 0, 0, 1.3, "rgba(190, 235, 255, 0.55)", "rgba(150, 190, 255, 0.18)", "rgba(150, 170, 255, 0)");
    });
    this.brumes = [this.planche(0.5, 0.5, 1, (c) => halo(c, 0, 0, 0.25, "rgba(240, 250, 255, 0.8)", "rgba(215, 236, 250, 0.35)",
      "rgba(200, 225, 245, 0)")), etoile(S, this.dpr, "#ffffff", "rgba(150, 120, 255, 0.7)")];
  }

  /** Il apparaît près d'un bord, traverse, et s'évapore juste avant l'autre mur. */
  private get x() {
    const { g, S, cote } = this;
    return lerp(auLarge(g, S, cote, 0.75), auLarge(g, S, autre(cote), 1.15), lerp(this.avance, lisse(0, 1, this.avance), 0.8));
  }
  private get force() {
    return lisse(0, 0.1, this.avance) * (1 - lisse(0.88, 0.99, this.avance));
  }

  protected jouer(dt: number) {
    const { S } = this;
    this.avance += dt / Fantome.DUREE;
    this.brume.avancer(dt);
    const dir = -this.cote, fin = this.avance > 0.86;
    if (this.avance < 1) {
      for (this.semis += dt * (fin || this.avance < 0.08 ? 26 : 6); this.semis > 1; this.semis--) {
        const x = this.x + (fin ? rand(-0.7, 0.6) : -0.7) * S * dir;
        this.brume.semer(x, this.y + rand(-0.22, 0.22) * S, rand(-0.25, 0.25) * S, rand(-0.45, 0.1) * S, rand(0.5, 1.3), rand(0.9, 1.9),
          Math.random() < 0.2 ? 1 : 0);
      }
    }
    this.fini = this.avance >= 1.12;
  }

  eau(ctx: C) {
    this.image.poserOmbre(ctx, this.x + 0.25 * this.S, this.y + 0.4 * this.S, this.cote > 0 ? Math.PI : 0, 0.95, this.t * 5, 0.12 * this.force);
  }

  protected air(ctx: C, t: number) {
    const { S, nuit, force } = this, a = (this.cote > 0 ? Math.PI : 0) + 0.04 * Math.sin(t * 1.4);
    const y = this.y + 0.05 * S * Math.sin(t * 1.9), k = 1 + 0.03 * Math.sin(t * 1.3) + 0.25 * lisse(0.88, 1, this.avance);
    this.brume.dessiner(ctx, this.brumes, 0.8);
    if (force <= 0) return;
    ctx.globalAlpha = force * (0.3 + 0.7 * nuit) * (0.85 + 0.15 * Math.sin(t * 3.1));
    this.lueur.poser(ctx, this.x, y, a);
    ctx.globalAlpha = force * (0.84 + 0.06 * Math.sin(t * 2.3) - 0.1 * nuit);
    this.image.poser(ctx, this.x, y, a, k, this.t * 5);
    ctx.globalAlpha = 1;
  }
}

// ---------- Le drone de la télé ----------

const BRAS_DRONE: P2[] = [[0.27, 0.27], [0.27, -0.27], [-0.27, 0.27], [-0.27, -0.27]];

function dessinerDrone(c: C, retourne: boolean) {
  // les bras et les moteurs
  for (const [x, y] of BRAS_DRONE) {
    courbe(c, "#151c26", 0.075, [x * 0.25, y * 0.25, x, y]);
    courbe(c, "#3d4a5a", 0.03, [x * 0.3, y * 0.3 - 0.012, x * 0.9, y * 0.9 - 0.012]);
    rond(c, x, y, 0.06, "#151c26");
    rond(c, x, y, 0.038, "#7c8b9b");
  }
  // la caméra, à l'avant
  c.fillStyle = "#151c26";
  c.beginPath();
  c.roundRect(0.16, -0.065, 0.13, 0.13, 0.03);
  c.fill();
  ovale(c, 0.29, 0, 0.035, 0.05, "#2c3a4c");
  ovale(c, 0.3, 0, 0.022, 0.034, "#4fc3ff");
  // la coque blanche, bandeau rouge « TV »
  forme(c, "#aab6c1", miroir([-0.25, 0.05, -0.22, 0.125, 0, 0.145, 0.16, 0.115, 0.22, 0.04]));
  forme(c, "#f6f9fb", miroir([-0.235, 0.045, -0.2, 0.11, 0, 0.128, 0.145, 0.1, 0.2, 0.035]));
  c.fillStyle = "#e0323f";
  c.beginPath();
  c.roundRect(-0.155, -0.078, 0.2, 0.156, 0.025);
  c.fill();
  // les lettres : retournées s'il vole vers la gauche, pour qu'on les lise
  c.save();
  c.translate(-0.055, 0);
  if (retourne) c.rotate(Math.PI);
  c.strokeStyle = "#ffffff";
  c.lineWidth = 0.021;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  for (const l of [[-0.072, -0.045, -0.008, -0.045], [-0.04, -0.045, -0.04, 0.045], [0.012, -0.045, 0.042, 0.045], [0.042, 0.045, 0.072, -0.045]]) {
    c.moveTo(l[0], l[1]);
    c.lineTo(l[2], l[3]);
  }
  c.stroke();
  c.restore();
  ovale(c, 0.09, -0.04, 0.05, 0.018, "#ffffff", 0.2);
}

/** Une hélice qui tourne : un disque flou, balayé par deux reflets. */
function dessinerHelice(c: C, phi: number) {
  rond(c, 0, 0, 0.2, "rgba(20, 30, 42, 0.16)");
  c.strokeStyle = "rgba(20, 30, 42, 0.35)";
  c.lineWidth = 0.012;
  c.beginPath();
  c.arc(0, 0, 0.195, 0, TAU);
  c.stroke();
  for (let j = 0; j < 2; j++) {
    for (const [d, a] of [[0.5, 0.12], [0.3, 0.2], [0.12, 0.4]]) {
      c.fillStyle = `rgba(16, 24, 36, ${a})`;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 0.19, phi / 2 + j * Math.PI - d, phi / 2 + j * Math.PI);
      c.closePath();
      c.fill();
    }
  }
}

class Drone extends Numero {
  private cote: Cote = pick([-1, 1]);
  private forme = [rand(0.28, 0.72), pick([-1, 1]), rand(1.7, 2.1), rand(0.5, 0.75)];
  private image!: Planche;
  private helice!: Planche;
  private faisceau!: Planche;
  private voyant!: Planche;
  private x = 0;
  private y = 0;
  private cap = 0;
  private static readonly DUREE = 13;
  /** Instants clés : il arrive, suit la ligne jusqu'au mur, revient, hésite, fait un tour, repart. */
  private static readonly T = [0, 2.2, 5, 7.6, 8.8, 10.4, 13];

  protected preparer() {
    const o: OptionsPlanche = { grossi: 1.2, nuit: 0.8 };
    this.image = this.planche(0.96, 0.96, 1, (c) => dessinerDrone(c, this.cote > 0), { ...o, lisere: ["rgba(12, 20, 32, 0.6)", 0.01] });
    this.helice = this.planche(0.44, 0.44, 6, dessinerHelice, o);
    this.voyant = this.planche(0.6, 0.6, 1, (c) => {
      halo(c, 0, 0, 0.3, "rgba(255, 50, 50, 0.95)", "rgba(255, 40, 40, 0.22)", "rgba(255, 40, 40, 0)");
      rond(c, 0, 0, 0.03, "#ffd0d0");
    });
    // la nuit, son projecteur éclaire l'eau devant lui
    this.faisceau = this.planche(2.4, 2.4, 1, (c) => {
      c.scale(1, 0.8);
      halo(c, 0, 0, 1.2, "rgba(235, 250, 255, 0.6)", "rgba(190, 235, 255, 0.26)", "rgba(170, 225, 255, 0)");
    });
    this.placer();
  }

  /** Tout ne dépend que du temps : position au bord de la ligne qu'il filme, et cap. */
  private placer() {
    const { g, S, t, cote } = this, [f, sens, large, pres] = this.forme, T = Drone.T;
    const yl = yLigne(g, ligneA(g, f));
    // distance au mur : il arrive de derrière la plage, file vers le large, revient, s'arrête, repart par le haut ou le bas
    const d = lerp(-3.2, pres, lisse(T[0], T[1], t)) + (large - pres) * lisse(T[1] + 0.2, T[2], t) - (large - pres - 0.25) * lisse(T[2] + 0.5, T[3],
      t);
    const depart = Math.max(0, t - T[5]), fuite = depart * depart * 1.15 + 0.25 * depart;
    this.x = auLarge(g, S, cote, d + 0.35 * bosse(T[5], T[6], t)) + 0.05 * S * Math.sin(t * 1.7);
    this.y = yl + sens * fuite * (g.height * 0.13) - 0.9 * S * (1 - lisse(T[0], T[1], t)) * sens + 0.06 * S * Math.sin(t * 2.3);
    // il regarde le nageur, hésite (à gauche, à droite), fait un tour complet, puis s'en va
    const large0 = cote > 0 ? Math.PI : 0;
    const demi = Math.PI * lisse(T[2] - 0.1, T[2] + 0.8, t) * sens;
    const hesite = 0.55 * Math.sin((t - T[3]) * 5.2) * bosse(T[3] - 0.1, T[4], t);
    const tour = TAU * lisse(T[4], T[5] - 0.15, t) * sens;
    const versSortie = angle(sens * Math.PI / 2 - (large0 + demi)) * lisse(T[5] - 0.2, T[5] + 0.5, t);
    this.cap = large0 + demi + hesite + tour + versSortie;
  }

  protected jouer() {
    this.placer();
    this.fini = this.t >= Drone.DUREE || (this.t > Drone.T[5] && (this.y < -2 * this.S || this.y > this.g.height + 2 * this.S));
  }

  eau(ctx: C, t: number) {
    const { S, x, y, cap, nuit } = this;
    const a = 0.24 * (1 - 0.5 * nuit), sx = x + 0.4 * S, sy = y + 0.6 * S;
    this.image.poserOmbre(ctx, sx, sy, cap, 0.9, 0, a);
    for (const [bx, by] of BRAS_DRONE) {
      const X = bx * 1.08 * S, Y = by * 1.08 * S;
      this.helice.poserOmbre(ctx, sx + X * Math.cos(cap) - Y * Math.sin(cap), sy + X * Math.sin(cap) + Y * Math.cos(cap), t * 40, 0.9, 0, a * 0.6);
    }
  }

  protected air(ctx: C, t: number) {
    const { S, x, y, cap, nuit } = this, c = Math.cos(cap), n = Math.sin(cap), k = 1 + 0.015 * Math.sin(t * 3.7), e = 1.2 * S * k;
    if (nuit > 0) {
      ctx.globalAlpha = 0.6 * nuit;
      this.faisceau.poser(ctx, x + c * 1.25 * S, y + n * 1.25 * S, cap);
      ctx.globalAlpha = 1;
    }
    this.image.poserAir(ctx, x, y, cap, k, 0, nuit);
    BRAS_DRONE.forEach(([bx, by], i) => {
      this.helice.poserAir(ctx, x + (bx * c - by * n) * e, y + (bx * n + by * c) * e, 0, k, (i % 2 ? -1 : 1) * t * 31 + i, nuit);
    });
    // le voyant rouge : ça tourne !
    ctx.globalAlpha = t % 1 < 0.55 ? 1 : 0.15;
    this.voyant.poser(ctx, x - 0.2 * c * e, y - 0.2 * n * e, 0, 0.55 + 0.35 * nuit);
    ctx.globalAlpha = 1;
  }
}

// ---------- L'aiguillage ----------

const NUMEROS: Record<SortePassage, new () => Numero> = {
  traineau: Traineau,
  manchots: Manchots,
  canards: Canards,
  flamant: Flamant,
  chien: Chien,
  sorciere: Sorciere,
  fantome: Fantome,
  drone: Drone,
};

export class Passage {
  private numero: Numero;

  constructor(readonly sorte: SortePassage, scene: Scene) {
    this.numero = new NUMEROS[sorte]();
    this.numero.adapter(scene);
  }

  /** La piscine a changé de taille ou de finesse : tout est refait à l'échelle, le passage continue où il en était. */
  adapter(scene: Scene) {
    this.numero.adapter(scene);
  }

  update(dt: number) {
    if (this.numero.fini) this.numero.gerbes.length = 0;
    else this.numero.avancer(dt);
  }

  get fini() {
    return this.numero.fini;
  }

  /** Ce qui bouge dans l'eau (les nageurs l'ignorent, les feuilles et les poissons s'écartent). */
  corps(): readonly Corps[] {
    return this.numero.corps;
  }

  /** Écume à créer cette image : [x, y, force 0,3 à 1,5]. */
  gerbes(): readonly Gerbe[] {
    return this.numero.gerbes;
  }

  /** Sur la plage, avant le voile de nuit. */
  dessinerPlage(ctx: CanvasRenderingContext2D, t: number) {
    this.numero.plage(ctx, t);
  }

  /** À la surface de l'eau (et les ombres de ce qui vole), avant le voile de nuit. */
  dessinerEau(ctx: CanvasRenderingContext2D, t: number) {
    this.numero.eau(ctx, t);
  }

  /** En vol, après le voile de nuit. */
  dessinerAir(ctx: CanvasRenderingContext2D, t: number, nuit: number) {
    this.numero.dessinerAir(ctx, t, nuit);
  }
}
