// Les plages de chaque côté du bassin, vues du dessus : carrelage, grille de débordement le long de l'eau,
// un plot de départ numéroté au bout de chaque ligne, et le matériel laissé au bord par les nageurs
// (gourdes, planches, pull-buoys, palmes, plaquettes).
// Tout est peint une fois dans un calque de jour et un calque de nuit, refaits seulement quand la fenêtre change de taille.
// Le décor de la saison (decor.ts) s'y ajoute : au sol, par-dessus le matériel, et ses lumières la nuit.

import type { Geometrie } from "./swimmers";
import type { Decor } from "./decor";

// Mesures réelles, en mètres : une ligne d'eau fait 2,5 m. Le petit matériel est un peu grossi pour rester lisible.
const LIGNE = 2.5;
export const GRILLE = 0.24; // grille de débordement, le long de l'eau
export const PLOT_L = 0.52; // largeur du plot, le long du mur
export const PLOT_P = 0.74; // profondeur du plot
export const PLOT_AVANCE = 0.04; // le plot dépasse un peu au-dessus de l'eau
export const ZONE = 1.15; // le matériel est posé entre la grille et cette distance de l'eau ; derrière, l'allée
const GROSSI = 1.3; // le matériel est dessiné un peu plus grand que nature

/** -1 : plage de gauche, 1 : plage de droite. */
export type Cote = -1 | 1;

type Sorte = "gourde" | "gourdeCouchee" | "planche" | "pull" | "palmes" | "plaquettes";

interface Objet {
  sorte: Sorte;
  u: number; // le long du mur, depuis le milieu de la ligne (m)
  v: number; // distance au bord de l'eau (m)
  ang: number;
  c1: string;
  c2: string;
}

/** Pixels par mètre. */
export const pxm = (g: Geometrie) => g.laneH / LIGNE;
/** x du bord de l'eau, côté gauche ou droit. */
export const xEau = (g: Geometrie, cote: Cote) => (cote < 0 ? g.wall : g.width - g.wall);
/** x d'un point de la plage, à d mètres du bord de l'eau. */
export const xPlage = (g: Geometrie, cote: Cote, d: number) => xEau(g, cote) + cote * d * pxm(g);
/** y du milieu d'une ligne d'eau. */
export const yLigne = (g: Geometrie, k: number) => g.top + (k + 0.5) * g.laneH;
/** x du milieu de l'allée, derrière les plots et le matériel. */
export const allee = (g: Geometrie, cote: Cote) => xPlage(g, cote, (g.wall / pxm(g) + ZONE) / 2);
/**
 * On nage à droite de la ligne : on arrive au mur de droite par le bas de la ligne, au mur de gauche par le haut.
 * Le matériel est posé de l'autre côté du plot, pour laisser la place à ceux qui sortent de l'eau.
 */
const sensMateriel = (cote: Cote) => -cote;

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const GOURDES: [string, string][] = [
  ["#1d5fd0", "#0b2a3d"],
  ["#e9eef0", "#1d5fd0"],
  ["#e0323f", "#f4f4f4"],
  ["#14202b", "#9aa9b2"],
  ["#17a34a", "#0f3d22"],
  ["#ec6fa9", "#ffffff"],
  ["#ffd23f", "#14202b"],
  ["#5fc5e3", "#0b4366"],
];
const PLANCHES = ["#1d5fd0", "#ffd23f", "#f47b20", "#ec4f98", "#20b35a", "#27a9e1", "#8b5cf6"];
const PULLS: [string, string][] = [
  ["#ffd23f", "#1d5fd0"],
  ["#1d5fd0", "#1d5fd0"],
  ["#f47b20", "#173a7a"],
  ["#20b35a", "#ffd23f"],
  ["#ec4f98", "#f4f4f4"],
  ["#e0323f", "#14202b"],
];
const PALMES: [string, string][] = [
  ["#1a2530", "#0a1118"],
  ["#1d5fd0", "#0f2f6b"],
  ["#ffd23f", "#b88a00"],
  ["#e0323f", "#7d1018"],
  ["#20b35a", "#0f5a2c"],
];
const PLAQUETTES = ["rgba(29, 95, 208, 0.88)", "rgba(244, 123, 32, 0.88)", "rgba(224, 50, 63, 0.85)", "rgba(255, 210, 63, 0.9)", "rgba(32, 179, 90, 0.85)"];

