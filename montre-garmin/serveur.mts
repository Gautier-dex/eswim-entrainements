/**
 * Le site d'essai, pour la montre simulée : il joue le rôle du site en ligne et du téléphone, sur ce PC seulement.
 * Il donne un code à la montre, on le tape sur http://localhost:8787, puis elle reçoit quelques vraies séances.
 *
 *   node montre-garmin/serveur.mts          (--relier : la montre est reliée toute seule, sans taper le code ;
 *                                            --natation : envoie les vrais fichiers, voir `pourLeSimulateur`)
 *
 * Ce qu'il répond est ce que le vrai site devra répondre :
 *   POST /api/montre                     → { jeton, code, secondes }          (comme pour la montre Samsung)
 *   GET  /api/montre/garmin?version=     → { reliee, attend, version, seances? }
 *   GET  /api/montre/garmin/seance.fit?id=&bassin=&partie=                    l'entraînement, au format FIT
 */
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { crc, fichiersDe, type Bassin } from "../src/garmin.ts";
import type { Seance, Versions } from "../src/types.ts";

/** « numéro » ou « numéro:version », comme les favoris du site. La dernière tient en deux parties. */
const FAVORIS = ["67:1000", "2152", "2089", "2505:1000", "2351"];
const PORT = 8787, SEUL = process.argv.includes("--relier"), VRAIS = process.argv.includes("--natation");

const lire = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"));
const catalogue: Seance[] = ["seances", "seances-web", "seances-instagram"].flatMap((f) => lire(`${f}.json`));
const versions: Versions = lire("versions.json");

function favori(cle: string) {
  const [id, version = "originale"] = cle.split(":"), s = catalogue.find((x) => String(x.id) === id);
  const autre = (versions as any)[id]?.[version];
  if (!s || (version !== "originale" && !autre)) throw new Error(`pas de séance ${cle}`);
  return { seance: version === "originale" ? s : { ...s, ...autre }, version };
}
const fichiers = (cle: string, bassin: Bassin) => {
  const { seance, version } = favori(cle);
  return fichiersDe(seance, version, bassin);
};
/** Le strict nécessaire : une montre a peu de mémoire. */
const seances = FAVORIS.map((id) => {
  const de25 = fichiers(id, 25);
  return { id, titre: favori(id).seance.titre, m: de25.reduce((t, f) => t + f.m, 0), parties: { 25: de25.length, 50: fichiers(id, 50).length } };
});

/**
 * Le simulateur de Garmin (SDK 9.3.1) ne garde que quatre sports : général, course, vélo et multisport. Il jette la natation
 * sans rien dire, sur toutes les montres. On change donc l'octet du sport (natation 5 → général 0), et rien d'autre :
 * l'appli s'essaie jusqu'au bout. La vraie montre, elle, doit recevoir le vrai fichier (`--natation`).
 */
function pourLeSimulateur(octets: Uint8Array) {
  const o = octets.slice(), vue = new DataView(o.buffer);
  // l'en-tête (14), puis file_id et workout : chacun sa définition (6 octets + 3 par champ), puis un octet et ses valeurs
  let i = 14;
  const taille = (d: number) => Array.from({ length: o[d + 5] }, (_, n) => o[d + 7 + 3 * n]).reduce((a, b) => a + b, 0);
  i += 6 + 3 * o[i + 5] + 1 + taille(i);
  const sport = i + 6 + 3 * o[i + 5] + 1;
  if (vue.getUint16(i + 3, true) !== 26 || o[i + 6] !== 4 || o[sport] !== 5) throw new Error("le sport n'est plus où on le cherche");
  o[sport] = 0;
  vue.setUint16(o.length - 2, crc(o.subarray(0, -2)), true);
  return o;
}

const VERSION = String(Date.now());
const montres = new Map<string, { code: string; reliee: boolean }>();

const json = (r: ServerResponse, d: unknown, status = 200) => r.writeHead(status, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(d));
const page = (r: ServerResponse, message = "") =>
  r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ESWIM, essai montre Garmin</title><style>body{font:18px system-ui;max-width:26em;margin:3em auto;padding:0 1em}input{font:32px system-ui;width:7em;letter-spacing:.2em}button{font:inherit;padding:.5em 1em}</style>
<h1>Relier ma montre Garmin</h1><p>Tape le code affiché sur la montre.</p><form method="post" action="/lier"><input name="code" inputmode="numeric" maxlength="6" aria-label="Code" autofocus> <button>Relier</button></form><p role="status"><b>${message}</b></p>
<p>Ce site d'essai ne marche que sur ce PC. Il met ${seances.length} séances sur la montre.</p></html>`);

createServer(async (q, r) => {
  const url = new URL(q.url ?? "/", `http://localhost:${PORT}`);
  let corps = "";
  for await (const c of q) corps += c;
  const jeton = (q.headers.authorization ?? "").replace(/^Bearer /, ""), montre = montres.get(jeton);
  console.log(new Date().toLocaleTimeString("fr-FR"), q.method, url.pathname + url.search);

  if (url.pathname === "/") return page(r);
  if (url.pathname === "/lier") {
    const code = new URLSearchParams(corps).get("code")?.trim(), m = [...montres.values()].find((x) => x.code && x.code === code);
    if (!m) return page(r, "Ce code n'est pas bon. Regarde celui de la montre.");
    (m.reliee = true), (m.code = "");
    return page(r, "C'est relié. Les séances arrivent sur la montre.");
  }
  if (url.pathname === "/api/montre" && q.method === "POST") {
    const code = String(randomInt(1_000_000)).padStart(6, "0"), neuf = montre ? jeton : randomBytes(32).toString("hex");
    montres.set(neuf, { code: SEUL ? "" : code, reliee: SEUL || !!montre?.reliee });
    return json(r, { jeton: neuf, code, secondes: 600 });
  }
  if (!montre) return json(r, { erreur: "Montre inconnue." }, 401);
  if (url.pathname === "/api/montre/garmin")
    return json(r, { reliee: montre.reliee, attend: !!montre.code, version: VERSION, ...(montre.reliee && url.searchParams.get("version") !== VERSION ? { seances } : {}) });
  if (url.pathname === "/api/montre/garmin/seance.fit" && montre.reliee) {
    const id = url.searchParams.get("id") ?? "", bassin = url.searchParams.get("bassin") === "50" ? 50 : 25;
    const f = FAVORIS.includes(id) ? fichiers(id, bassin)[Number(url.searchParams.get("partie") ?? 1) - 1] : undefined;
    if (!f) return json(r, { erreur: "Séance inconnue." }, 404);
    const octets = VRAIS ? f.octets : pourLeSimulateur(f.octets);
    return r.writeHead(200, { "content-type": "application/vnd.ant.fit", "content-length": octets.length, "content-disposition": `attachment; filename="${f.nom}"` }).end(octets);
  }
  return json(r, { erreur: "Demande inconnue." }, 404);
}).listen(PORT, "127.0.0.1", () => console.log(`Site d'essai : http://localhost:${PORT}\n${seances.map((s) => `  ${s.id} : ${s.titre}, ${s.m} m, ${s.parties[25]} partie(s)`).join("\n")}`));
