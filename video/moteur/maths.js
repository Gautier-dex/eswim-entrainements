// Matrices 4×4 (colonnes d'abord, comme WebGL) et courbes de mouvement.
export const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) o[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
  return o;
}
export const suite = (...m) => m.reduce(mul);
export const place = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const taille = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const tourX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const tourY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export const tourZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
/** Position, puis rotations (en degrés : tangage x, lacet y, roulis z), puis échelle. */
export const pose = ({ pos = [0, 0, 0], rot = [0, 0, 0], ech = 1 } = {}) => suite(place(...pos), tourY(rad(rot[1])), tourX(rad(rot[0])), tourZ(rad(rot[2])), taille(ech));
export const rad = (d) => (d * Math.PI) / 180;
export const point = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
export const sous = (a, b) => a.map((v, i) => v - b[i]);
export const plus = (a, b) => a.map((v, i) => v + b[i]);
export const fois = (a, k) => a.map((v) => v * k);
export const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norme = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export function perspective(fov, aspect, pres, loin, dx = 0, dy = 0) {
  const f = 1 / Math.tan(rad(fov) / 2), k = 1 / (pres - loin);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, dx, dy, (loin + pres) * k, -1, 0, 0, 2 * loin * pres * k, 0];
}
export function regarder(oeil, cible, roulis = 0) {
  const z = norme(sous(oeil, cible)), haut = [Math.sin(rad(roulis)), Math.cos(rad(roulis)), 0];
  const x = norme(vect(haut, z)), y = vect(z, x);
  return { m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, oeil), -scal(y, oeil), -scal(z, oeil), 1], x, y, z };
}

// ---------- Les courbes : x de 0 à 1 ----------
export const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, x) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * x) : a + (b - a) * x);
/** Où en est t entre a et b, de 0 à 1. */
export const part = (t, a, b) => borne((t - a) / (b - a));
export const lisse = (x) => ((x = borne(x)), x * x * (3 - 2 * x));
export const sortie = (x, n = 4) => 1 - (1 - borne(x)) ** n;
export const entree = (x, n = 3) => borne(x) ** n;
export const deux = (x, n = 3) => ((x = borne(x)), x < 0.5 ? 2 ** (n - 1) * x ** n : 1 - (-2 * x + 2) ** n / 2);
/** Part vite, freine longtemps : la courbe des mouvements de caméra. */
export const expo = (x) => ((x = borne(x)), x >= 1 ? 1 : 1 - 2 ** (-10 * x));
/** Dépasse un peu puis se pose, comme un objet lâché dans l'eau. */
export const ressort = (x, rebond = 0.35, tours = 1.6) => ((x = borne(x)), x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * tours * 2 * Math.PI * rebond * 2));
/** Une secousse qui s'éteint : pour les impacts. */
export const secousse = (t, force = 1, vite = 40) => (t < 0 ? 0 : Math.exp(-t * 7) * Math.sin(t * vite) * force);
export const hasard = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Un chemin de valeurs clés : cles = [[t, valeur, courbe?], …], valeurs simples ou vecteurs. */
export function chemin(t, cles) {
  if (t <= cles[0][0]) return cles[0][1];
  for (let i = 1; i < cles.length; i++) if (t <= cles[i][0]) return mix(cles[i - 1][1], cles[i][1], (cles[i][2] ?? deux)(part(t, cles[i - 1][0], cles[i][0])));
  return cles.at(-1)[1];
}
/** La vitesse d'une prise : [[temps de la scène, seconde de la prise], …], à vitesse constante entre deux repères. */
export const caler = (t, cles) => {
  const n = cles.length, i = Math.max(1, Math.min(n - 1, cles.findIndex(([x]) => x > t) < 0 ? n - 1 : cles.findIndex(([x]) => x > t))), [t0, s0] = cles[i - 1], [t1, s1] = cles[i];
  return s0 + ((t - t0) / (t1 - t0)) * (s1 - s0);
};
/** « #7ddcec » en couleur linéaire. */
export const couleur = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
