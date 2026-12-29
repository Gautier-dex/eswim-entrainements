// Le film dans le navigateur : dessine l'image n, avec son flou de mouvement, ses passages et son étalonnage.
import { Kit, IPS, TEMPS } from "./kit.js";
import { part } from "./maths.js";

const q = new URLSearchParams(location.search);
const { deroule } = await import("../film.js");
const film = await deroule(q.get("scenes")?.split(","));
const PASSAGES = { coupe: 0, vague: 1, fouet: 2, eclair: 3, plongee: 4, machoire: 5, fondu: 6 };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

let kit, gl;
/** Prépare une partie du film : les prises des scènes demandées. */
window.__preparer = async (largeur, hauteur, noms) => {
  kit = new Kit(document.getElementById("toile"), { largeur, hauteur });
  gl = kit.gl;
  window.__kit = kit;
  const prises = new Set();
  film.scenes.forEach((s, i) => { if (!noms || noms.includes(s.nom) || noms.includes(film.scenes[i + 1]?.nom) || noms.includes(film.scenes[i - 1]?.nom)) (s.scene.prises ?? []).forEach((p) => prises.add(p)); });
  await kit.preparer(prises);
  return film.duree;
};
window.__film = () => ({ duree: film.duree, scenes: film.scenes.map(({ nom, debut, mesures, passage }) => ({ nom, debut, mesures, passage })) });

