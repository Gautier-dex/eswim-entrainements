// Filme la vraie appli de montre, dans la montre simulée : node video/prises/filmer-montre.mjs [prises…]
// Avant : la montre simulée allumée (montre-essai/tester-sur-pc.cmd) et « bash video/prises/montre/fabriquer-film.sh ».
// Les prises sont écrites dans video/prises/montre/Film.java. « montre-relier » filme aussi le téléphone qui tape le code (tel-montre).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { PRISES, SORTIE, adb } from "../moteur/chemins.mjs";

const MONTRE = process.env.MONTRE ?? "emulator-5580"; // toujours la montre simulée, jamais une vraie montre branchée
if (!MONTRE.startsWith("emulator-")) throw new Error("Seulement la montre simulée");
const APPLI = "dev.pages.eswim.essai", TOUTES = ["montre-nage", "montre-repos", "montre-pages", "montre-fin", "montre-relier"];
const a = (...x) => execFileSync(adb(), ["-s", MONTRE, ...x], { encoding: "utf8", maxBuffer: 1 << 26 });
/** Une autre fenêtre peut redémarrer adb au milieu d'une copie : on recommence. */
const copier = async (de, vers) => {
  for (let i = 0; ; i++) try { return a("pull", de, vers); } catch (e) { if (i === 4) throw e; await new Promise((ok) => setTimeout(ok, 1500)); }
};
const args = process.argv.slice(2), noms = args.filter((x) => !x.startsWith("--"));

if (!args.includes("--sans-installer")) {
  a("install", "-r", "-g", join(SORTIE, "montre-film/sortie/eswim-essai-pc.apk"));
  a("shell", "input keyevent KEYCODE_WAKEUP; settings put system screen_off_timeout 1800000; settings put system time_12_24 24");
}
for (const nom of noms.length ? noms : TOUTES) {
  if (nom === "montre-relier") {
    a("shell", "pm", "clear", APPLI); // une montre qui n'a encore jamais été reliée…
    a("install", "-r", "-g", join(SORTIE, "montre-film/sortie/eswim-essai-pc.apk")); // … mais avec ses autorisations, que « clear » retire
  }
  a("shell", "am", "force-stop", APPLI);
  a("logcat", "-c");
  a("shell", "am", "start", "-n", `${APPLI}/.Film`, "--es", "prise", nom);
  const debut = Date.now();
  let tel = null;
  for (;;) {
    await new Promise((ok) => setTimeout(ok, 500));
    let log = "";
    try { log = a("logcat", "-d", "-s", "FILM:*", "AndroidRuntime:E"); } catch { continue; }
    if (/ rate|FATAL/.test(log)) throw new Error(log);
    const code = log.match(/code (\d{6})/)?.[1];
    if (code && !tel) tel = new Promise((ok, non) => spawn(process.execPath, [join(import.meta.dirname, "filmer-site.mjs"), "tel-montre"], { stdio: "inherit", env: { ...process.env, CODE: code } }).on("exit", (c) => (c ? non(new Error("tel-montre")) : ok())));
    const fini = log.match(/: (\d+) images, fini/);
    if (fini) { console.log(`${nom} : ${fini[1]} images (${(fini[1] / 60).toFixed(1)} s), en ${Math.round((Date.now() - debut) / 1000)} s`); break; }
    if (Date.now() - debut > 15 * 60_000) throw new Error(`${nom} : trop long\n${log}`);
  }
  await tel;
  if (existsSync(join(PRISES, nom))) rmSync(join(PRISES, nom), { recursive: true, maxRetries: 8, retryDelay: 500 });
  mkdirSync(PRISES, { recursive: true });
  await copier(`/sdcard/Android/data/${APPLI}/files/${nom}`, PRISES);
  a("shell", "rm", "-r", `/sdcard/Android/data/${APPLI}/files/${nom}`);
}
