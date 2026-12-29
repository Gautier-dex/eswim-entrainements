// La musique, écrite d'après le film : chaque scène dit quelle partie elle veut (« musique: { partie, montee } »), et la bande suit.
//   calme : nappe et gouttes ; montee : le temps où ça commence à monter · depart : tout éclate · plein : le morceau tourne
//   coupe : un accord tous les deux temps, puis la nuit · final : tout, puis l'accord tenu · fin : la salle qui résonne
import { Table, hz, mixer, TEMPS } from "./outils.js";
import { BRUITAGES } from "./bruitages.js";
import { deroule } from "../film.js";

const ACCORDS = [
  { basse: "B1", notes: ["B3", "D4", "F#4", "A4"], haut: ["B4", "D5", "F#5", "A5"] },
  { basse: "G1", notes: ["G3", "B3", "D4", "F#4"], haut: ["G4", "B4", "D5", "F#5"] },
  { basse: "D2", notes: ["A3", "D4", "F#4", "E4"], haut: ["A4", "D5", "F#5", "E5"] },
  { basse: "A1", notes: ["A3", "C#4", "E4", "B4"], haut: ["A4", "C#5", "E5", "B5"] },
];
const CHANT = [
  [[0, "F#5", 1], [1, "D5", 0.5], [1.5, "E5", 0.5], [2, "F#5", 1], [3, "A5", 1]],
  [[0, "B5", 1.5], [1.5, "A5", 0.5], [2, "F#5", 1], [3, "D5", 0.5], [3.5, "E5", 0.5]],
  [[0, "F#5", 1.5], [1.5, "E5", 0.5], [2, "D5", 1], [3, "A4", 0.5], [3.5, "D5", 0.5]],
  [[0, "E5", 1.5], [1.5, "F#5", 0.5], [2, "E5", 1], [3, "C#5", 1]],
];

