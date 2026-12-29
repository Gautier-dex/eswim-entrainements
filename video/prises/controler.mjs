// Cherche les images ratées dans les prises : une image très différente à la fois de celle d'avant et de celle d'après, alors que ces deux-là se ressemblent.
//   node video/prises/controler.mjs [prises…] [--reparer]      --reparer : remplace l'image ratée par la précédente
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PRISES, ffmpeg } from "../moteur/chemins.mjs";
const args = process.argv.slice(2), noms = args.filter((a) => !a.startsWith("--")), L = 48, H = 48;
const toutes = (noms.length ? noms : readdirSync(PRISES)).filter((d) => !d.endsWith("-essai") && existsSync(join(PRISES, d, "prise.json")));
async function voir(nom) {
  const fichiers = readdirSync(join(PRISES, nom)).filter((f) => f.endsWith(".jpg")).sort(), morceaux = [];
  const p = spawn(ffmpeg(), ["-loglevel", "error", "-lowres", "3", "-start_number", String(+fichiers[0].slice(0, 5)), "-i", join(PRISES, nom, "%05d.jpg"), "-vf", `scale=${L}:${H}:flags=area,format=gray`, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  p.stdout.on("data", (d) => morceaux.push(d)); await new Promise((ok) => p.on("exit", ok));
  const b = Buffer.concat(morceaux), T = L * H, n = b.length / T, ecart = (i, j) => { let s = 0; for (let k = 0; k < T; k++) s += Math.abs(b[i * T + k] - b[j * T + k]); return s / T; }, ratees = [];
  for (let i = 1; i < n - 1; i++) for (let l = 1; l <= 3 && i + l < n; l++) { const voisins = ecart(i - 1, i + l), saut = Math.min(ecart(i - 1, i), ecart(i + l - 1, i + l)); if (saut > 4 && saut > voisins * 4) { for (let k = 0; k < l; k++) if (!ratees.includes(i + k)) ratees.push(i + k); break; } }
  if (args.includes("--reparer")) for (const i of ratees) copyFileSync(join(PRISES, nom, fichiers[i - 1]), join(PRISES, nom, fichiers[i]));
  console.log(`${nom} : ${n} images${n === JSON.parse(readFileSync(join(PRISES, nom, "prise.json"))).images ? "" : " (le compte n'y est pas !)"}${ratees.length ? `, ratées : ${ratees.map((i) => fichiers[i]).join(" ")}` : ""}`);
}
const file = [...toutes]; await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) await voir(file.shift()); }));
