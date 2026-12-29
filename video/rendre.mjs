// Fabrique le film. Chaque scène devient un morceau gardé dans video/sortie/segments : seules celles qui ont changé sont refaites.
//   node video/rendre.mjs image <scène> <temps…>      des images fixes (temps de musique depuis le début de la scène)
//   node video/rendre.mjs essai [scènes…]              une version légère, pour juger le rythme
//   node video/rendre.mjs film                         la vraie : 3840 × 2160, 60 images par seconde, avec le son
//   node video/rendre.mjs son                          la bande-son seule
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { constants, setPriority } from "node:os";
import { extname, join, normalize } from "node:path";
import { PROJET, PRISES, SEGMENTS, SORTIE, VIDEO, ffmpeg } from "./moteur/chemins.mjs";
import { ouvrirNavigateur } from "./moteur/navigateur.mjs";
import { SCENES } from "./film.js";

setPriority(constants.priority.PRIORITY_BELOW_NORMAL); // le rendu passe après tout le reste (le navigateur et ffmpeg en héritent)
const [mode = "essai", ...args] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const drapeau = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}`)); return a ? (a.split("=")[1] ?? true) : d; };
const QUALITES = {
  image: { l: 1920, h: 1080, N: 8, pas: 1 },
  essai: { l: 960, h: 540, N: 3, pas: 2, x264: ["-preset", "veryfast", "-crf", "21"] },
  film: { l: 3840, h: 2160, N: 10, pas: 1, x264: ["-preset", "fast", "-crf", "17", "-tune", "animation", "-threads", "8"], materiel: true },
};
const qualite = mode === "morceau" ? "film" : mode, q = { ...(QUALITES[qualite] ?? QUALITES.essai) };
if (drapeau("4k")) Object.assign(q, { l: 3840, h: 2160 });
const VERTICAL = !!drapeau("vertical"), SENS = VERTICAL ? "vertical-" : ""; // --vertical : le même film, debout, pour les téléphones
if (VERTICAL) [q.l, q.h] = [q.h, q.l];
if (drapeau("instants")) q.N = +drapeau("instants");
const IPS = 60 / q.pas;

// ---------- Un petit serveur : les fichiers du projet, et les images qui reviennent ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
let recevoir = null;
const serveur = createServer(async (req, res) => {
  try {
    if (req.method === "POST") {
      const morceaux = [];
      for await (const m of req) morceaux.push(m);
      await recevoir(Buffer.concat(morceaux), req.url);
      return res.end("ok");
    }
    const f = normalize(join(PROJET, decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (!f.startsWith(PROJET) || !existsSync(f) || !statSync(f).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream", "cache-control": "no-store" });
    createReadStream(f).pipe(res);
  } catch (e) { res.writeHead(500).end(String(e)); }
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const adresse = `http://127.0.0.1:${serveur.address().port}`;

/** L'encodeur de la carte graphique s'il y en a un (léger, rapide), x264 sinon (en 4K, il prend 3 Go de mémoire). */
const essayer = (nom) => spawnSync(ffmpeg(), ["-loglevel", "quiet", "-f", "lavfi", "-i", "color=s=640x360:d=0.1", "-pix_fmt", "nv12", "-c:v", nom, "-f", "null", "-"]).status === 0;
let codec;
const encodeur = () => (codec ??= !q.materiel ? ["-c:v", "libx264", ...q.x264]
  : essayer("h264_amf") ? ["-c:v", "h264_amf", "-usage", "transcoding", "-quality", "quality", "-rc", "cqp", "-qp_i", "17", "-qp_p", "19", "-qp_b", "21"]
  : essayer("h264_nvenc") ? ["-c:v", "h264_nvenc", "-preset", "p6", "-rc", "constqp", "-qp", "19"]
  : ["-c:v", "libx264", ...q.x264]);
const COULEUR = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
const encoder = (sortie, options, points = "rgba") => {
  // en NV12, les couleurs sont déjà en BT.709 : il faut le dire à ffmpeg dès l'entrée, sinon il les convertit une fois de trop et l'eau verdit
  const entree = points === "nv12" ? COULEUR : [];
  const p = spawn(ffmpeg(), ["-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", points, "-s", `${q.l}x${q.h}`, "-r", String(IPS), ...entree, "-i", "-", ...options, sortie], { stdio: ["pipe", "inherit", "inherit"] });
  p.stdin.on("error", () => {}); // si ffmpeg s'arrête, c'est « fin » et « ecrire » qui le disent
  const fin = new Promise((ok, non) => p.on("exit", (c) => (c ? non(new Error("ffmpeg : code " + c)) : ok())));
  return { ecrire: (b) => new Promise((ok, non) => p.stdin.write(b, (e) => (e ? non(e) : ok()))), finir: () => (p.stdin.end(), fin) };
};

async function ouvrir(noms) {
  const nav = await ouvrirNavigateur(["--enable-gpu-rasterization"]), page = await nav.page();
  await page.aller(`${adresse}/video/moteur/page.html?scenes=${SCENES.join(",")}`);
  for (let i = 0; i < 100 && !(await page.evaluer("window.__pret === true")); i++) await new Promise((ok) => setTimeout(ok, 100));
  // un VPN qui se connecte, un Wi-Fi qui change : le navigateur coupe alors tous ses échanges, même sur place. On réessaie.
  await page.evaluer(`{ const aller = window.fetch.bind(window); window.fetch = async (...x) => { for (let essai = 1; ; essai++) try { return await aller(...x); } catch (e) { if (essai === 6) throw e; await new Promise((ok) => setTimeout(ok, essai * 500)); } }; }`);
  await page.evaluer(`window.__preparer(${q.l}, ${q.h}, ${JSON.stringify(noms)})`);
  return { nav, page, film: await page.evaluer("window.__film()") };
}