class Morceau extends Table {
  caisse(t, v = 1, pompe = 0.22) {
    this.note({ t, f: [[0, 190], [0.045, 72], [0.3, 43]], vol: [[0, 0], [0.002, v], [0.12, v * 0.75], [0.34, 0]], vers: [this.batterie] });
    this.bruit({ t, vol: [[0, v * 0.35], [0.012, 0]], filtres: [{ genre: "highpass", f: 2500 }], vers: [this.batterie] });
    if (pompe < 1) this.env(this.pompe.gain, t, [[0, pompe], [0.09, pompe + 0.1], [0.3, 1]]);
  }
  claque(t, v = 1) {
    for (const d of [0, 0.011, 0.023]) this.bruit({ t: t + d, vol: [[0, v * 0.95], [d > 0.02 ? 0.2 : 0.012, 0]], filtres: [{ genre: "bandpass", f: 1750, q: 0.7 }, { genre: "highpass", f: 500 }], vers: [this.batterie, this.salle] });
    this.note({ t, onde: "triangle", f: [[0, 260], [0.08, 175]], vol: [[0, v * 0.45], [0.13, 0]], vers: [this.batterie] });
  }
  cymbale(t, v = 1, long = 0.035, pan = 0) { this.bruit({ t, vol: [[0, v * 0.6], [long, 0]], filtres: [{ genre: "highpass", f: 7000 }], pan, vers: [this.batterie] }); }
  /** Sept dents de scie désaccordées par note : l'accord large du refrain. */
  large(t, notes, d, v, { f = [[0, 5200], [0.25, 2600]], q = 0.8, vers = [this.pompe, this.salle] } = {}) {
    const c = this.c, g = c.createGain(), b = this.filtre(t, { f, q }), h = this.filtre(t, { genre: "highpass", f: 180 });
    this.env(g.gain, t, [[0, 0], [0.012, v], [Math.max(0.02, d - 0.05), v * 0.8], [d, 0]]);
    b.connect(h).connect(g); vers.forEach((x) => g.connect(x));
    const cotes = Array.from({ length: 7 }, (_, i) => { const p = this.pan(((i - 3) / 3) * 0.85); p.connect(b); return p; });
    for (const n of notes) for (let i = 0; i < 7; i++) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = (i - 3) * 6.5 + (this.hasard() - 0.5) * 3; o.connect(cotes[i]); o.start(t); o.stop(t + d + 0.02); }
  }
  basse(t, n, d, v) {
    this.note({ t, f: hz(n), vol: [[0, 0], [0.008, v * 0.42], [Math.max(0.02, d - 0.03), v * 0.36], [d, 0]], vers: [this.pompe] });
    for (const x of [-9, 9]) this.note({ t, onde: "sawtooth", f: hz(n) * 2, desac: x, vol: [[0, 0], [0.008, v * 0.26], [d, 0]], filtre: { f: [[0, 1900], [Math.max(0.05, d), 220]], q: 2 }, pan: x / 20, vers: [this.pompe] });
  }
  goutte(t, n, v, pan = 0) { this.note({ t, onde: "triangle", f: hz(n), vol: [[0, 0], [0.004, v], [0.09, v * 0.35], [0.36, 0]], filtre: { f: [[0, 5200], [0.2, 900]] }, pan, vers: [this.pompe, this.echo, this.salle] }); }
  chant(t, n, d, v) { for (const [o, x, a] of [["sawtooth", -7, 0.5], ["sawtooth", 7, 0.5], ["square", 0, 0.28]]) this.note({ t, onde: o, f: [[0, hz(n) * 0.97], [0.03, hz(n)]], desac: x, vol: [[0, 0], [0.012, v * a], [Math.max(0.03, d * 0.85), v * a * 0.7], [d + 0.08, 0]], filtre: { f: [[0, 4200], [d + 0.08, 1700]], q: 1.2 }, vers: [this.pompe, this.echo, this.salle] }); }
  nappe(t, notes, d, v, de = 500, a = 900) { this.large(t, notes, d, v, { f: [[0, de], [d, a]], q: 0.5 }); }

  montee(a, b) { // de a à b (secondes) : un roulement qui accélère, un souffle et une note qui montent, puis un trou juste avant le choc
    const L = b - a, trou = TEMPS * 0.4;
    this.bruit({ t: a, vol: [[0, 0], [L - trou, 0.34], [L - trou + 0.02, 0]], filtres: [{ genre: "bandpass", f: [[0, 400], [L, 7500]], q: 1.1 }], vers: [this.pompe, this.salle] });
    this.note({ t: a, onde: "sawtooth", f: [[0, hz("A3")], [L - trou, hz("A5")]], vol: [[0, 0], [L - trou, 0.11], [L - trou + 0.02, 0]], filtre: { f: [[0, 600], [L, 6000]] }, vers: [this.pompe, this.salle] });
    for (let t = a, pas = TEMPS; t < b - trou - 0.01; t += pas) { const x = (t - a) / L; pas = x < 0.33 ? TEMPS : x < 0.62 ? TEMPS / 2 : x < 0.84 ? TEMPS / 4 : TEMPS / 8; this.claque(t, 0.14 + x * 0.42); }
  }
}

/** Une mesure de groove. force : 1 (léger) à 4 (tout). */
function groove(m, t0, i, mesures, force) {
  const s = (b) => t0 + b * TEMPS, a = ACCORDS[i % 4], dernier = i === mesures - 1, droit = force >= 4;
  (droit ? [0, 1, 2, 3] : i % 2 ? [0, 1.5, 2.75] : [0, 1.5, 3.5]).forEach((b) => !(dernier && b >= 3) && m.caisse(s(b), 0.95));
  (droit ? [1, 3] : [2]).forEach((b) => m.claque(s(b), 0.85));
  for (let b = 0; b < 4; b += 0.5) m.cymbale(s(b), b % 1 ? 1 : 0.55, b % 1 && droit ? 0.13 : 0.04, b % 1 ? 0.2 : -0.2);
  if (force >= 2) for (const b of i % 2 ? [3.25, 3.5, 3.625, 3.75, 3.875] : [0.75, 2.75]) m.cymbale(s(b), 0.6, 0.025, 0.35);
  if (dernier) for (let b = 3; b < 4; b += 0.25) m.claque(s(b), 0.25 + (b - 3) * 0.5);
  const frappes = [[0, 0.75], [0.75, 0.75], [1.5, 1], [2.5, 0.5], [3, 1]];
  for (const [b, d] of frappes) { m.basse(s(b), a.basse, d * TEMPS * 0.94, 0.62); m.large(s(b), a.notes, d * TEMPS * 0.9, 0.074 + force * 0.006, { f: [[0, 3800 + force * 1500], [d * TEMPS, 1500 + force * 500]] }); }
  if (force >= 2) for (let k = 0; k < 16; k++) if (k % 4 !== 3 || force > 2) m.goutte(s(k / 4), a.haut[[0, 2, 1, 3, 2, 0, 3, 1][k % 8]], 0.15, k % 2 ? 0.45 : -0.45);
  if (force >= 3) for (const [b, n, d] of CHANT[i % 4]) m.chant(s(b), n, d * TEMPS, 0.21);
}

