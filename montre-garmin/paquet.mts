/**
 * Le zip à donner à une personne qui a une vraie montre Garmin : l'appli pour chaque montre, et le mode d'emploi.
 *
 *     node montre-garmin/paquet.mts            → montre-garmin/sortie/ESWIM-essai-Garmin.zip
 *
 * Il fabrique l'appli « en ligne » (monkey.jungle) pour chaque montre de manifest.xml, chacune dans son dossier : deux
 * fabrications au même endroit se gênent. Celles qui sont déjà à jour ne sont pas refaites. La clé qui signe reste sur ce
 * PC, elle n'est jamais dans le zip.
 */
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const ICI = import.meta.dirname, SORTIE = join(ICI, "sortie"), VRAIES = join(SORTIE, "vraies");
const SDK = "C:/Garmin/sdk/bin", CLE = "C:/Garmin/cle/cle-eswim.der", JAVA = "C:/Android/jdk/bin/java.exe";
const MONTRES = join(process.env.APPDATA!, "Garmin/ConnectIQ/Devices");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const NOM = "ESWIM-essai-Garmin", PAQUET = join(SORTIE, NOM);
const lancer = promisify(execFile);

/** Une famille par dossier : on cherche « tactix », pas « fēnix 7X / tactix 7 / quatix 7X ». */
const FAMILLES = ["Forerunner", "fenix", "epix", "Enduro", "Instinct", "MARQ", "quatix", "tactix", "D2", "Descent"];

/** « fēnix® 7 / quatix® 7 » → [["fenix", "fenix 7"], ["quatix", "quatix 7"]]. Sans accent, « / » ni « : » : ce sont des noms de dossier. */
export function dossiers(nom: string): [string, string][] {
  const par = new Map<string, string[]>();
  let famille = "";
  for (const bout of nom.normalize("NFD").replace(/[^\x20-\x7e–]/g, "").replace(/–/g, "-").replace(/:/g, " -").split(" / ")) {
    const trouvee = FAMILLES.find((f) => bout.toLowerCase().startsWith(f.toLowerCase()));
    if (trouvee) famille = trouvee;
    if (!famille) throw new Error(`Famille inconnue : ${nom}`);
    par.set(famille, [...(par.get(famille) ?? []), bout.replace(/\s+/g, " ").trim()]);
  }
  return [...par].map(([f, noms]) => [f, [...new Set(noms)].join(", ")]);
}

async function fabriquer(id: string) {
  const la = join(VRAIES, id);
  mkdirSync(la, { recursive: true });
  const { stdout, stderr } = await lancer(JAVA, [
    "-Dfile.encoding=UTF-8", "-jar", `${SDK}/monkeybrains.jar`,
    "-f", join(ICI, "monkey.jungle"), "-d", id, "-o", join(la, "ESWIM.prg"), "-y", CLE, "-l", "2",
  ]);
  return (stdout + stderr).split("\n").filter((l) => /WARNING|ERROR/.test(l) && !/launcher icon/i.test(l));
}

const ids = [...readFileSync(join(ICI, "manifest.xml"), "utf8").matchAll(/<iq:product id="(\w+)"/g)].map((m) => m[1]);
rmSync(PAQUET, { recursive: true, force: true });

/** La date du dernier changement de l'appli. */
const change = Math.max(...["source", "resources", "monkey.jungle", "manifest.xml"].flatMap((f) => {
  const chemin = join(ICI, f);
  return statSync(chemin).isDirectory() ? readdirSync(chemin, { recursive: true }).map((g) => statSync(join(chemin, String(g))).mtimeMs) : [statSync(chemin).mtimeMs];
}));
const aJour = (id: string) => statSync(join(VRAIES, id, "ESWIM.prg"), { throwIfNoEntry: false })?.mtimeMs! > change;
const reste = ids.filter((id) => !aJour(id)), remarques = new Map<string, string[]>();
await Promise.all(Array.from({ length: Math.max(1, availableParallelism() >> 1) }, async () => {
  for (let id = reste.shift(); id; id = reste.shift()) for (const r of await fabriquer(id)) remarques.set(r, [...(remarques.get(r) ?? []), id]);
}));
for (const [r, ou] of remarques) console.log(`${ou.length} montre(s), dont ${ou[0]} : ${r}`);

const pris = new Set<string>();
for (const id of ids) {
  const prg = join(VRAIES, id, "ESWIM.prg");
  // l'adresse du site en ligne, pas celle de l'essai sur ce PC
  const octets = readFileSync(prg).toString("latin1");
  if (!octets.includes("https://eswim.pages.dev") || octets.includes("127.0.0.1")) throw new Error(`${id} : mauvaise adresse du site`);
  for (const [famille, nom] of dossiers(JSON.parse(readFileSync(join(MONTRES, id, "compiler.json"), "utf8")).displayName)) {
    const la = join(PAQUET, "Applis", famille, nom);
    if (pris.has(la.toLowerCase())) throw new Error(`Deux montres pour « ${nom} »`);
    pris.add(la.toLowerCase());
    cpSync(prg, join(la, "ESWIM.prg"));
  }
}
console.log(`${ids.length} montres, ${pris.size} dossiers`);

const guide = join(ICI, "mode-d-emploi", "index.html");
if (existsSync(guide)) {
  execFileSync(EDGE, ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--user-data-dir=${join(SORTIE, "edge")}`, `--print-to-pdf=${join(PAQUET, "A LIRE - Mode d'emploi.pdf")}`, pathToFileURL(guide).href], { stdio: "ignore" });
  const zip = join(SORTIE, `${NOM}.zip`);
  rmSync(zip, { force: true });
  execFileSync("C:/Windows/System32/tar.exe", ["-a", "-cf", zip, "-C", SORTIE, NOM]);
  console.log(`${zip} : ${Math.round(statSync(zip).size / 1024)} Ko`);
}
