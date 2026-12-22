// Ce que disent les entraîneurs au bord du bassin (entraineurs.ts les dessine, evenements.ts choisit le moment).
//
// Le site est public, et deux de ces entraîneurs existent vraiment. Donc :
//   - entre guillemets français : une vraie phrase, documentée, avec sa source ici ;
//   - sans guillemets : une réplique écrite pour le site, dans le ton du personnage ou d'après une idée qu'il a exprimée.
// Pas de phrase blessante, et rien qui prête à quelqu'un des propos embarrassants.

import type { IdEntraineur } from "./entraineurs";

/** avant : son nageur arrive ou attend sur le plot ; pendant : il nage ; apres : il sort de l'eau. */
export type Moment = "avant" | "pendant" | "apres";

export interface Phrase {
  /** {prenom} : le prénom du champion qu'il suit. */
  texte: string;
  ton: "crie" | "parle";
  /** Sans moment : à n'importe quel moment. */
  moment?: Moment;
  /** Seulement pour un champion, ou seulement pour les nageurs du club. */
  pour?: "champion" | "club";
}

export const PHRASES: Record<IdEntraineur, Phrase[]> = {
  lucas: [
    // Philippe Lucas à l'un de ses nageurs, Dunkerque, 2012 (« Dernier Round », Intérieur Sport, Canal+), rapporté par
    // https://www.lechosportif.com/articles/natation/la-tendresse-de-philippe-lucas-avec-amaury-levaux/
    { texte: "« Tu vas aux Jeux Olympiques ? Tu vas faire quoi ? Tu vas conduire le car ? »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "1'20 ? Avec ça, tu vas pas aux Jeux !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "On n'est pas là pour faire trempette !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "T'appelles ça des jambes ? Allez, ça bat !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "Le dos, c'est bien gentil. Allez, 400 !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "Hop, hop, hop ! On s'endort pas !", ton: "crie", moment: "pendant" },
    { texte: "Allez ! Allez ! ALLEZ !", ton: "crie", moment: "pendant" },
    { texte: "Bon, ça suffit pas. Il faut être très, très bon !", ton: "crie", moment: "pendant" },
    { texte: "La base ? L'entraînement !", ton: "parle" },
    { texte: "On parle moins, on nage plus.", ton: "parle" },
    { texte: "Allez {prenom}, montre-leur qui c'est, la patronne !", ton: "crie", moment: "avant", pour: "champion" },
    { texte: "{prenom}, on accélère, là !", ton: "crie", moment: "pendant", pour: "champion" },
    { texte: "C'est bien, {prenom}. Demain, on fait mieux.", ton: "parle", moment: "apres", pour: "champion" },
  ],
  bowman: [
    // d'après ce qu'il criait à Phelps pour qu'il nage la course répétée dans sa tête (Charles Duhigg, « The Power of Habit »)
    { texte: "{prenom}, lance la cassette !", ton: "crie", moment: "pendant", pour: "champion" },
    // d'après https://news.asu.edu/20170130-sun-devil-life-bob-bowman-uses-michael-phelps-explain-how-achieve-excellence
    { texte: "Tout se joue dans les détails.", ton: "parle" },
    { texte: "Le succès, ça ne monte jamais tout droit.", ton: "parle" },
    { texte: "Pas content de ton temps ? Parfait, tu vas progresser.", ton: "parle", pour: "club" },
    { texte: "Comme à l'entraînement, {prenom}.", ton: "parle", moment: "avant", pour: "champion" },
    { texte: "Reste long, {prenom}, reste long !", ton: "crie", moment: "pendant", pour: "champion" },
    { texte: "Joli virage. On garde ça.", ton: "parle", moment: "pendant" },
    { texte: "Allonge ta nage, prends ton temps.", ton: "parle", moment: "pendant", pour: "club" },
    // d'après https://www.nbcsports.com/olympics/news/leon-marchand-swimming-france-bob-bowman
    { texte: "Dix minutes pour la presse, et au lit !", ton: "parle", moment: "apres", pour: "champion" },
  ],
  eswim: [
    { texte: "À vos marques…", ton: "parle", moment: "avant", pour: "champion" },
    { texte: "Regardez {prenom}, et faites pareil !", ton: "crie", moment: "pendant", pour: "champion" },
    { texte: "Quelle course ! Bravo !", ton: "crie", moment: "apres", pour: "champion" },
    { texte: "Allez ESWIM !", ton: "crie", moment: "pendant" },
    { texte: "On pousse fort au mur !", ton: "crie", moment: "pendant" },
    { texte: "Allonge, allonge !", ton: "crie", moment: "pendant" },
    { texte: "Les coudes hauts !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "Encore un 50 et c'est fini. Promis.", ton: "parle", moment: "pendant", pour: "club" },
    { texte: "On respire tous les trois temps.", ton: "parle", moment: "pendant", pour: "club" },
    { texte: "Qui a encore pris mes plaquettes ?", ton: "parle", pour: "club" },
    { texte: "On ne court pas au bord du bassin !", ton: "crie", pour: "club" },
  ],
};
