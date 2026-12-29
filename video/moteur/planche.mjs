// Une planche-contact pour relire une prise ou un film d'un coup d'œil :
// node video/moteur/planche.mjs <sortie.jpg> <colonnes> <largeur> <dossier de jpg | fichier vidéo> [images par seconde, 2 sinon] [début en s] [durée en s]
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ffmpeg } from "./chemins.mjs";
const [sortie, col, large, source, ips = "2", de = "0", duree = "60"] = process.argv.slice(2);
const dossier = statSync(source).isDirectory(), n = Math.ceil((dossier ? Math.min(+duree, readdirSync(source).filter((f) => f.endsWith(".jpg")).length / 60 - de) : +duree) * ips);
execFileSync(ffmpeg(), ["-hide_banner", "-loglevel", "error", "-y", ...(dossier ? ["-framerate", "60"] : []), "-ss", de, "-t", duree, "-i", dossier ? join(source, "%05d.jpg") : source,
  "-vf", `fps=${ips},scale=${large}:-1,tile=${col}x${Math.ceil(n / col)}:padding=6:color=black`, "-frames:v", "1", "-q:v", "3", sortie]);
