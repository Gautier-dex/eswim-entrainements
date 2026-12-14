import { Water } from "./water";
import { Bassin, type Geometrie } from "./swimmers";

/**
 * Monte la piscine animée en fond de page.
 * Deux canvas fixes : l'eau (WebGL) et, par-dessus, lignes d'eau + nageurs (2D).
 * Animation coupée si l'utilisateur préfère réduire les animations, et en pause quand l'onglet est caché.
 */
export function monterPiscine(hote: HTMLElement) {
  const eau = document.createElement("canvas");
  const vie = document.createElement("canvas");
  eau.className = "pool-water";
  vie.className = "pool-life";
  hote.append(eau, vie);

  const water = Water.create(eau);
  if (!water) hote.classList.add("pool-fallback");
  const bassin = new Bassin(vie);
  if (import.meta.env.DEV) (window as unknown as { __bassin: Bassin }).__bassin = bassin;

  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  let geo: Geometrie | null = null;

  const geometrie = (): Geometrie => {
    const width = hote.clientWidth;
    const height = hote.clientHeight;
    const wall = Math.round(Math.max(8, Math.min(18, width * 0.012)));
    const laneH = Math.round(Math.max(68, Math.min(150, (width - 2 * wall) / 10)));
    const lanes = Math.ceil(height / laneH) + 1;
    const top = Math.round((height - lanes * laneH) / 2);
    return { width, height, laneH, top, wall, lanes };
  };

  const dimensionner = () => {
    const g = geometrie();
    const garder = !!geo && geo.width === g.width && geo.lanes === g.lanes && geo.laneH === g.laneH;
    geo = g;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    water?.resize({ width: g.width, height: g.height, laneH: g.laneH, top: g.top, wall: g.wall }, Math.min(dpr, 1.25) * 0.75);
    bassin.resize(g, dpr, garder);
    if (reduit.matches) dessinerFixe();
  };

  let t0 = performance.now();
  let precedent = t0;
  let raf = 0;

  const image = (now: number) => {
    const dt = (now - precedent) / 1000;
    precedent = now;
    const t = (now - t0) / 1000;
    bassin.update(dt);
    water?.draw(t);
    bassin.draw(t);
    raf = requestAnimationFrame(image);
  };

  const dessinerFixe = () => {
    // une image immobile mais vivante : on avance la simulation de quelques secondes
    for (let i = 0; i < 120; i++) bassin.update(1 / 30);
    water?.draw(3);
    bassin.draw(3);
  };

  const demarrer = () => {
    cancelAnimationFrame(raf);
    if (reduit.matches || document.hidden) return;
    precedent = performance.now();
    raf = requestAnimationFrame(image);
  };

  let attente: number | undefined;
  new ResizeObserver(() => {
    clearTimeout(attente);
    attente = window.setTimeout(dimensionner, 80);
  }).observe(hote);

  document.addEventListener("visibilitychange", demarrer);
  reduit.addEventListener("change", () => {
    if (reduit.matches) dessinerFixe();
    demarrer();
  });

  dimensionner();
  if (reduit.matches) dessinerFixe();
  t0 = performance.now();
  demarrer();
}