/** Quelles scènes se voient au temps T (en temps de musique) ? Pendant un passage, il y en a deux. */
function qui(T) {
  let i = film.scenes.findIndex((s, k) => T < (film.scenes[k + 1]?.debut ?? Infinity));
  const s = film.scenes[i], n = film.scenes[i + 1];
  // un passage dure `duree` temps, à cheval sur le début de la scène (`avant` : la part jouée avant)
  for (const [a, b] of [[film.scenes[i - 1], s], [s, n]]) {
    if (!a || !b || b.passage.genre === "coupe") continue;
    const { duree, avant } = b.passage, x = part(T, b.debut - duree * avant, b.debut + duree * (1 - avant));
    if (x > 0 && x < 1) return { a, b, x };
  }
  return { a: s };
}
function scene(s, T, cible) {
  kit.debut(cible, T - s.debut);
  kit.rythme = ({ depart: 1, plein: 1, final: 1 })[s.scene.musique?.partie] ?? 0;
  s.scene.dessiner(kit, kit.t);
}
/** Le même calcul sert deux fois : d'abord pour savoir quelles images charger, puis pour de bon. */
function passe(n, N, obturateur, avant, instants = Array.from({ length: N }, (_, i) => i)) {
  for (const i of instants) {
    const de = N > 1 ? ((i + 0.5) / N - 0.5) * obturateur : 0, sec = Math.max(0, n / IPS + de / IPS), T = sec / TEMPS;
    kit.decal = de / IPS; kit.numero = n;
    kit.gigue = [((halton(i + 1, 2) - 0.5) * 2) / kit.L, ((halton(i + 1, 3) - 0.5) * 2) / kit.H];
    const r = Math.sqrt((i + 0.5) / N), an = i * 2.39996; kit.lentille = [Math.cos(an) * r, Math.sin(an) * r];
    kit.tremble = null;
    const v = qui(T);
    if (v.b) {
      scene(v.a, T, kit.cibles.a); kit.tremble = null; scene(v.b, T, kit.cibles.b);
      kit.vers(kit.cibles.a === null ? null : (kit.cibles.c ??= kit.cible(kit.L, kit.H))); gl.disable(gl.DEPTH_TEST);
      kit.utiliser("passage", { uA: kit.cibles.a, uB: kit.cibles.b, uX: v.x, uT: sec % 40, uAspect: kit.L / kit.H, uGenre: PASSAGES[v.b.passage.genre] });
      kit.pleinCadre();
      avant(kit.cibles.c, i, N);
    } else { scene(v.a, T, kit.cibles.a); avant(kit.cibles.a, i, N); }
  }
}
/** Fait tout le calcul sans rien dessiner. */
function aBlanc(f) {
  const noms = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "clear"];
  for (const x of noms) gl[x] = () => {};
  try { f(); } finally { for (const x of noms) delete gl[x]; }
}
/** Où part le temps, en millisecondes. */
const duree = (window.__durees = { chargement: 0, dessin: 0, lecture: 0, envoi: 0 });
const mesurer = async (quoi, f) => { const d = performance.now(), r = await f(); duree[quoi] += performance.now() - d; return r; };
window.__image = async (n, { N = 12, obturateur = 0.55, nv12 = false, suivante = null } = {}) => {
  // les passages très rapides demandent un flou plus fin, sinon on voit les copies
  const p = qui(n / IPS / TEMPS).b?.passage.genre;
  if (N >= 8 && (p === "fouet" || p === "plongee")) N = Math.round(N * 2.4);
  // 1. quelles images de prises faut-il ? On regarde les bords, le milieu et les quarts de l'instant photographié.
  const reperes = [...new Set([0, N >> 2, N >> 1, (3 * N) >> 2, N - 1])];
  const chercher = (m) => aBlanc(() => { kit.effets = {}; passe(m, N, obturateur, () => {}, reperes); });
  chercher(n);
  await mesurer("chargement", () => kit.chargerVoulues());
  const debut = performance.now();
  // 2. l'image, en N instants. S'il manquait quand même une image de prise, on recommence : jamais d'écran blanc dans le film.
  let essais = 0;
  do {
    if (++essais > 5) throw new Error(`Image ${n} : des images de prises manquent toujours`);
    kit.effets = {};
    gl.disable(gl.BLEND); kit.vers(kit.cibles.somme); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    passe(n, N, obturateur, (de, i, N) => {
      kit.vers(kit.cibles.somme); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      kit.utiliser("copie", { uTex: de, uK: 1 / N }); kit.pleinCadre(); gl.disable(gl.BLEND);
    });
  } while (await kit.chargerVoulues());
  // 3. le halo autour de ce qui brille
  gl.disable(gl.DEPTH_TEST);
  kit.halo.forEach((h, i) => { const de = i ? kit.halo[i - 1] : kit.cibles.somme; kit.vers(h); kit.utiliser("seuil", { uTex: de, uPas: [1 / de.w, 1 / de.h], uSeuil: i ? 0 : 0.95 }); kit.pleinCadre(); });
  for (let i = kit.halo.length - 1; i > 0; i--) { kit.vers(kit.halo[i - 1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); kit.utiliser("seuil", { uTex: kit.halo[i], uPas: [1 / kit.halo[i].w, 1 / kit.halo[i].h], uSeuil: 0 }); kit.pleinCadre(); gl.disable(gl.BLEND); }
  // 4. l'étalonnage
  const e = kit.effets;
  if (nv12 && gl.canvas.width > 16) gl.canvas.width = gl.canvas.height = 16; // rien ne s'affiche : inutile de garder un écran 4K en mémoire
  if (nv12) { kit.cibles.sortie ??= kit.cible(kit.L, kit.H, false, gl.RGBA8); kit.cibles.nv12 ??= kit.cible(kit.L / 4, kit.H * 1.5, false, gl.RGBA8); }
  kit.vers(nv12 ? kit.cibles.sortie : null);
  kit.utiliser("final", { uTex: kit.cibles.somme, uHalo: kit.halo[0], uHaloK: 0.055, uAberr: 0.0022 + (e.aberr ?? 0), uVign: 0.34, uGrain: 0.011, uGraine: (n % 97) * 0.137, uFlash: e.flash ?? 0, uNoir: e.noir ?? 0, uSatur: e.satur ?? 1.05, uTaille: [kit.L, kit.H] });
  kit.pleinCadre();
  if (nv12) { kit.vers(kit.cibles.nv12); kit.utiliser("nv12", { uTex: kit.cibles.sortie, uTaille: [kit.L, kit.H] }); kit.pleinCadre(); }
  const err = gl.getError();
  if (err) throw new Error("WebGL : erreur " + err);
  gl.flush();
  // pendant que la carte graphique dessine, on va chercher ce qu'il faut pour l'image suivante
  if (suivante != null) { chercher(suivante); kit.precharger(); }
  duree.dessin += performance.now() - debut;
};
/** L'image, envoyée à ffmpeg : en RVBA (bas en haut) ou en NV12. L'envoi se fait pendant que l'image suivante se dessine. */
const pixels = {};
let envoi = Promise.resolve();
window.__envoyer = async (url, { nv12 = false, attendre = true } = {}) => {
  await mesurer("envoi", () => envoi);
  const d = performance.now(), l = nv12 ? kit.L / 4 : kit.L, h = nv12 ? kit.H * 1.5 : kit.H, p = (pixels[nv12] ??= new Uint8Array(l * h * 4));
  gl.bindFramebuffer(gl.FRAMEBUFFER, nv12 ? kit.cibles.nv12.f : null);
  gl.readPixels(0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
  duree.lecture += performance.now() - d;
  envoi = fetch(url, { method: "POST", body: p }).then(async (r) => { if (!r.ok) throw new Error("envoi refusé : " + (await r.text())); });
  envoi.catch(() => {});
  if (attendre) await envoi;
};
window.__finir = () => envoi;
window.__pret = true;
