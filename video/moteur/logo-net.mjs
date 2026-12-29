// Le logo du club n'existe qu'en 320 px, trop petit pour la 4K. On l'agrandit cinq fois, puis un « filtre de choc »
// resserre les bords : chaque point flou rejoint la couleur de son côté. node video/moteur/logo-net.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PROJET, SORTIE, ffmpeg } from "./chemins.mjs";
const S = 1760; // 320 px + 16 px de marge de chaque côté, × 5
const brut = execFileSync(ffmpeg(), ["-loglevel", "error", "-i", join(PROJET, "public/logo-eswim.webp"), "-vf", `format=rgba,premultiply=inplace=1,pad=352:352:16:16:color=black@0,scale=${S}:${S}:flags=bicubic`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
let im = Float32Array.from(brut, (v) => v / 255);
const N = S * S;
function flou(src, rayon) { // trois moyennes glissantes valent un flou gaussien
  let a = src.slice(), b = new Float32Array(N);
  for (let passe = 0; passe < 2; passe++) for (const [pas, saut] of [[1, S], [S, 1]]) {
    for (let l = 0; l < S; l++) { let s = 0; const o = l * saut; for (let k = -rayon; k <= rayon; k++) s += a[o + Math.max(0, k) * pas]; for (let k = 0; k < S; k++) { b[o + k * pas] = s / (2 * rayon + 1); s += a[o + Math.min(S - 1, k + rayon + 1) * pas] - a[o + Math.max(0, k - rayon) * pas]; } }
    [a, b] = [b, a];
  }
  return a;
}
const guide = new Float32Array(N);
for (let tour = 0; tour < 14; tour++) {
  for (let i = 0; i < N; i++) guide[i] = im[i * 4] * 0.5 + im[i * 4 + 1] * 0.6 + im[i * 4 + 2] * 0.35 + im[i * 4 + 3] * 0.75;
  const g = flou(guide, 2), suivant = im.slice();
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    const i = y * S + x, gx = (g[i + 1] - g[i - 1]) / 2, gy = (g[i + S] - g[i - S]) / 2, n = gx * gx + gy * gy;
    if (n < 1e-7) continue;
    const xx = g[i + 1] - 2 * g[i] + g[i - 1], yy = g[i + S] - 2 * g[i] + g[i - S], xy = (g[i + S + 1] - g[i + S - 1] - g[i - S + 1] + g[i - S - 1]) / 4;
    const sens = -Math.sign((gx * gx * xx + 2 * gx * gy * xy + gy * gy * yy)), l = Math.sqrt(n), ux = (sens * gx) / l, uy = (sens * gy) / l;
    // on avance d'un pas vers le côté net, par interpolation
    const px = x + ux * 0.8, py = y + uy * 0.8, x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0, o = (y0 * S + x0) * 4;
    for (let c = 0; c < 4; c++) suivant[i * 4 + c] = (im[o + c] * (1 - fx) + im[o + 4 + c] * fx) * (1 - fy) + (im[o + S * 4 + c] * (1 - fx) + im[o + S * 4 + 4 + c] * fx) * fy;
  }
  im = suivant;
}
const fin = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) { const a = im[i * 4 + 3]; if (a < 0.01) continue; for (let c = 0; c < 3; c++) fin[i * 4 + c] = Math.min(255, (im[i * 4 + c] / a) * 255); fin[i * 4 + 3] = a * 255; }
mkdirSync(SORTIE, { recursive: true });
execFileSync(ffmpeg(), ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${S}x${S}`, "-i", "-", join(SORTIE, "logo.png")], { input: fin });
console.log("Logo net :", join(SORTIE, "logo.png"));
