/**
 * Recalibre les catégories « Jambes » et « Technique » des séances (public/data/seances*.json).
 *
 * Avant, une séance était classée « Jambes » dès qu'un seul « 4 × 25 jambes » traînait dans
 * l'échauffement : 63 % du catalogue l'était, la catégorie n'aidait plus à choisir.
 * Une séance garde maintenant la catégorie si son titre l'annonce, ou si elle y consacre
 * une vraie part de ses mètres : au moins 25 % en jambes, au moins 20 % en technique (éducatifs).
 * Le script ne fait que retirer ces deux catégories, jamais les ajouter. Une séance qui se
 * retrouverait sans aucune catégorie de travail reçoit « Endurance », comme le fait l'import
 * du Word quand il ne trouve rien (souvent des séances de nage continue, datées ou génériques).
 * Les objectifs choisis par un entraîneur dans l'éditeur (base D1) passent par-dessus et ne bougent pas.
 *
 * Usage : node scripts/objectifs.mts           (écrit les fichiers)
 *         node scripts/objectifs.mts --essai   (montre seulement ce qui changerait)
 * À relancer après un import de séances.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { calculerBloc, detailLigne, JAMBES, repetitionsBloc, TECHNIQUE_LIGNE } from "../src/calcul.ts";
import type { Bloc, Seance } from "../src/types.ts";

const FICHIERS = ["seances.json", "seances-web.json", "seances-instagram.json"];
const DOSSIER = new URL("../public/data/", import.meta.url);
const ESSAI = process.argv.includes("--essai");

// les lignes de jambes et d'éducatifs : JAMBES et TECHNIQUE_LIGNE, dans src/calcul.ts (la durée s'en sert aussi)
// dans le titre, la respiration compte aussi (comme dans l'import du Word)
const TECHNIQUE_TITRE = /techni|[ée]duc|amplitude|godille|swolf|\bbases\b|respir/i;
const SEUIL = { Jambes: 0.25, Technique: 0.2 } as const;

/** Part des mètres de la séance consacrée aux jambes et à la technique. */
function parts(blocs: Bloc[]) {
  let total = 0;
  const m = { Jambes: 0, Technique: 0 };
  for (const b of blocs) {
    const rep = repetitionsBloc(b);
    const c = calculerBloc({ ...b, repetitions: 1 });
    b.lignes.forEach((l, i) => {
      const info = c.lignes[i];
      // lignes réellement comptées : pas les sous-lignes déjà incluses, ni les « 3 × : » (leurs sous-lignes comptent)
      if (info.incluse || info.m <= 0) return;
      if (info.lecture?.type === "groupe" && (l.metres === undefined || l.metres === null)) return;
      const nage = info.m * info.fois * rep;
      total += nage;
      // la ligne, les lignes qui l'englobent (« En jambes : »), et le titre du bloc
      const contexte = [b.titre, l.texte];
      for (let j = i - 1, niv = l.niveau; j >= 0 && niv > 1; j--) {
        if (b.lignes[j].niveau < niv) {
          contexte.push(b.lignes[j].texte);
          niv = b.lignes[j].niveau;
        }
      }
      const texte = contexte.join(" ");
      // sous-lignes qui détaillent toute la distance (« 25 jb », « 50 crawl ») : au mètre près
      const detail = detailLigne(b, i, nage);
      if (detail) {
        for (const d of detail) {
          const t = `${texte} ${b.lignes[d.j].texte}`;
          if (JAMBES.test(t)) m.Jambes += d.m;
          if (TECHNIQUE_LIGNE.test(t)) m.Technique += d.m;
        }
        return;
      }
      // sous-lignes incluses (« 4 × 100 : » puis « 50 jb / 50 nage ») : la moitié
      const sous: string[] = [];
      for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > l.niveau; j++) sous.push(b.lignes[j].texte);
      const dessous = sous.join(" ");
      if (JAMBES.test(texte)) m.Jambes += nage;
      else if (JAMBES.test(dessous)) m.Jambes += nage / 2;
      if (TECHNIQUE_LIGNE.test(texte)) m.Technique += nage;
      else if (TECHNIQUE_LIGNE.test(dessous)) m.Technique += nage / 2;
    });
  }
  return total > 0 ? { Jambes: m.Jambes / total, Technique: m.Technique / total } : null;
}

const bilan = { Jambes: { avant: 0, apres: 0 }, Technique: { avant: 0, apres: 0 } };
const exemples: string[] = [];
let versEndurance = 0;

for (const f of FICHIERS) {
  const url = new URL(f, DOSSIER);
  const brut = readFileSync(url, "utf8");
  const seances = JSON.parse(brut) as Seance[];
  for (const s of seances) {
    for (const k of ["Jambes", "Technique"] as const) if (s.objectifs.includes(k)) bilan[k].avant++;
    const p = parts(s.blocs);
    if (p) {
      const garder = {
        Jambes: JAMBES.test(s.titre) || p.Jambes >= SEUIL.Jambes,
        Technique: TECHNIQUE_TITRE.test(s.titre) || p.Technique >= SEUIL.Technique,
      };
      let nouveaux = s.objectifs.filter((o) => !(o === "Jambes" || o === "Technique") || garder[o]);
      // « Internet » et « Instagram » disent d'où vient la séance : ce ne sont pas des catégories de travail
      const reelles = (l: string[]) => l.some((o) => o !== "Internet" && o !== "Instagram");
      if (reelles(s.objectifs) && !reelles(nouveaux)) {
        nouveaux = ["Endurance", ...nouveaux];
        versEndurance++;
      }
      if (nouveaux.length !== s.objectifs.length && exemples.length < 8) {
        const retires = s.objectifs.filter((o) => !nouveaux.includes(o));
        exemples.push(`${s.id} « ${s.titre} » : retire ${retires.join(", ")} (jambes ${Math.round(p.Jambes * 100)} %, technique ${Math.round(p.Technique * 100)} %)`);
      }
      s.objectifs = nouveaux;
    }
    for (const k of ["Jambes", "Technique"] as const) if (s.objectifs.includes(k)) bilan[k].apres++;
  }
  if (!ESSAI) {
    // même mise en forme que le fichier d'origine (retrait, fins de ligne)
    const retrait = brut.split(/\r?\n/)[1].match(/^ */)![0].length;
    let texte = JSON.stringify(seances, null, retrait);
    if (/\r?\n$/.test(brut)) texte += "\n";
    if (brut.includes("\r\n")) texte = texte.replace(/\n/g, "\r\n");
    writeFileSync(url, texte);
  }
}

console.log(`Jambes : ${bilan.Jambes.avant} → ${bilan.Jambes.apres} séances`);
console.log(`Technique : ${bilan.Technique.avant} → ${bilan.Technique.apres} séances`);
if (versEndurance) console.log(`${versEndurance} séance(s) sans autre catégorie passent en « Endurance ».`);
console.log(exemples.join("\n"));
if (ESSAI) console.log("(essai : rien n'a été écrit)");
