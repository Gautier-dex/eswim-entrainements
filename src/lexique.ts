/**
 * Les mots et abréviations des séances (« jb », « educ », « descendant »…), expliqués simplement.
 * Dans la fiche, chaque mot reconnu est souligné en pointillé : un clic (ou un toucher) affiche sa définition,
 * et la liste des mots de la séance est rappelée sous le déroulé.
 */
import { esc } from "./commun";
import { bi } from "./langue";

export interface Terme {
  /** le mot tel qu'on l'affiche dans le lexique */
  mot: string;
  definition: string;
  /** ce qu'on reconnaît dans le texte (mot entier, sans tenir compte des majuscules) */
  motif: string;
}

/** Un mot entier, accents compris. */
const entier = (s: string) => `(?<![\\p{L}\\d])(?:${s})(?![\\p{L}\\d])`;

const FRANCAIS: Terme[] = [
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

/** Les mêmes mots pour la page anglaise, tels que les écrit le dictionnaire des séances (anglais.ts). */
const ANGLAIS: Terme[] = [
  { mot: "free", definition: "Freestyle, in other words front crawl.", motif: entier("free(?:style)?(?!-choice)") },
  { mot: "back", definition: "Backstroke.", motif: entier("(?<!on the |lower |upper |come |get |way |to[ -]|down and |press )back(?! of|[ -]to| and forth| in| half| flat| straight| down| up| after| scull)") },
  { mot: "breast", definition: "Breaststroke.", motif: entier("breast") },
  { mot: "fly", definition: "Butterfly.", motif: entier("fly") },
  { mot: "IM", definition: "Individual medley: fly, back, breast, free, in that order (unless it says “reverse”).", motif: entier("IM") },
  { mot: "best stroke", definition: "The stroke each swimmer likes best.", motif: entier("best stroke") },
  { mot: "choice", definition: "Any stroke you like.", motif: entier("choice") },
  { mot: "kick", definition: "Legs only, usually with a kickboard.", motif: entier("(?<!dolphin |flutter |scissor |-beat )kick") },
  { mot: "drill", definition: "An exercise that isolates one part of the stroke to work on it.", motif: entier("drills?") },
  { mot: "rest", definition: "Rest at the wall, after each repeat.", motif: entier("(?<=\\d (?:s|min) )rest") },
  { mot: "pull buoy", definition: "A float held between the thighs: you swim with your arms only.", motif: entier("pull buoys?") },
  { mot: "odds / evens", definition: "In a set, repeats #1, 3, 5… (odds) and #2, 4, 6… (evens).", motif: entier("odds?|evens?") },
  { mot: "easy", definition: "Very light pace, to recover while swimming.", motif: entier("easy") },
  { mot: "descend", definition: "Each repeat a little faster than the one before.", motif: entier("descend(?:s|ing)?") },
  { mot: "build", definition: "Speed up from the start to the end of the distance (or of the set).", motif: entier("builds?") },
  { mot: "negative split", definition: "The 2nd half faster than the 1st.", motif: entier("negative[- ]split(?:s|ting)?") },
  { mot: "on 1:30", definition: "Send-off: leave every 1 min 30, swimming and rest included.", motif: entier("on(?= \\d+:\\d\\d)") },
  { mot: "dive start", definition: "Start from the block, with a dive.", motif: entier("dive starts?") },
  { mot: "threshold", definition: "A strong effort you could hold for about thirty minutes: breathing hard, but in control.", motif: entier("threshold") },
  { mot: "aerobic", definition: "A moderate effort you can hold for a long time.", motif: entier("aerobic") },
  { mot: "pace", definition: "The speed to aim for: “400 pace” is the pace of your 400 m race.", motif: entier("pace") },
  { mot: "all out", definition: "Top speed.", motif: entier("all[- ]out") },
  { mot: "streamline", definition: "Arms stretched overhead, hands together, body straight: the shape to glide in off the wall.", motif: entier("streamlined?") },
  { mot: "underwater", definition: "The glide under water after the start or the turn.", motif: entier("underwaters?") },
  { mot: "breakout", definition: "Coming up from the underwater glide, and the first strokes.", motif: entier("breakouts?") },
  { mot: "dolphin kick", definition: "A wave through the whole body with both legs together, as in butterfly.", motif: entier("dolphin kicks?") },
  { mot: "flutter kick", definition: "The kick of freestyle and backstroke. “6-beat”: 6 kicks per arm cycle.", motif: entier("flutter kicks?|\\d-beat kick") },
  { mot: "sculling", definition: "Hands drawing figure eights in the water, to feel the pressure.", motif: entier("scull(?:s|ing)?") },
  { mot: "catch-up", definition: "Freestyle where one hand waits for the other in front before pulling.", motif: entier("catch-up") },
  { mot: "fists", definition: "Swim with closed fists, to feel the pressure on your forearm.", motif: entier("fists?") },
  { mot: "breathing every 3", definition: "One breath every 3 arm strokes, on one side then the other.", motif: entier("breath(?:ing|e) every(?= \\d)") },
  { mot: "hypoxic", definition: "Breathing less often than usual.", motif: entier("hypoxic") },
  { mot: "flip turn", definition: "The somersault turn of freestyle and backstroke.", motif: entier("flip turns?") },
  { mot: "broken", definition: "The distance is cut into pieces, with a few seconds of rest in between.", motif: entier("broken(?! arrow| down)") },
  { mot: "taper", definition: "Less training before a big race, to arrive rested.", motif: entier("taper(?:ing)?") },
  { mot: "SWOLF", definition: "Efficiency score: time + number of strokes for one length. The lower, the better.", motif: entier("swolf") },
  { mot: "HR", definition: "Heart rate, in beats per minute.", motif: entier("HR") },
];

export const TERMES: Terme[] = bi(FRANCAIS, ANGLAIS);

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
