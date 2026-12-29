// Où sont les outils et les fichiers de la vidéo. Tout ce qui est fabriqué va dans video/sortie/ (hors du dépôt).
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

export const VIDEO = resolve(import.meta.dirname, "..");
export const PROJET = resolve(VIDEO, "..");
export const SORTIE = join(VIDEO, "sortie");
export const PRISES = join(SORTIE, "prises");
export const SEGMENTS = join(SORTIE, "segments");
for (const d of [SORTIE, PRISES, SEGMENTS]) mkdirSync(d, { recursive: true });

const local = process.env.LOCALAPPDATA ?? "";
const premier = (quoi, variable, liste) => {
  const trouve = [process.env[variable], ...liste].find((c) => c && existsSync(c));
  if (!trouve) throw new Error(`${quoi} est introuvable : donner son chemin dans la variable ${variable}`);
  return trouve;
};
/** Le premier fichier `fin` sous l'un des sous-dossiers de `racine` (le numéro de version change). */
const sous = (racine, fin) => (existsSync(racine) ? readdirSync(racine).sort().reverse().map((d) => join(racine, d, fin)) : []);

export const chromium = () =>
  premier("Edge ou Chrome", "CHROMIUM", [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ...sous(join(local, "ms-playwright"), "chrome-win64/chrome.exe"),
  ]);

/** Un ffmpeg avec x264 et l'AAC. Celui d'OBS (livré avec Overwolf) convient. */
export const ffmpeg = () =>
  premier("ffmpeg", "FFMPEG", [
    "C:/ffmpeg/bin/ffmpeg.exe",
    ...sous(join(local, "Overwolf/Extensions/ncfplpkmiejjaklknfnkgcpapnhkggmlcppckhcb"), "obs/bin/64bit/ffmpeg.exe"),
  ]);

export const adb = () => premier("adb", "ADB", ["C:/Android/sdk/platform-tools/adb.exe"]);
