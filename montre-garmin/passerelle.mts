/**
 * Pour essayer l'appli dans la montre simulée avec le vrai site, lancé sur ce PC : `npm run dev`, puis
 *
 *   node montre-garmin/passerelle.mts       (--natation : laisse passer les vrais fichiers, voir `pourLeSimulateur`)
 *
 * La montre simulée parle à cette passerelle (http://127.0.0.1:8787), qui transmet au site et écrit ce qui passe.
 */
import { createServer } from "node:http";
import { crc } from "../src/fit.ts";

const SITE = "http://localhost:5173", PORT = 8787, VRAIS = process.argv.includes("--natation");

/**
 * Le simulateur de Garmin (SDK 9.3.1) ne garde que quatre sports : général, course, vélo et multisport. Il jette la natation
 * sans rien dire, sur toutes les montres. On change donc l'octet du sport (natation 5 → général 0), et rien d'autre :
 * l'appli s'essaie jusqu'au bout. La vraie montre, elle, reçoit le vrai fichier.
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

createServer(async (q, r) => {
  const chemin = q.url ?? "/", { authorization } = q.headers;
  try {
    if (!chemin.startsWith("/api/montre")) return void r.writeHead(302, { location: SITE }).end();
    q.resume();
    const s = await fetch(SITE + chemin, { method: q.method, headers: authorization ? { authorization } : {} });
    const type = s.headers.get("content-type") ?? "", recu = new Uint8Array(await s.arrayBuffer());
    const octets = type.includes("fit") && !VRAIS ? pourLeSimulateur(recu) : recu;
    console.log(new Date().toLocaleTimeString("fr-FR"), q.method, chemin, "→", s.status, `${octets.length} octets`);
    r.writeHead(s.status, { "content-type": type, "content-length": octets.length }).end(octets);
  } catch (e) {
    console.log("Le site ne répond pas : `npm run dev` est-il lancé ?", (e as Error).message);
    r.writeHead(502).end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Passerelle prête : http://127.0.0.1:${PORT} → ${SITE}`));