/** Taille d'un objet posé (longueur le long de son axe, largeur), en mètres. */
const TAILLES: Record<Sorte, [number, number]> = {
  gourde: [0.13, 0.13],
  gourdeCouchee: [0.34, 0.11],
  planche: [0.5, 0.34],
  pull: [0.3, 0.23],
  palmes: [0.54, 0.4],
  plaquettes: [0.24, 0.4],
};

export class Plages {
  /** Le décor de la saison, posé par le bassin avant « preparer ». */
  decor: Decor | null = null;
  private jour = document.createElement("canvas");
  private nuit = document.createElement("canvas");
  private kits = new Map<string, Objet[]>();
  private g!: Geometrie;
  private dpr = 1;
  private deborde = 0; // ce qui dépasse au-dessus de l'eau (avant des plots, leur ombre), en px

  /** À chaque changement de taille. « nouveau » : la piscine a changé de forme, on repose le matériel. */
  preparer(g: Geometrie, dpr: number, nouveau: boolean) {
    this.g = g;
    this.dpr = dpr;
    if (nouveau) this.kits.clear();
    this.peindre();
  }

  /** Repeint les calques (par exemple quand la police des numéros est arrivée). */
  peindre() {
    const g = this.g, d = this.dpr;
    this.deborde = Math.ceil(0.25 * pxm(g));
    const w = g.wall + this.deborde;
    for (const nuit of [false, true]) {
      const cv = nuit ? this.nuit : this.jour;
      cv.width = Math.ceil(2 * w * d);
      cv.height = Math.ceil(g.height * d);
      const c = cv.getContext("2d")!;
      for (const cote of [-1, 1] as Cote[]) {
        // la plage de droite est peinte dans la moitié droite du calque
        const tx = cote < 0 ? 0 : 2 * w - g.width;
        c.setTransform(d, 0, 0, d, tx * d, 0);
        c.save();
        c.beginPath();
        c.rect(cote < 0 ? 0 : g.width - w, 0, w, g.height);
        c.clip();
        this.peindreCote(c, cote);
        if (nuit) {
          this.assombrir(c, cote);
          this.decor?.peindreLueurs(c, cote);
        }
        c.restore();
      }
    }
  }

