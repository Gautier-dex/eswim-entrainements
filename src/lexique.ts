/**
 * Les mots et abréviations des séances (« jb », « educ », « descendant »…), expliqués simplement.
 * Dans la fiche, chaque mot reconnu est souligné en pointillé : un clic (ou un toucher) affiche sa définition,
 * et la liste des mots de la séance est rappelée sous le déroulé.
 */
import { esc } from "./commun";

export interface Terme {
  /** le mot tel qu'on l'affiche dans le lexique */
  mot: string;
  definition: string;
  /** ce qu'on reconnaît dans le texte (mot entier, sans tenir compte des majuscules) */
  motif: string;
}

/** Un mot entier, accents compris. */
const entier = (s: string) => `(?<![\\p{L}\\d])(?:${s})(?![\\p{L}\\d])`;

export const TERMES: Terme[] = [
  { mot: "cr", definition: "Crawl.", motif: entier("cr") },
  { mot: "nl", definition: "Nage libre : en pratique, le crawl.", motif: entier("nl") },
  { mot: "br", definition: "Brasse.", motif: entier("br") },
  { mot: "pap", definition: "Papillon.", motif: entier("pap") },
  { mot: "4n", definition: "4 nages : papillon, dos, brasse, crawl, dans cet ordre (sauf « ordre inverse »).", motif: entier("4n") },
  { mot: "spé", definition: "Spécialité : la nage préférée de chaque nageur.", motif: entier("spé") },
  { mot: "jb", definition: "Jambes seules, en général avec une planche.", motif: entier("jb") },
  { mot: "educ", definition: "Éducatif : un exercice qui isole un geste de la nage pour le travailler.", motif: entier("[ée]duc|[ée]ducatifs?") },
  { mot: "récup", definition: "Récupération : repos au mur, ou nage très souple.", motif: entier("r[ée]cup") },
  { mot: "pull-buoy", definition: "Flotteur serré entre les cuisses : on nage avec les bras seuls.", motif: entier("pull(?:[- ]buoy)?") },
  { mot: "impairs / pairs", definition: "Dans une série, les répétitions n° 1, 3, 5… (impairs) et n° 2, 4, 6… (pairs).", motif: entier("impairs|pairs") },
  { mot: "souple", definition: "Allure très facile, pour récupérer en nageant.", motif: entier("souples?") },
  { mot: "descendant", definition: "Chaque répétition un peu plus rapide que la précédente.", motif: entier("descendants?|descendante?s?") },
  { mot: "progressif", definition: "On accélère du début à la fin de la distance (ou de la série).", motif: entier("progressi(?:f|fs|ve|ves|vement)") },
  { mot: "négatif", definition: "Negative split : la 2e moitié plus vite que la 1re.", motif: entier("en négatif|negative split") },
  { mot: "départ", definition: "« Départ 1:30 » : on repart toutes les 1 min 30, nage et repos compris.", motif: entier("départ(?: toutes les)?(?= \\d)") },
  { mot: "départ plongé", definition: "Départ du plot, en plongeant.", motif: entier("départs? plongés?") },
  { mot: "seuil", definition: "Effort soutenu, qu'on peut tenir une trentaine de minutes : on respire fort mais on contrôle.", motif: entier("seuil") },
  { mot: "aérobie", definition: "Effort modéré, qu'on peut tenir longtemps.", motif: entier("aérobie") },
  { mot: "allure", definition: "La vitesse visée : « allure 400 » = celle de son 400 m en course.", motif: entier("allure") },
  { mot: "à fond", definition: "Vitesse maximale.", motif: entier("à fond") },
  { mot: "coulée", definition: "Glisse sous l'eau, bras tendus, après le départ ou le virage.", motif: entier("coulées?") },
  { mot: "ondulée", definition: "Coulée avec des ondulations de tout le corps, comme les jambes du papillon.", motif: entier("ondulées?|ondulations?") },
  { mot: "godille", definition: "Mains qui dessinent des 8 dans l'eau, bras devant : on sent l'appui de l'eau.", motif: entier("godille") },
  { mot: "rattrapé", definition: "Crawl où une main attend l'autre devant avant de tirer.", motif: entier("rattrapée?s?") },
  { mot: "poings fermés", definition: "Nager poings serrés pour sentir l'appui de l'avant-bras.", motif: entier("poings? fermés") },
  { mot: "battements", definition: "Les jambes du crawl ou du dos.", motif: entier("battements?") },
  { mot: "3 temps", definition: "Une respiration tous les 3 mouvements de bras, à droite puis à gauche.", motif: entier("[357] temps") },
  { mot: "hypoxie", definition: "Respiration réduite : on respire moins souvent que d'habitude.", motif: entier("hypoxie") },
  { mot: "culbute", definition: "Virage en roulade, en crawl et en dos.", motif: entier("culbutes?") },
  { mot: "swolf", definition: "Score d'efficacité : temps + nombre de coups de bras sur la longueur. Plus il est bas, mieux c'est.", motif: entier("swolf") },
  { mot: "FC", definition: "Fréquence cardiaque, en battements par minute.", motif: entier("FC") },
];

const MOTIFS = TERMES.map((t) => new RegExp(t.motif, "giu"));

/** Les termes présents dans un texte, dans l'ordre du lexique. */
export function termesDe(textes: string[]): Terme[] {
  const tout = textes.join(" \n ");
  return TERMES.filter((_, i) => {
    MOTIFS[i].lastIndex = 0;
    return MOTIFS[i].test(tout);
  });
}

/** Le texte d'une ligne, échappé, avec les termes reconnus soulignés (un clic montre leur définition). */
export function texteAvecTermes(texte: string): string {
  // on repère les morceaux sur le texte brut, puis on échappe chaque morceau
  const marques: { debut: number; fin: number; i: number }[] = [];
  MOTIFS.forEach((re, i) => {
    re.lastIndex = 0;
    for (const m of texte.matchAll(re)) {
      const debut = m.index!;
      const fin = debut + m[0].length;
      if (!marques.some((x) => debut < x.fin && fin > x.debut)) marques.push({ debut, fin, i });
    }
  });
  marques.sort((a, b) => a.debut - b.debut);
  let html = "";
  let pos = 0;
  for (const m of marques) {
    html += esc(texte.slice(pos, m.debut));
    html += `<span class="terme" data-terme="${m.i}">${esc(texte.slice(m.debut, m.fin))}</span>`;
    pos = m.fin;
  }
  return html + esc(texte.slice(pos));
}
