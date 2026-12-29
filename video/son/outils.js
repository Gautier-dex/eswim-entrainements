// Les briques communes à la musique et aux bruitages (Web Audio, rendu hors temps réel).
export const TEMPS = 0.4; // 150 à la minute
const NOTES = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
/** « F#4 » → 369,99 Hz */
export const hz = (n) => { const [, a, o] = n.match(/^([A-G]#?)(-?\d)$/); return 440 * 2 ** ((NOTES[a] + (+o + 1) * 12 - 69) / 12); };

export class Table {
  constructor(duree, ips = 48000) {
    const c = (this.c = new OfflineAudioContext(2, Math.ceil(duree * ips), ips));
    this.graine = 7;
    this.sortie = c.createGain();
    this.sortie.connect(c.destination);
    // les tranches : la musique « pompe » sous la grosse caisse, les bruitages passent devant
    this.pompe = this.bus(1); this.batterie = this.bus(0.9); this.effets = this.bus(0.95);
    // la salle, et l'écho à la croche pointée
    const salle = c.createConvolver(); salle.buffer = this.reponse(2.6);
    this.salle = c.createGain(); this.salle.connect(salle).connect(this.bus(0.55));
    this.echo = c.createGain();
    const g = c.createDelay(2), d = c.createDelay(2), r = c.createGain(), f = c.createBiquadFilter(), pg = this.pan(-0.7), pd = this.pan(0.7);
    g.delayTime.value = TEMPS * 0.75; d.delayTime.value = TEMPS * 0.75; r.gain.value = 0.42; f.type = "highpass"; f.frequency.value = 350;
    this.echo.connect(f).connect(g).connect(d).connect(r).connect(g); g.connect(pg).connect(this.pompe); d.connect(pd).connect(this.pompe);
    this.souffle = this.bruitBlanc(4);
  }
  hasard() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }
  bus(v) { const g = this.c.createGain(); g.gain.value = v; g.connect(this.sortie); return g; }
  pan(x) { const p = this.c.createStereoPanner(); p.pan.automationRate = "k-rate"; p.pan.value = x; return p; }
  bruitBlanc(s) { const b = this.c.createBuffer(2, s * this.c.sampleRate, this.c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = this.hasard() * 2 - 1; } return b; }
  reponse(s) { const b = this.bruitBlanc(s); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let bas = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; bas += (d[i] - bas) * (0.75 - 0.6 * x); d[i] = bas * (1 - x) ** 3.2 * (i < 480 ? i / 480 : 1); } } return b; }
  /** Une enveloppe : [[temps, valeur], …] à partir de t, en ligne droite (ou exponentielle si `exp`). */
  env(p, t, pts, exp = false) { t = Math.max(0, t); p.setValueAtTime(exp ? Math.max(1e-4, pts[0][1]) : pts[0][1], t + pts[0][0]); for (const [d, v] of pts.slice(1)) exp ? p.exponentialRampToValueAtTime(Math.max(1e-4, v), t + d) : p.linearRampToValueAtTime(v, t + d); return p; }
  /** Une note : onde, fréquence (nombre ou [[t, Hz]…]), volume en enveloppe, vers une ou plusieurs tranches. */
  note({ t, onde = "sine", f, vol, desac = 0, filtre = null, pan = 0, vers = [this.effets] }) {
    if (t < 0) return;
    const c = this.c, o = c.createOscillator(), g = c.createGain(), fin = t + vol.at(-1)[0] + 0.02;
    o.type = onde; o.detune.value = desac;
    if (Array.isArray(f)) this.env(o.frequency, t, f, true); else o.frequency.value = f;
    this.env(g.gain, t, vol);
    let x = o; if (filtre) x = x.connect(this.filtre(t, filtre));
    x = x.connect(g); if (pan) x = x.connect(this.pan(pan));
    vers.forEach((v) => x.connect(v)); o.start(t); o.stop(fin);
  }
  filtre(t, { genre = "lowpass", f, q = 0.8 }) { const b = this.c.createBiquadFilter(); b.type = genre; b.frequency.automationRate = "k-rate"; b.Q.value = q; if (Array.isArray(f)) this.env(b.frequency, t, f, true); else b.frequency.value = f; return b; }
  /** Du souffle filtré. */
  bruit({ t, vol, filtres = [], pan = 0, vers = [this.effets] }) {
    if (t < 0) { vol = vol.map(([d, v]) => [Math.max(0, d + t), v]); t = 0; }
    const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.souffle; s.loop = true;
    this.env(g.gain, t, vol);
    let x = s; for (const f of filtres) x = x.connect(this.filtre(t, f));
    x = x.connect(g);
    if (Array.isArray(pan)) { const p = this.pan(0); this.env(p.pan, t, pan); x = x.connect(p); } else if (pan) x = x.connect(this.pan(pan));
    vers.forEach((v) => x.connect(v)); s.start(t, this.hasard() * 3); s.stop(t + vol.at(-1)[0] + 0.02);
  }
}

/** Le mixage final : chaque scène posée à sa place, puis un compresseur et une légère saturation, comme sur une vraie console. */
export async function mixer(pistes, duree, ips = 48000) {
  const c = new OfflineAudioContext(2, Math.ceil(duree * ips), ips), comp = c.createDynamicsCompressor(), sature = c.createWaveShaper(), n = 2048, courbe = new Float32Array(n);
  comp.threshold.value = -13; comp.ratio.value = 3.2; comp.attack.value = 0.006; comp.release.value = 0.16; comp.knee.value = 8;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; courbe[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); }
  sature.curve = courbe; sature.oversample = "4x";
  const entree = c.createGain(); entree.gain.value = 0.42; const grave = c.createBiquadFilter(); grave.type = "highpass"; grave.frequency.value = 32;
  entree.connect(grave).connect(comp);
  comp.connect(sature).connect(c.destination);
  for (const { t, piste } of pistes) { const s = c.createBufferSource(); s.buffer = piste; s.connect(entree); s.start(Math.max(0, t), Math.max(0, -t)); }
  return c.startRendering();
}