  dessiner(ctx: CanvasRenderingContext2D, nuit: number) {
    const g = this.g, w = g.wall + this.deborde, d = this.dpr;
    const poser = (cv: HTMLCanvasElement) => {
      ctx.drawImage(cv, 0, 0, w * d, g.height * d, 0, 0, w, g.height);
      ctx.drawImage(cv, w * d, 0, w * d, g.height * d, g.width - w, 0, w, g.height);
    };
    if (nuit < 1) poser(this.jour);
    if (nuit > 0) {
      ctx.globalAlpha = nuit;
      poser(this.nuit);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Peinture d'une plage ----------

  private peindreCote(c: CanvasRenderingContext2D, cote: Cote) {
    const g = this.g, m = pxm(g), e = xEau(g, cote);
    const xg = xPlage(g, cote, GRILLE);
    const dehors = cote < 0 ? 0 : g.width;

    // carrelage antidérapant
    c.fillStyle = "#e3e9eb";
    c.fillRect(Math.min(dehors, xg), 0, Math.abs(xg - dehors), g.height);
    const t = 0.3 * m;
    c.save();
    c.beginPath();
    c.rect(Math.min(dehors, xg), 0, Math.abs(xg - dehors), g.height);
    c.clip();
    for (let i = 0; i * t < g.wall; i++) {
      const x = cote < 0 ? xg - (i + 1) * t : xg + i * t;
      for (let y = 0; y < g.height; y += t) {
        const r = Math.random();
        c.fillStyle = r < 0.5 ? `rgba(255, 255, 255, ${(r * 0.5).toFixed(3)})` : `rgba(70, 100, 112, ${((r - 0.5) * 0.08).toFixed(3)})`;
        c.fillRect(x, y, t, t);
      }
    }
    c.strokeStyle = "rgba(102, 132, 144, 0.3)";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i * t < g.wall + t; i++) {
      const x = Math.round(xg - cote * i * t) + 0.5;
      c.moveTo(x, 0);
      c.lineTo(x, g.height);
    }
    for (let y = t; y < g.height; y += t) {
      c.moveTo(Math.min(dehors, xg), Math.round(y) + 0.5);
      c.lineTo(Math.max(dehors, xg), Math.round(y) + 0.5);
    }
    c.stroke();
    c.restore();

    // grille de débordement : des barreaux blancs au-dessus de la rigole
    const x0 = Math.min(e, xg), lg = Math.abs(xg - e);
    c.fillStyle = "#6f9aa6";
    c.fillRect(x0, 0, lg, g.height);
    const pas = Math.max(2.4, 0.034 * m);
    c.fillStyle = "#f3f7f8";
    for (let y = 0; y < g.height; y += pas) c.fillRect(x0 + 1, y, lg - 2, pas * 0.56);
    c.fillStyle = "#c4d2d6";
    c.fillRect(cote < 0 ? xg - 1 : xg, 0, 1.5, g.height);
    // la lèvre de l'eau
    c.fillStyle = "rgba(6, 48, 73, 0.28)";
    c.fillRect(cote < 0 ? e - 1 : e - 0.5, 0, 1.5, g.height);

    this.decor?.peindreSol(c, cote);

    // un plot au bout de chaque ligne, et le matériel à côté (sauf là où un objet du décor a pris sa place)
    for (let k = 0; k < g.lanes; k++) {
      const yc = yLigne(g, k);
      if (yc < -g.laneH || yc > g.height + g.laneH) continue;
      if (!this.decor?.occupe(cote, k)) for (const o of this.kit(cote, k)) this.objet(c, cote, yc, o);
      this.plot(c, cote, yc, k);
    }
    this.decor?.peindreObjets(c, cote);
  }

  /** La nuit : la plage n'est plus éclairée que par la lueur de l'eau, près du bord. */
  private assombrir(c: CanvasRenderingContext2D, cote: Cote) {
    const g = this.g, m = pxm(g), e = xEau(g, cote);
    const dehors = cote < 0 ? 0 : g.width;
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgba(4, 18, 33, 0.58)";
    c.fillRect(Math.min(dehors, e) - 1, 0, Math.abs(e - dehors) + this.deborde + 2, g.height);
    c.globalCompositeOperation = "lighter";
    const lueur = c.createLinearGradient(e, 0, e + cote * 1.1 * m, 0);
    lueur.addColorStop(0, "rgba(40, 150, 185, 0.2)");
    lueur.addColorStop(1, "rgba(40, 150, 185, 0)");
    c.fillStyle = lueur;
    c.fillRect(Math.min(dehors, e), 0, Math.abs(e - dehors), g.height);
    c.globalCompositeOperation = "source-over";
  }

  private plot(c: CanvasRenderingContext2D, cote: Cote, yc: number, k: number) {
    const g = this.g, m = pxm(g), e = xEau(g, cote), d = this.dpr;
    const avant = e - cote * PLOT_AVANCE * m;
    const arriere = e + cote * (PLOT_P - PLOT_AVANCE) * m;
    const x0 = Math.min(avant, arriere), w = Math.abs(arriere - avant);
    const y0 = yc - (PLOT_L / 2) * m, h = PLOT_L * m;
    const vers = -cote; // de l'arrière du plot vers l'eau

    // le socle, et son ombre
    c.save();
    c.shadowColor = "rgba(4, 34, 54, 0.32)";
    c.shadowBlur = 0.06 * m * d;
    c.shadowOffsetX = 0.05 * m * d;
    c.shadowOffsetY = 0.07 * m * d;
    c.fillStyle = "#063049";
    c.beginPath();
    c.roundRect(x0, y0, w, h, 0.05 * m);
    c.fill();
    c.restore();

    // le dessus, en pente vers l'eau
    const ins = 0.035 * m;
    const dessus = c.createLinearGradient(arriere, 0, avant, 0);
    dessus.addColorStop(0, "#e2e8ea");
    dessus.addColorStop(1, "#c2ced3");
    c.fillStyle = dessus;
    c.beginPath();
    c.roundRect(x0 + ins, y0 + ins, w - 2 * ins, h - 2 * ins, 0.03 * m);
    c.fill();

    // la cale pour le pied arrière
    const c1 = arriere + vers * 0.17 * m, c2 = arriere + vers * 0.26 * m;
    c.fillStyle = "#8597a0";
    c.fillRect(Math.min(c1, c2), y0 + ins, Math.abs(c2 - c1), h - 2 * ins);
    c.fillStyle = "#b5c2c8";
    c.fillRect(cote < 0 ? Math.min(c1, c2) : Math.max(c1, c2) - 1, y0 + ins, 1, h - 2 * ins);

    // la poignée du départ de dos, à l'avant
    const pa = avant + cote * 0.035 * m;
    c.fillStyle = "#3e535e";
    c.beginPath();
    c.roundRect(pa - 0.015 * m, y0 - 0.03 * m, 0.03 * m, h + 0.06 * m, 0.015 * m);
    c.fill();

    // le numéro de la ligne
    const f = 0.24 * m;
    if (f >= 6) {
      c.fillStyle = "#063049";
      c.font = `700 ${f.toFixed(1)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(k), e + cote * 0.23 * m, yc + f * 0.04);
    }
  }

  // ---------- Le matériel ----------

  /** Le matériel posé au bout d'une ligne : tiré au hasard une fois, gardé tant que la piscine ne change pas de forme. */
  private kit(cote: Cote, k: number): Objet[] {
    const cle = `${cote}:${k}`;
    let kit = this.kits.get(cle);
    if (kit) return kit;
    kit = [];
    this.kits.set(cle, kit);
    if (Math.random() < 0.1) return kit;

    const sortes: Sorte[] = [];
    if (Math.random() < 0.6) sortes.push("planche");
    if (Math.random() < 0.5) sortes.push("pull");
    if (Math.random() < 0.45) sortes.push("palmes");
    if (Math.random() < 0.25) sortes.push("plaquettes");
    if (Math.random() < 0.85) sortes.push(Math.random() < 0.6 ? "gourde" : "gourdeCouchee");
    for (let i = sortes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [sortes[i], sortes[j]] = [sortes[j], sortes[i]];
    }

    // on pose les objets les uns à côté des autres, le long du mur, en partant du plot
    let u = PLOT_L / 2 + 0.08;
    const fin = LIGNE / 2 - 0.04;
    const vMin = GRILLE + 0.04, vMax = ZONE;
    let planche: Objet | null = null;
    for (const sorte of sortes) {
      const L = TAILLES[sorte][0] * GROSSI, W = TAILLES[sorte][1] * GROSSI;
      // le pull-buoy se pose souvent sur la planche
      if (sorte === "pull" && planche && Math.random() < 0.55) {
        const [c1, c2] = pick(PULLS);
        kit.push({ sorte, u: planche.u + rand(-0.04, 0.04), v: planche.v + rand(-0.06, 0.06), ang: planche.ang + rand(-0.5, 0.5), c1, c2 });
        continue;
      }
      // les objets longs pointent vers l'eau ; un peu de désordre
      const travers = L > vMax - vMin - 0.05 || Math.random() < 0.75;
      const ang = (travers ? 0 : Math.PI / 2) + rand(-0.28, 0.28);
      const eu = travers ? W : L; // encombrement le long du mur
      const ev = travers ? L : W;
      if (u + eu > fin) continue;
      const v = rand(vMin + ev / 2, Math.max(vMin + ev / 2, vMax - ev / 2));
      const o = this.tirer(sorte, u + eu / 2, v, ang);
      kit.push(o);
      if (sorte === "planche") planche = o;
      u += eu + rand(0.03, 0.08);
    }
    return kit;
  }

  private tirer(sorte: Sorte, u: number, v: number, ang: number): Objet {
    let c1 = "", c2 = "";
    if (sorte === "gourde" || sorte === "gourdeCouchee") [c1, c2] = pick(GOURDES);
    else if (sorte === "planche") c1 = pick(PLANCHES);
    else if (sorte === "pull") [c1, c2] = pick(PULLS);
    else if (sorte === "palmes") [c1, c2] = pick(PALMES);
    else c1 = pick(PLAQUETTES);
    return { sorte, u, v, ang: sorte === "gourde" ? Math.random() * Math.PI * 2 : ang, c1, c2 };
  }

  private objet(c: CanvasRenderingContext2D, cote: Cote, yc: number, o: Objet) {
    const g = this.g, m = pxm(g);
    c.save();
    c.translate(xPlage(g, cote, o.v), yc + sensMateriel(cote) * o.u * m);
    // l'axe « vers l'eau » de l'objet
    c.rotate((cote < 0 ? 0 : Math.PI) + o.ang);
    c.scale(m * GROSSI, m * GROSSI); // on dessine en mètres
    c.lineCap = "round";
    if (o.sorte === "gourde") this.gourde(c, o);
    else if (o.sorte === "gourdeCouchee") this.gourdeCouchee(c, o);
    else if (o.sorte === "planche") this.planche(c, o);
    else if (o.sorte === "pull") this.pull(c, o);
    else if (o.sorte === "palmes") this.palmes(c, o);
    else this.plaquettes(c, o);
    c.restore();
  }

  /** Ombre portée de l'objet (à mettre seulement pour sa silhouette). */
  private ombre(c: CanvasRenderingContext2D, on: boolean, h = 1) {
    const m = pxm(this.g) * this.dpr * GROSSI;
    c.shadowColor = on ? "rgba(4, 34, 54, 0.3)" : "transparent";
    c.shadowBlur = on ? 0.035 * m * h : 0;
    c.shadowOffsetX = on ? 0.02 * m * h : 0;
    c.shadowOffsetY = on ? 0.03 * m * h : 0;
  }

  private gourde(c: CanvasRenderingContext2D, o: Objet) {
    const r = 0.065;
    this.ombre(c, true, 2.2);
    c.fillStyle = o.c1;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    this.ombre(c, false);
    c.fillStyle = o.c2;
    c.beginPath();
    c.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(0, 0, 0, 0.3)";
    c.beginPath();
    c.arc(r * 0.12, 0, r * 0.2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(255, 255, 255, 0.55)";
    c.lineWidth = 0.014;
    c.beginPath();
    c.arc(0, 0, r * 0.82, Math.PI * 1.05, Math.PI * 1.5);
    c.stroke();
  }

  private gourdeCouchee(c: CanvasRenderingContext2D, o: Objet) {
    const L = 0.34, W = 0.11;
    this.ombre(c, true);
    c.fillStyle = o.c1;
    c.beginPath();
    c.roundRect(-L / 2, -W / 2, L * 0.78, W, W * 0.42);
    c.fill();
    c.fillStyle = o.c2;
    c.beginPath();
    c.roundRect(L / 2 - L * 0.25, -W * 0.36, L * 0.25, W * 0.72, W * 0.22);
    c.fill();
    this.ombre(c, false);
    c.strokeStyle = "rgba(255, 255, 255, 0.5)";
    c.lineWidth = W * 0.16;
    c.beginPath();
    c.moveTo(-L / 2 + W * 0.45, -W * 0.2);
    c.lineTo(L * 0.18, -W * 0.2);
    c.stroke();
  }

  private planche(c: CanvasRenderingContext2D, o: Objet) {
    const L = 0.5, W = 0.34;
    this.ombre(c, true);
    c.fillStyle = o.c1;
    c.beginPath();
    c.roundRect(-L / 2, -W / 2, L, W, [0.06, W / 2, W / 2, 0.06]);
    c.fill();
    this.ombre(c, false);
    // la mousse, un peu plus claire sur le dessus
    c.fillStyle = "rgba(255, 255, 255, 0.16)";
    c.beginPath();
    c.roundRect(-L / 2 + 0.025, -W / 2 + 0.025, L - 0.05, W - 0.05, [0.04, W / 2 - 0.03, W / 2 - 0.03, 0.04]);
    c.fill();
    // les deux trous pour les doigts, vers l'avant
    c.fillStyle = "rgba(4, 30, 48, 0.28)";
    for (const s of [1, -1]) {
      c.beginPath();
      c.ellipse(L / 2 - 0.13, s * W * 0.26, 0.05, 0.03, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  private pull(c: CanvasRenderingContext2D, o: Objet) {
    const L = 0.3, W = 0.1, ecart = 0.03;
    this.ombre(c, true, 1.4);
    for (const [y, col] of [[-(W + ecart) / 2, o.c1], [(W + ecart) / 2, o.c2]] as [number, string][]) {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(-L / 2, y - W / 2, L, W, W * 0.48);
      c.fill();
    }
    this.ombre(c, false);
    // la sangle qui tient les deux flotteurs
    c.fillStyle = "rgba(10, 25, 40, 0.55)";
    c.fillRect(-0.04, -ecart / 2 - 0.01, 0.08, ecart + 0.02);
    c.strokeStyle = "rgba(255, 255, 255, 0.45)";
    c.lineWidth = 0.016;
    c.beginPath();
    for (const y of [-(W + ecart) / 2, (W + ecart) / 2]) {
      c.moveTo(-L / 2 + 0.05, y - W * 0.22);
      c.lineTo(L / 2 - 0.05, y - W * 0.22);
    }
    c.stroke();
  }

  private palmes(c: CanvasRenderingContext2D, o: Objet) {
    const L = 0.5;
    const palme = (y: number, a: number, dx: number) => {
      c.save();
      c.translate(dx, y);
      c.rotate(a);
      const wp = 0.05, wb = 0.095;
      c.beginPath();
      c.moveTo(-L / 2, 0);
      c.quadraticCurveTo(-L / 2, -wp, -L / 2 + 0.06, -wp);
      c.lineTo(-L / 2 + 0.2, -wp);
      c.quadraticCurveTo(L / 2 - 0.1, -wp * 1.05, L / 2 - 0.02, -wb);
      c.quadraticCurveTo(L / 2 + 0.015, 0, L / 2 - 0.02, wb);
      c.quadraticCurveTo(L / 2 - 0.1, wp * 1.05, -L / 2 + 0.2, wp);
      c.lineTo(-L / 2 + 0.06, wp);
      c.quadraticCurveTo(-L / 2, wp, -L / 2, 0);
      this.ombre(c, true);
      c.fillStyle = o.c1;
      c.fill();
      this.ombre(c, false);
      // le chausson, et son ouverture
      c.fillStyle = o.c2;
      c.beginPath();
      c.roundRect(-L / 2 + 0.01, -wp + 0.01, 0.22, 2 * wp - 0.02, wp - 0.01);
      c.fill();
      c.fillStyle = "rgba(0, 0, 0, 0.5)";
      c.beginPath();
      c.ellipse(-L / 2 + 0.12, 0, 0.075, 0.028, 0, 0, Math.PI * 2);
      c.fill();
      // les nervures de la voilure
      c.strokeStyle = "rgba(255, 255, 255, 0.28)";
      c.lineWidth = 0.012;
      c.beginPath();
      for (const s of [1, -1]) {
        c.moveTo(-L / 2 + 0.24, s * wp * 0.75);
        c.lineTo(L / 2 - 0.05, s * wb * 0.78);
      }
      c.stroke();
      c.restore();
    };
    palme(-0.105, rand(-0.06, 0.04), rand(-0.03, 0.03));
    palme(0.105, rand(-0.04, 0.06), rand(-0.03, 0.03));
  }

  private plaquettes(c: CanvasRenderingContext2D, o: Objet) {
    const L = 0.22, W = 0.17;
    for (const s of [1, -1]) {
      c.save();
      c.translate(rand(-0.02, 0.02), s * 0.1);
      c.rotate(rand(-0.15, 0.15));
      this.ombre(c, true, 0.7);
      c.fillStyle = o.c1;
      c.beginPath();
      c.roundRect(-L / 2, -W / 2, L, W, [W * 0.3, W * 0.48, W * 0.48, W * 0.3]);
      c.fill();
      this.ombre(c, false);
      c.fillStyle = "rgba(4, 30, 48, 0.3)";
      for (const hx of [-0.05, 0.0, 0.05]) {
        for (const hy of [-0.04, 0.04]) {
          c.beginPath();
          c.arc(hx, hy, 0.011, 0, Math.PI * 2);
          c.fill();
        }
      }
      // la lanière pour le majeur
      c.strokeStyle = "#141b24";
      c.lineWidth = 0.016;
      c.beginPath();
      c.moveTo(0.06, -W / 2 - 0.005);
      c.lineTo(0.06, W / 2 + 0.005);
      c.stroke();
      c.restore();
    }
  }
}