/** Ce qui fait qu'un morceau est à refaire : le moteur, la scène, ses voisines (les passages les mélangent) et leurs prises. */
function empreinte(nom, i) {
  const lire = (...ou) => readFileSync(join(VIDEO, ...ou), "utf8").replaceAll("\r\n", "\n"); // Git change les fins de ligne d'un dossier à l'autre
  const h = createHash("sha1").update(JSON.stringify(q)), noms = [SCENES[i - 1], nom, SCENES[i + 1]].filter(Boolean);
  for (const f of ["kit.js", "maths.js", "maillages.js", "nuanceurs.js", "page.js"]) h.update(lire("moteur", f));
  for (const n of noms) {
    const texte = lire("scenes", `${n}.js`);
    h.update(texte);
    for (const d of readdirSync(PRISES).sort()) if (texte.includes(`"${VERTICAL ? d.replace(/-haut$/, "") : d}"`) && existsSync(join(PRISES, d, "prise.json"))) h.update(d + statSync(join(PRISES, d, "prise.json")).mtimeMs);
  }
  return h.digest("hex").slice(0, 12);
}

async function images() {
  const [nom, ...temps] = args, { nav, page, film } = await ouvrir([nom]), s = film.scenes.find((x) => x.nom === nom);
  if (!s) throw new Error(`Scène inconnue : ${nom}`);
  mkdirSync(join(SORTIE, "images"), { recursive: true });
  for (const t of temps.length ? temps.map(Number) : [s.mesures * 2]) {
    const f = join(SORTIE, "images", `${SENS}${nom}-${String(t).replace(".", "_")}.jpg`), debut = Date.now();
    recevoir = async (b) => { const e = encoder(f, ["-vf", "vflip", "-frames:v", "1", "-q:v", "2"]); await e.ecrire(b); await e.finir(); };
    await page.evaluer(`window.__image(${Math.round((s.debut + t) * 24)}, { N: ${q.N} })`);
    const dessin = Date.now() - debut;
    await page.evaluer(`window.__envoyer("/image")`);
    console.log(f, `(${dessin} ms)`);
  }
  await nav.fermer();
}

async function morceaux(noms) {
  const sorties = [], aFaire = [];
  noms.forEach((nom) => { const i = SCENES.indexOf(nom), f = join(SEGMENTS, `${qualite}-${SENS}${nom}-${empreinte(nom, i)}.mp4`); sorties.push(f); if (!existsSync(f) || drapeau("tout")) aFaire.push([nom, f]); else console.log(`${nom} : déjà prête`); });
  for (const [nom, f] of aFaire) {
    const { nav, page, film } = await ouvrir([nom]), s = film.scenes.find((x) => x.nom === nom), debut = Date.now();
    const a = s.debut * 24, b = a + s.mesures * 96, provisoire = f.replace(/\.mp4$/, ".encours.mp4");
    const e = encoder(provisoire, [...encodeur(), "-g", String(IPS), "-profile:v", "high", ...COULEUR, "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0"], "nv12");
    let derniere = null, ecriture; // une image renvoyée une deuxième fois n'est pas écrite deux fois
    recevoir = (b, url) => (url === derniere ? ecriture : ((derniere = url), (ecriture = e.ecrire(b))));
    for (let n = a; n < b; n += q.pas) {
      await page.evaluer(`window.__image(${n}, { N: ${q.N}, obturateur: ${0.55 * q.pas}, nv12: true, suivante: ${n + q.pas < b ? n + q.pas : null} })`);
      await page.evaluer(`window.__envoyer("/image?${n}", { nv12: true, attendre: false })`);
      if ((n - a) % 96 === 0 && n > a) console.log(`${nom} : ${Math.round(((n - a) / (b - a)) * 100)} % (${((Date.now() - debut) / ((n - a) / q.pas)).toFixed(0)} ms par image : ${await page.evaluer("Object.entries(__durees).map(([k, v]) => k + ' ' + Math.round(v / (window.__faites = " + ((n - a) / q.pas) + ")) ).join(', ')")})`);
    }
    await page.evaluer("window.__finir()");
    await e.finir();
    renameSync(provisoire, f);
    await nav.fermer();
    console.log(`${nom} : faite en ${Math.round((Date.now() - debut) / 1000)} s`);
  }
  return sorties;
}

async function son() {
  const { composer } = await import("./son/composer.mjs");
  return composer(adresse);
}
async function assembler(sorties, bande, nom) {
  const liste = join(SEGMENTS, `${SENS}liste.txt`);
  writeFileSync(liste, sorties.map((f) => `file '${f.replaceAll("\\", "/")}'`).join("\n"));
  const f = join(SORTIE, nom);
  execFileSync(ffmpeg(), ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", liste, ...(bande ? ["-i", bande] : []), "-c:v", "copy", ...(bande ? ["-c:a", "aac", "-b:a", "320k", "-shortest"] : []), ...COULEUR, "-movflags", "+faststart", f]);
  console.log("→", f);
}

try {
  if (mode === "image") await images();
  else if (mode === "son") await son();
  else if (mode === "morceau") await morceaux(args); // une ou plusieurs scènes en 4K, sans rien assembler
  else {
    const noms = args.length ? args : SCENES, sorties = await morceaux(noms);
    const bande = noms.length === SCENES.length && existsSync(join(VIDEO, "son", "composer.mjs")) ? await son() : null;
    await assembler(sorties, bande, mode === "film" ? `eswim-${SENS}4k.mp4` : `essai${VERTICAL ? "-vertical" : ""}${args.length ? "-" + args.join("-") : ""}.mp4`);
  }
} finally { serveur.close(); serveur.closeAllConnections(); }
process.exit();