const PARTIES = {
  calme(m, t0, mesures, { montee = null }) {
    for (let i = 0; i < mesures; i++) {
      const a = ACCORDS[i % 4], t = t0 + i * 4 * TEMPS, x = i / mesures;
      m.nappe(t, a.notes, 4 * TEMPS + 0.06, 0.045 + x * 0.03, 480 + x * 1100, 700 + x * 1900);
      m.note({ t, f: hz(a.basse), vol: [[0, 0], [0.12, 0.13], [4 * TEMPS - 0.1, 0.11], [4 * TEMPS, 0]], vers: [m.pompe] });
      for (let k = 0; k < 8; k++) if (k % 3 !== 2 || i > 1) m.goutte(t + k * TEMPS / 2, a.haut[[0, 2, 3, 1, 2, 3, 0, 1][k]], 0.13 + x * 0.07, k % 2 ? 0.5 : -0.5);
    }
    if (montee != null) m.montee(t0 + montee * TEMPS, t0 + mesures * 4 * TEMPS);
  },
  depart(m, t0, mesures) { m.cymbale(t0, 2.2, 1.6); for (let i = 0; i < mesures; i++) groove(m, t0 + i * 4 * TEMPS, i, mesures, 3); },
  plein(m, t0, mesures, { rang, apres }) {
    // deux scènes de suite ne sonnent pas pareil : on enlève, on remet, on ajoute le chant
    const force = apres === "calme" ? 3 : [2, 1, 2, 3][rang % 4];
    m.cymbale(t0, 1.7, 1.1);
    for (let i = 0; i < mesures; i++) groove(m, t0 + i * 4 * TEMPS, i, mesures, apres === "calme" && i >= mesures - 2 ? 4 : force + (i >= 4 && force < 3 ? 1 : 0));
  },
  coupe(m, t0, mesures) {
    [[0, 0], [2, 1], [4, 2], [6, 3], [8, 1], [10, 3]].forEach(([b, i], k) => { const a = ACCORDS[i], t = t0 + b * TEMPS; m.caisse(t, 1, 1); m.basse(t, a.basse, TEMPS * 1.2, 0.6); m.large(t, a.notes, TEMPS * 0.95, 0.12, { f: [[0, 8000], [0.35, 1400]] }); m.claque(t + TEMPS, 0.7); for (let j = 0; j < 8; j++) m.cymbale(t + j * TEMPS / 4, j % 2 ? 0.5 : 0.9, 0.03, j % 2 ? 0.3 : -0.3); if (k === 5) for (let j = 0; j < 4; j++) m.claque(t + TEMPS * (1 + j / 4), 0.3 + j * 0.12); });
    for (let b = 12; b < 14; b += 0.5) m.note({ t: t0 + b * TEMPS, onde: "triangle", f: b % 1 ? 1500 : 2000, vol: [[0, 0.22], [0.03, 0]], vers: [m.effets, m.salle] }); // 17:59, le tic-tac
    const nuit = t0 + 14 * TEMPS, L = (mesures * 4 - 14) * TEMPS;
    [[0, ACCORDS[0], 4], [4, ACCORDS[1], 4], [8, ACCORDS[3], L / TEMPS - 8]].forEach(([b, a, d]) => { d = Math.min(d, L / TEMPS - b); if (d <= 0) return; const t = nuit + b * TEMPS; m.nappe(t, a.notes, d * TEMPS + 0.05, 0.08, 700, 1500); m.basse(t, a.basse, d * TEMPS, 0.4); m.caisse(t, 0.7, 0.6); if (d > 2) m.claque(t + 2 * TEMPS, 0.3); for (let k = 0; k < d * 2; k++) m.goutte(t + k * TEMPS / 2, a.haut[[3, 1, 2, 0][k % 4]], 0.09, k % 2 ? 0.6 : -0.6); });
  },
  final(m, t0, mesures) {
    m.cymbale(t0, 2, 1.4);
    for (let i = 0; i < 2; i++) groove(m, t0 + i * 4 * TEMPS, i, 2, 4);
    const t = t0 + 9 * TEMPS; // le logo
    m.cymbale(t, 2.6, 2); m.caisse(t, 1);
    for (let i = 0; i < 3; i++) { const u = t + i * 4 * TEMPS, fin = i === 2, a = ACCORDS[[1, 3, 2][i]], d = fin ? 2.4 : 4; m.large(u, [...a.notes, a.haut[1]], d * TEMPS * 1.0, 0.105, { f: [[0, 8000], [d * TEMPS, 3000]] }); m.basse(u, a.basse, d * TEMPS, 0.6); if (!fin) { [0, 1, 2, 3].forEach((b) => m.caisse(u + b * TEMPS, 0.95)); [1, 3].forEach((b) => m.claque(u + b * TEMPS, 0.8)); for (let b = 0; b < 4; b += 0.5) m.cymbale(u + b * TEMPS, b % 1 ? 1 : 0.5, b % 1 ? 0.12 : 0.04); for (const [b, n, l] of CHANT[[1, 3][i]]) m.chant(u + b * TEMPS, n, l * TEMPS, 0.22); for (let k = 0; k < 16; k++) m.goutte(u + k * TEMPS / 4, a.haut[k % 4], 0.14, k % 2 ? 0.45 : -0.45); } else { m.caisse(u, 1); m.claque(u, 0.8); m.cymbale(u, 2.4, 1.8); m.chant(u, "D5", 2.4 * TEMPS, 0.22); } }
  },
  fin(m, t0) { m.note({ t: t0, f: [[0, 62], [1.4, 36]], vol: [[0, 0], [0.01, 0.35], [1.5, 0]] }); },
};

