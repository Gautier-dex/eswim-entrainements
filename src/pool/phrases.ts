// Ce que disent les entraîneurs au bord du bassin (entraineurs.ts les dessine, evenements.ts choisit le moment).
//
// Le site est public, et deux de ces entraîneurs existent vraiment. Donc :
//   - entre guillemets français : une vraie phrase, documentée, avec sa source ici, mot pour mot (gros mots compris) ;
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
  /** Seulement pour un champion, pour celui-là (son id dans champions.ts), ou seulement pour les nageurs du club. */
  pour?: "champion" | "laure-manaudou" | "club";
}

export const PHRASES: Record<IdEntraineur, Phrase[]> = {
  lucas: [
    // À Amaury Leveaux, qui avait manqué l'entraînement du matin, Dunkerque, 2012 (« Dernier Round », Intérieur Sport,
    // Canal+), rapporté par https://www.lechosportif.com/articles/natation/la-tendresse-de-philippe-lucas-avec-amaury-levaux/
    // Mot pour mot, gros mots compris : c'est la demande du responsable, ne pas les censurer.
    { texte: "« Tu vas aux Jeux Olympiques ? Tu vas faire quoi ? Tu vas conduire le car ? »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "« Regarde cette putain de caméra, champion du monde de mes couilles ! »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "« Ça fait trois fois que j'te dis ! »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "« Tu veux que je vienne te border peut-être ? »", ton: "crie", moment: "pendant", pour: "club" },
    // Entretien, « Paroles de Coaches II », Fédération Française de Natation, septembre 2021, pages 10 et suivantes :
    // https://www.ffnatation.fr/sites/default/files/2023-11/paroles_de_coachesii.pdf
    // les deux premières à Laure Manaudou, la troisième à Hanna Shcherba, la quatrième sur la première coulée de Laure
    { texte: "« Hop hop hop, tu fais le 200. »", ton: "crie", moment: "pendant" },
    { texte: "« Le dos, c'est bien gentil, mais tu vas faire du 400 mètres. »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "« Oublie le 200 et fais du 200\u00a0m 4\u00a0nages. »", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "« Bam, puissante, explosive, boum, en ligne, feu, compétitrice ! »", ton: "crie", moment: "pendant", pour: "laure-manaudou" },
    { texte: "« Moi, je l'ai vue tout de suite ! Dès la première coulée. »", ton: "parle", moment: "apres", pour: "laure-manaudou" },
    { texte: "« Moi, j'ai l'œil, ça peut compenser. »", ton: "parle" },
    { texte: "« Ce n'est pas parce que je n'écris pas que je fais n'importe quoi. »", ton: "parle" },
    { texte: "« L'entraînement, ce n'est que de l'adaptation. »", ton: "parle" },
    { texte: "« Si je n'entraîne plus, je vais passer ma vie au bistrot. »", ton: "parle" },
    // https://www.eurosport.fr/natation/lucas-mentor-atypique_sto629188/story.shtml (21 août 2004, propos recueillis par l'AFP)
    { texte: "« Si tu ne bosses pas, tu n'arrives à rien, et même quand tu bosses, tu n'es sûr de rien. »", ton: "parle" },
    // sur sa carrière de nageur : https://fr.wikipedia.org/wiki/Philippe_Lucas
    { texte: "Moi, nageur ? « J'étais une tringle. »", ton: "parle" },
    // la phrase fétiche de sa marionnette, aux Guignols de l'info : sans guillemets, ce n'est pas lui
    { texte: "Pis c'est tout !", ton: "crie" },
    { texte: "1'20 ? Avec ça, tu vas pas aux Jeux !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "On n'est pas là pour faire trempette !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "T'appelles ça des jambes ? Allez, ça bat !", ton: "crie", moment: "pendant", pour: "club" },
    { texte: "On s'endort pas, là !", ton: "crie", moment: "pendant" },
    { texte: "Allez ! Allez ! ALLEZ !", ton: "crie", moment: "pendant" },
    { texte: "Bon, ça suffit pas. Il faut être très, très bon !", ton: "crie", moment: "pendant" },
    { texte: "On parle moins, on nage plus.", ton: "parle" },
    { texte: "Allez {prenom}, montre-leur qui c'est, la patronne !", ton: "crie", moment: "avant", pour: "laure-manaudou" },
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
  // la prof d'aquagym ne vient que pour son cours (REPLIQUES, plus bas)
  gym: [],
};

/** Ce qu'on entend autour d'une ligne réservée (creneaux.ts). En tête : ! pour crier. */
export interface Repliques {
  libere: string[]; // la ligne se vide
  entree: string[]; // le groupe se met à l'eau
  nage: string[]; // pendant une série
  repos: string[]; // au mur, quand la série n'a pas d'annonce à elle
  appel: string; // à la fin, le coach demande…
  cri: string; // … et tout le groupe répond
  fin: string[];
}

export const REPLIQUES: Record<"eswim" | "requins" | "aquagym" | "canards" | "flamants" | "manchots" | "grenouilles", Repliques> = {
  eswim: {
    libere: ["Cette ligne est réservée ESWIM, merci !", "On libère la ligne, s'il vous plaît !", "Pardon, c'est notre créneau !"],
    entree: ["!Allez, tout le monde à l'eau !", "Un par un, et on laisse trois secondes.", "!Le dernier à l'eau range les planches !"],
    nage: [
      "!Allez ESWIM !",
      "!On reste groupés !",
      "!On pousse fort au mur !",
      "!Allonge, allonge !",
      "!Les coudes hauts !",
      "!On ne double pas, on s'encourage !",
      "Joli train. On garde l'écart.",
      "On respire tous les trois temps.",
      "Là, c'est propre. Là, ça me plaît.",
      "!Les pieds ! J'entends pas les pieds !",
      "Qui a dit « c'est la dernière » ?",
    ],
    repos: ["On souffle. Dix secondes, pas plus."],
    appel: "!C'est qui, les requins ?",
    cri: "C'EST NOUS !",
    fin: ["Belle séance. On range le matériel !", "Merci tout le monde, à la prochaine !", "Bien travaillé. Et on s'étire !"],
  },
  requins: {
    libere: ["Attention, les petits requins arrivent !", "La ligne est pour l'école de natation, merci !"],
    entree: ["!Qui fait la plus grosse bombe ?", "On marche au bord, on ne court pas !", "!Et plouf ! Au suivant !"],
    nage: [
      "!On bat des pieds, comme un petit moteur !",
      "!On fait mousser l'eau !",
      "!Les bras bien tendus sur la planche !",
      "Super, tu vas jusqu'au bout !",
      "!On souffle dans l'eau, ça fait des bulles !",
      "Et on ne mange pas la planche…",
    ],
    repos: ["On met la tête sous l'eau. Trois, deux, un…"],
    appel: "!On crie comme un requin !",
    cri: "GRRRAOU !",
    fin: ["Bravo les petits requins ! Au goûter !", "Vous avez tous été champions. Tous !"],
  },
  aquagym: {
    libere: ["Le cours d'aquagym va commencer !", "!Poussez-vous un peu, on va danser !"],
    entree: ["!Allez, on se jette à l'eau !", "Elle est bonne, promis !", "On se place, face à moi !"],
    nage: ["Encore huit ! J'ai dit huit ? Seize !", "!Je veux voir des sourires !", "On respire, on respire !", "!Magnifique, les bonnets à fleurs !"],
    repos: ["On relâche les épaules."],
    appel: "!Et on s'applaudit !",
    cri: "BRAVO !",
    fin: ["Bravo tout le monde ! À la semaine prochaine !", "Demain, vous sentirez des muscles inconnus."],
  },
  canards: {
    libere: ["Ligne réservée aux Canards, merci !"],
    entree: ["!Tout le monde à la mare !"],
    nage: ["!On cancane moins, on nage plus !", "!En file, comme derrière maman !", "Ça glisse tout seul, sur ces plumes.", "!On garde l'écart !"],
    repos: ["On se secoue les plumes."],
    appel: "!Et les Canards font…",
    cri: "COIN COIN !",
    fin: ["Merci de l'accueil, ESWIM !"],
  },
  flamants: {
    libere: ["Ligne réservée aux Flamants, merci !"],
    entree: ["!On y va, avec élégance !"],
    nage: ["!Les deux jambes, on n'est pas à l'arrêt !", "!Le cou long, le dos plat !", "Quelle allure. Quelle couleur.", "!On garde l'écart !"],
    repos: ["On se repose. Sur deux pattes, cette fois."],
    appel: "!Qui a la classe ?",
    cri: "LES FLAMANTS !",
    fin: ["Merci de l'accueil, ESWIM !"],
  },
  manchots: {
    libere: ["Ligne réservée aux Manchots, merci !"],
    entree: ["!Allez, on quitte la banquise !"],
    nage: ["Un peu chaude, cette eau, non ?", "!Serrez-vous, comme à la maison !", "!On glisse, on glisse !", "!On garde l'écart !"],
    repos: ["On se réchauffe. Enfin, on se refroidit."],
    appel: "!Il fait froid ?",
    cri: "MÊME PAS !",
    fin: ["Merci de l'accueil, ESWIM !"],
  },
  grenouilles: {
    libere: ["Ligne réservée aux Grenouilles, merci !"],
    entree: ["!Tout le monde saute du nénuphar !"],
    nage: ["!Poussez avec les cuisses !", "!Plus loin à chaque coup de jambes !", "La brasse, c'est de famille.", "!On garde l'écart !"],
    repos: ["On coasse à voix basse, on est invités."],
    appel: "!Et les Grenouilles font…",
    cri: "CÔA CÔA !",
    fin: ["Merci de l'accueil, ESWIM !"],
  },
};

/** Le relais entre ESWIM et un club invité. */
export const RELAIS = {
  avant: ["Quatre fois 50. Et on s'encourage !", "Relais ! On ne vole pas le départ !"],
  marques: "À vos marques…",
  pendant: ["!Allez ESWIM ! Allez !", "!Il revient, il revient !", "!Fort jusqu'au mur !", "!Prépare-toi, le suivant !", "!On ne lâche rien !"],
  gagne: ["!Victoire ! Quel relais !", "!On a gagné ! Tous au chocolat chaud !"],
  perdu: ["Bien joué à eux. La revanche jeudi !", "D'accord. Bravo. Mais on veut la revanche."],
};
