// Regarde la bande-son au lieu de l'écouter : volume de chaque scène, équilibre grave/médium/aigu, et une image du spectre.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { SORTIE, ffmpeg } from "../moteur/chemins.mjs";
import { deroule } from "../film.js";
const f = process.argv[2] ?? join(SORTIE, "bande-son.wav"), film = await deroule();
const lire = (args) => spawnSync(ffmpeg(), ["-hide_banner", "-nostats", ...args], { encoding: "utf8" }).stderr;
const db = (t, d, filtre = "") => lire(["-ss", String(t), "-t", String(d), "-i", f, "-af", `${filtre}volumedetect`, "-f", "null", "-"]).match(/mean_volume: (-?[\d.]+)/)?.[1] ?? "?";
const g = lire(["-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"]).split("Summary:")[1];
console.log(g.replace(/\s+/g, " "));
console.log("scène            total  grave<120  120-2000  2000+");
for (const s of film.scenes) { const t = s.debut * 0.4, d = s.mesures * 1.6; console.log(s.nom.padEnd(14), ...[db(t, d), db(t, d, "lowpass=f=120,lowpass=f=120,"), db(t, d, "highpass=f=120,lowpass=f=2000,"), db(t, d, "highpass=f=2000,highpass=f=2000,")].map((x) => String(x).padStart(8))); }
lire(["-y", "-i", f, "-lavfi", "showspectrumpic=s=1600x500:legend=0:scale=log:fscale=log:gain=2,format=yuvj420p[a];[0:a]showwavespic=s=1600x240:split_channels=0:colors=0x7ddcec,format=yuvj420p[b];[a][b]vstack", "-frames:v", "1", join(SORTIE, "images", "son.jpg")]);