const ELAN = 1, QUEUE = 2.6; // chaque scène est rendue à part, avec un peu d'avance et la salle qui finit de résonner

/** Écrit et rend toute la bande. Donne des entiers 16 bits, gauche et droite mêlées. */
export async function jouer({ seulement = "tout" } = {}) {
  const film = await deroule(new URLSearchParams(location.search).get("scenes")?.split(",")), inconnus = [], aRendre = [];
  let rang = 0;
  film.scenes.forEach((s, i) => {
    const { partie = "plein", ...reste } = s.scene.musique ?? {}, apres = film.scenes[i - 1]?.scene.musique?.partie, m = new Morceau(ELAN + s.mesures * 4 * TEMPS + QUEUE), vus = {};
    m.graine = 7 + i * 101;
    if (partie !== "plein") rang = 0;
    if (seulement !== "bruits") PARTIES[partie](m, ELAN, s.mesures, { ...reste, rang, apres });
    if (partie === "plein") rang++;
    if (seulement !== "musique") for (const [t, nom, v = 1] of s.scene.sons ?? []) { const k = (vus[nom] = (vus[nom] ?? -1) + 1); BRUITAGES[nom] ? BRUITAGES[nom](m, ELAN + t * TEMPS, v * 0.62, k) : inconnus.push(`${s.nom} : ${nom}`); }
    aRendre.push({ t: s.debut * TEMPS - ELAN, m });
  });
  if (inconnus.length) throw new Error("Bruitages inconnus : " + inconnus.join(", "));
  const pistes = await Promise.all(aRendre.map(async ({ t, m }) => ({ t, piste: await m.c.startRendering() })));
  const b = await mixer(pistes, film.duree), g = b.getChannelData(0), d = b.getChannelData(1), sortie = new Int16Array(g.length * 2);
  let crete = 1e-6; for (let i = 0; i < g.length; i++) crete = Math.max(crete, Math.abs(g[i]), Math.abs(d[i]));
  const k = 32000 / crete;
  for (let i = 0; i < g.length; i++) { sortie[i * 2] = g[i] * k; sortie[i * 2 + 1] = d[i] * k; }
  window.__son = new Uint8Array(sortie.buffer);
  return { octets: window.__son.length, crete, duree: film.duree };
}
/** Un bout de la bande, en base 64. */
export function bout(a, b) { let s = ""; const x = window.__son.subarray(a, b); for (let i = 0; i < x.length; i += 32768) s += String.fromCharCode(...x.subarray(i, i + 32768)); return btoa(s); }
