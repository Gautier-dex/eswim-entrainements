// Fabrique la bande-son : la musique et les bruitages sont calculés par le navigateur, puis mis au bon volume (−14 LUFS, celui des sites de vidéo).
import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SORTIE, ffmpeg } from "../moteur/chemins.mjs";
import { ouvrirNavigateur } from "../moteur/navigateur.mjs";
import { SCENES } from "../film.js";

export async function composer(adresse, { seulement = "tout", nom = "bande-son" } = {}) {
  const nav = await ouvrirNavigateur(), page = await nav.page();
  await page.aller(`${adresse}/video/son/page.html?scenes=${SCENES.join(",")}`);
  const { octets, duree } = await page.evaluer(`(async () => { window.__m = await import("/video/son/musique.js"); return await window.__m.jouer({ seulement: ${JSON.stringify(seulement)} }); })()`);
  const morceaux = [];
  for (let a = 0; a < octets; a += 3_000_000) morceaux.push(Buffer.from(await page.evaluer(`window.__m.bout(${a}, ${Math.min(octets, a + 3_000_000)})`), "base64"));
  await nav.fermer();
  const brut = join(SORTIE, `${nom}.s16`), f = join(SORTIE, `${nom}.wav`), entree = ["-f", "s16le", "-ar", "48000", "-ac", "2", "-i", brut];
  writeFileSync(brut, Buffer.concat(morceaux));
  const mesure = spawnSync(ffmpeg(), ["-hide_banner", "-nostats", ...entree, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const lufs = +mesure.match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s)/)[1];
  execFileSync(ffmpeg(), ["-loglevel", "error", "-y", ...entree, "-af", `volume=${(-14 - lufs).toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=60:level=0:latency=1`, "-ar", "48000", "-c:a", "pcm_s24le", f]);
  console.log(`bande-son : ${duree.toFixed(1)} s, ${lufs} LUFS avant réglage → ${f}`);
  return f;
}
