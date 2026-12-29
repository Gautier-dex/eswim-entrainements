// Posée dans la page avant le site : l'heure, le hasard et les animations n'avancent que quand on le demande.
// Chaque image est donc exacte, même si la calculer prend une seconde, et une prise refaite est identique.
(() => {
  const D = Date, vraie = performance.now.bind(performance), vraiTimeout = window.setTimeout.bind(window);
  const debut = window.__DEBUT ?? D.now();
  let t = 0, auto = true, n = 0, images = new Map(), minuteries = new Map();
  performance.now = () => t;
  window.Date = class extends D {
    constructor(...a) { a.length ? super(...a) : super(debut + t); }
    static now() { return debut + t; }
  };
  let g = window.__GRAINE ?? 7;
  Math.random = () => { g = (g + 0x6d2b79f5) | 0; let x = Math.imul(g ^ (g >>> 15), 1 | g); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  window.requestAnimationFrame = (f) => (images.set(++n, f), n);
  window.cancelAnimationFrame = (i) => images.delete(i);
  const poser = (f, d, pas, a) => (minuteries.set(++n, { f, quand: t + Math.max(0, +d || 0), pas, a }), n);
  window.setTimeout = (f, d, ...a) => poser(f, d, 0, a);
  window.setInterval = (f, d, ...a) => poser(f, d, Math.max(4, +d || 0), a);
  window.clearTimeout = window.clearInterval = (i) => minuteries.delete(i);

  function avancer(dt) {
    const fin = t + dt;
    for (let garde = 0; garde < 2000; garde++) {
      let i = 0, m = null;
      for (const [k, v] of minuteries) if (v.quand <= fin && (!m || v.quand < m.quand)) (i = k), (m = v);
      if (!m) break;
      t = Math.max(t, m.quand);
      if (m.pas) m.quand += m.pas; else minuteries.delete(i);
      try { typeof m.f === "function" ? m.f(...m.a) : (0, eval)(m.f); } catch (e) { console.error(String(e?.stack ?? e)); }
    }
    t = fin;
    const file = images;
    images = new Map();
    for (const f of file.values()) try { f(t); } catch (e) { console.error(String(e?.stack ?? e)); }
    if (auto) return;
    for (const a of document.getAnimations()) {
      if (a.__t === undefined) { a.pause(); a.__t = +a.currentTime || 0; }
      a.__t += dt;
      const bout = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (a.__t >= bout) a.finish(); else a.currentTime = a.__t;
    }
  }
  let avant = vraie();
  (function boucle() { // le temps du chargement, l'horloge suit la vraie
    if (!auto) return;
    const m = vraie();
    avancer(Math.min(50, m - avant));
    avant = m;
    vraiTimeout(boucle, 8);
  })();
  window.__figer = () => { auto = false; };
  window.__avancer = avancer;
})();
