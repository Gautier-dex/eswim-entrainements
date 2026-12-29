// Les volumes, fabriqués par calcul : rien à télécharger. Chaque sommet : position (3), normale (3), uv (2).
export class Maillage {
  constructor() { this.s = []; this.i = []; }
  sommet(p, n, u = 0, v = 0) { this.s.push(...p, ...n, u, v); return this.s.length / 8 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
/** Le contour d'un rectangle aux coins arrondis, dans le sens direct : points et normales. */
function contour(l, h, r, seg = 10) {
  const pts = [], x = l / 2 - r, y = h / 2 - r;
  for (const [cx, cy, a0] of [[x, y, 0], [-x, y, 90], [-x, -y, 180], [x, -y, 270]])
    for (let k = 0; k <= seg; k++) {
      const a = ((a0 + (90 * k) / seg) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
  return pts;
}
/** Une plaque aux coins ronds (l × h × p, face vers +z), aux arêtes adoucies de `b`. */
export function plaque(l, h, p, r, b = 0.06, { seg = 10, arete = 5, bArriere = b } = {}) {
  const m = new Maillage(), pts = contour(l, h, r, seg), n = pts.length, profil = [];
  for (let k = 0; k <= arete; k++) { const a = (k / arete) * (Math.PI / 2); profil.push([b * (1 - Math.sin(a)), p / 2 - b * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]); }
  for (let k = 0; k <= arete; k++) { const a = (k / arete) * (Math.PI / 2); profil.push([bArriere * (1 - Math.cos(a)), -p / 2 + bArriere * (1 - Math.sin(a)), Math.cos(a), -Math.sin(a)]); }
  const anneaux = profil.map(([d, z, nr, nz]) => pts.map(([x, y, nx, ny]) => m.sommet([x - nx * d, y - ny * d, z], [nx * nr, ny * nr, nz], (x - nx * d) / l + 0.5, (y - ny * d) / h + 0.5)));
  for (let a = 1; a < anneaux.length; a++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; m.quad(anneaux[a - 1][k], anneaux[a][k], anneaux[a][q], anneaux[a - 1][q]); }
  for (const [z, nz, anneau, d] of [[p / 2, 1, 0, b], [-p / 2, -1, -1, bArriere]]) {
    const c = m.sommet([0, 0, z], [0, 0, nz], 0.5, 0.5);
    const bord = pts.map(([x, y, nx, ny]) => m.sommet([x - nx * d, y - ny * d, z], [0, 0, nz], (x - nx * d) / l + 0.5, (y - ny * d) / h + 0.5));
    for (let k = 0; k < n; k++) { const q = (k + 1) % n; nz > 0 ? m.i.push(c, bord[k], bord[q]) : m.i.push(c, bord[q], bord[k]); }
  }
  return m;
}
/** Un volume tourné autour de z. profil : [rayon, z, cassé ?] ; crans : (angle, k) → rayon en plus, pour une couronne striée. */
export function tour(profil, n = 180, crans = null) {
  const m = new Maillage(), lisses = [];
  let g = [profil[0]];
  for (let k = 1; k < profil.length; k++) { g.push(profil[k]); if (profil[k][2] || k === profil.length - 1) { lisses.push(g); g = [profil[k]]; } }
  for (const g of lisses) {
    const nr = g.map((_, k) => {
      const a = g[Math.max(0, k - 1)], b = g[Math.min(g.length - 1, k + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1;
      return [-dz / l, dr / l];
    });
    const anneaux = g.map(([r, z], k) => Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * 2 * Math.PI, e = 1e-3, d = crans ? crans(a, k / (g.length - 1), r) : 0, pente = crans ? (crans(a + e, k / (g.length - 1), r) - crans(a - e, k / (g.length - 1), r)) / (2 * e) / r : 0;
      const c = Math.cos(a), s = Math.sin(a), sens = nr[k][0], nx = c * sens + s * pente * Math.abs(sens), ny = s * sens - c * pente * Math.abs(sens), lg = Math.hypot(nx, ny, nr[k][1]) || 1;
      return m.sommet([(r + d) * c, (r + d) * s, z], [nx / lg, ny / lg, nr[k][1] / lg], i / n, k / (g.length - 1));
    }));
    for (let k = 1; k < anneaux.length; k++) for (let i = 0; i < n; i++) m.quad(anneaux[k - 1][i], anneaux[k - 1][i + 1], anneaux[k][i + 1], anneaux[k][i]);
  }
  return m;
}
/** Un ruban épais qui suit un chemin dans le plan (y, z) : le bracelet. large(u) : sa largeur le long du chemin. */
export function ruban(chemin, large, epais, n = 120) {
  const m = new Maillage(), coupe = contour(1, 1, 0.42, 6), anneaux = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n, [y, z] = chemin(u), [y1, z1] = chemin(Math.min(1, u + 0.002)), [y0, z0] = chemin(Math.max(0, u - 0.002));
    const l = Math.hypot(y1 - y0, z1 - z0) || 1, ty = (y1 - y0) / l, tz = (z1 - z0) / l, ny = -tz, nz = ty, w = large(u), e = typeof epais === "function" ? epais(u) : epais;
    anneaux.push(coupe.map(([a, b, na, nb]) => {
      const x = a * w - Math.sign(a) * Math.max(0, Math.abs(a) * w - (w / 2 - e / 2)) * 0; // la section garde ses bords ronds
      const lg = Math.hypot(na / w, nb / e);
      return m.sommet([x, y + ny * b * e, z + nz * b * e], [na / w / lg, (ny * nb) / e / lg, (nz * nb) / e / lg], a + 0.5, u);
    }));
  }
  for (let k = 1; k <= n; k++) for (let i = 0; i < coupe.length; i++) { const q = (i + 1) % coupe.length; m.quad(anneaux[k - 1][i], anneaux[k - 1][q], anneaux[k][q], anneaux[k][i]); }
  return m;
}
/** Un disque plein vers +z. */
export function disque(r, z = 0, n = 128) {
  const m = new Maillage(), c = m.sommet([0, 0, z], [0, 0, 1], 0.5, 0.5);
  const b = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return m.sommet([r * Math.cos(a), r * Math.sin(a), z], [0, 0, 1], 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)); });
  for (let i = 0; i < n; i++) m.i.push(c, b[i], b[(i + 1) % n]);
  return m;
}
