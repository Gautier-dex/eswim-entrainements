// Ce que partagent les habitants de la piscine (champions, entraîneurs, poissons, décor de saison, visiteurs) :
// la scène où ils se dessinent, et quelques outils de calcul.

import type { Geometrie } from "./swimmers";

/** La piscine telle qu'elle est dessinée en ce moment. Elle change quand la fenêtre change de taille ou de finesse. */
export interface Scene {
  g: Geometrie;
  /** Longueur d'un nageur, en px : l'échelle de tout ce qui vit dans la piscine. */
  S: number;
  /** Pixels du canvas par pixel CSS. */
  dpr: number;
}

export type RGB = [number, number, number];
export type P2 = [number, number];

/** Quelque chose qui bouge dans l'eau : il écarte ce qui flotte, et fait fuir les poissons. */
export interface Corps {
  x: number;
  y: number;
  vx: number; // px/s
  vy: number;
  /** Le requin : tout le monde s'enfuit. */
  danger?: boolean;
}

export const TAU = Math.PI * 2;
export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const bosse = (a: number, b: number, x: number) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)));
/** Angle ramené entre -π et π. */
export const angle = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
export const melange = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

/** Un canvas hors de l'écran, prêt à dessiner en px CSS (à refaire quand dpr change). */
export function calque(w: number, h: number, dpr: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w * dpr));
  cv.height = Math.max(1, Math.ceil(h * dpr));
  const c = cv.getContext("2d")!;
  c.scale(dpr, dpr);
  return [cv, c];
}
