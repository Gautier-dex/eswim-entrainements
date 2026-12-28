// Ce que disent les entraîneurs au bord du bassin (entraineurs.ts les dessine, evenements.ts choisit le moment).
//
// Le site est public, et deux de ces entraîneurs existent vraiment. Donc :
//   - entre guillemets français : une vraie phrase, documentée, avec sa source ici, mot pour mot (gros mots compris) ;
//   - sans guillemets : une réplique écrite pour le site, dans le ton du personnage ou d'après une idée qu'il a exprimée.
// Pas de phrase blessante, et rien qui prête à quelqu'un des propos embarrassants.
//
// Chaque phrase est écrite dans les deux langues, bi("français", "anglais"). Une vraie citation y est traduite au plus près,
// entre guillemets anglais “ ” ; une réplique écrite pour le site peut s'adapter, du moment qu'elle reste drôle et courte.

import type { IdEntraineur } from "./entraineurs";
import { bi } from "../langue";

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
    { texte: bi("« Tu vas aux Jeux Olympiques ? Tu vas faire quoi ? Tu vas conduire le car ? »", "“You're going to the Olympics? To do what? Drive the bus?”"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("« Regarde cette putain de caméra, champion du monde de mes couilles ! »", "“Look at that fucking camera, world champion my ass!”"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("« Ça fait trois fois que j'te dis ! »", "“That's three times I've told you!”"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("« Tu veux que je vienne te border peut-être ? »", "“Want me to come and tuck you in, maybe?”"), ton: "crie", moment: "pendant", pour: "club" },
    // Entretien, « Paroles de Coaches II », Fédération Française de Natation, septembre 2021, pages 10 et suivantes :
    // https://www.ffnatation.fr/sites/default/files/2023-11/paroles_de_coachesii.pdf
    // les deux premières à Laure Manaudou, la troisième à Hanna Shcherba, la quatrième sur la première coulée de Laure
    { texte: bi("« Hop hop hop, tu fais le 200. »", "“Hup hup hup, you're doing the 200.”"), ton: "crie", moment: "pendant" },
    { texte: bi("« Le dos, c'est bien gentil, mais tu vas faire du 400 mètres. »", "“Backstroke's all very nice, but you're going to swim the 400 meters.”"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("« Oublie le 200 et fais du 200\u00a0m 4\u00a0nages. »", "“Forget the 200 and swim the 200 IM.”"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("« Bam, puissante, explosive, boum, en ligne, feu, compétitrice ! »", "“Bam, powerful, explosive, boom, in line, fire, a competitor!”"), ton: "crie", moment: "pendant", pour: "laure-manaudou" },
    { texte: bi("« Moi, je l'ai vue tout de suite ! Dès la première coulée. »", "“I spotted her right away! From her very first glide.”"), ton: "parle", moment: "apres", pour: "laure-manaudou" },
    { texte: bi("« Moi, j'ai l'œil, ça peut compenser. »", "“I've got the eye, that can make up for it.”"), ton: "parle" },
    { texte: bi("« Ce n'est pas parce que je n'écris pas que je fais n'importe quoi. »", "“Just because I don't write it down doesn't mean I do any old thing.”"), ton: "parle" },
    { texte: bi("« L'entraînement, ce n'est que de l'adaptation. »", "“Training is nothing but adaptation.”"), ton: "parle" },
    { texte: bi("« Si je n'entraîne plus, je vais passer ma vie au bistrot. »", "“If I stop coaching, I'll spend my life in the bar.”"), ton: "parle" },
    // https://www.eurosport.fr/natation/lucas-mentor-atypique_sto629188/story.shtml (21 août 2004, propos recueillis par l'AFP)
    { texte: bi("« Si tu ne bosses pas, tu n'arrives à rien, et même quand tu bosses, tu n'es sûr de rien. »", "“If you don't work, you get nowhere, and even when you do work, nothing's certain.”"), ton: "parle" },
    // sur sa carrière de nageur : https://fr.wikipedia.org/wiki/Philippe_Lucas
    { texte: bi("Moi, nageur ? « J'étais une tringle. »", "Me, a swimmer? “I was hopeless.”"), ton: "parle" },
    // la phrase fétiche de sa marionnette, aux Guignols de l'info : sans guillemets, ce n'est pas lui
    { texte: bi("Pis c'est tout !", "And that's that!"), ton: "crie" },
    { texte: bi("1'20 ? Avec ça, tu vas pas aux Jeux !", "1:20? That won't get you to the Games!"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("On n'est pas là pour faire trempette !", "We're not here to splash about!"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("T'appelles ça des jambes ? Allez, ça bat !", "You call that a kick? Come on, kick!"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("On s'endort pas, là !", "No falling asleep!"), ton: "crie", moment: "pendant" },
    { texte: bi("Allez ! Allez ! ALLEZ !", "Go! Go! GO!"), ton: "crie", moment: "pendant" },
    { texte: bi("Bon, ça suffit pas. Il faut être très, très bon !", "Not enough. You have to be very, very good!"), ton: "crie", moment: "pendant" },
    { texte: bi("On parle moins, on nage plus.", "Less talking, more swimming."), ton: "parle" },
    { texte: bi("Allez {prenom}, montre-leur qui c'est, la patronne !", "Go {prenom}, show them who's boss!"), ton: "crie", moment: "avant", pour: "laure-manaudou" },
    { texte: bi("{prenom}, on accélère, là !", "{prenom}, pick it up!"), ton: "crie", moment: "pendant", pour: "champion" },
    { texte: bi("C'est bien, {prenom}. Demain, on fait mieux.", "Good, {prenom}. Tomorrow, we do better."), ton: "parle", moment: "apres", pour: "champion" },
  ],
  bowman: [
    // d'après ce qu'il criait à Phelps pour qu'il nage la course répétée dans sa tête (Charles Duhigg, « The Power of Habit »)
    { texte: bi("{prenom}, lance la cassette !", "{prenom}, put in the videotape!"), ton: "crie", moment: "pendant", pour: "champion" },
    // d'après https://news.asu.edu/20170130-sun-devil-life-bob-bowman-uses-michael-phelps-explain-how-achieve-excellence
    { texte: bi("Tout se joue dans les détails.", "It's all in the details."), ton: "parle" },
    { texte: bi("Le succès, ça ne monte jamais tout droit.", "Success never goes straight up."), ton: "parle" },
    { texte: bi("Pas content de ton temps ? Parfait, tu vas progresser.", "Not happy with your time? Perfect, you'll improve."), ton: "parle", pour: "club" },
    { texte: bi("Comme à l'entraînement, {prenom}.", "Just like in practice, {prenom}."), ton: "parle", moment: "avant", pour: "champion" },
    { texte: bi("Reste long, {prenom}, reste long !", "Stay long, {prenom}, stay long!"), ton: "crie", moment: "pendant", pour: "champion" },
    { texte: bi("Joli virage. On garde ça.", "Nice turn. Keep that."), ton: "parle", moment: "pendant" },
    { texte: bi("Allonge ta nage, prends ton temps.", "Lengthen your stroke, take your time."), ton: "parle", moment: "pendant", pour: "club" },
    // d'après https://www.nbcsports.com/olympics/news/leon-marchand-swimming-france-bob-bowman
    { texte: bi("Dix minutes pour la presse, et au lit !", "Ten minutes for the press, then bed!"), ton: "parle", moment: "apres", pour: "champion" },
  ],
  eswim: [
    { texte: bi("À vos marques…", "Take your marks…"), ton: "parle", moment: "avant", pour: "champion" },
    { texte: bi("Regardez {prenom}, et faites pareil !", "Watch {prenom}, and do the same!"), ton: "crie", moment: "pendant", pour: "champion" },
    { texte: bi("Quelle course ! Bravo !", "What a race! Bravo!"), ton: "crie", moment: "apres", pour: "champion" },
    { texte: bi("Allez ESWIM !", "Go ESWIM!"), ton: "crie", moment: "pendant" },
    { texte: bi("On pousse fort au mur !", "Push hard off the wall!"), ton: "crie", moment: "pendant" },
    { texte: bi("Allonge, allonge !", "Reach, reach!"), ton: "crie", moment: "pendant" },
    { texte: bi("Les coudes hauts !", "High elbows!"), ton: "crie", moment: "pendant", pour: "club" },
    { texte: bi("Encore un 50 et c'est fini. Promis.", "One more 50 and we're done. Promise."), ton: "parle", moment: "pendant", pour: "club" },
    { texte: bi("On respire tous les trois temps.", "Breathe every three."), ton: "parle", moment: "pendant", pour: "club" },
    { texte: bi("Qui a encore pris mes plaquettes ?", "Who took my paddles again?"), ton: "parle", pour: "club" },
    { texte: bi("On ne court pas au bord du bassin !", "No running on the pool deck!"), ton: "crie", pour: "club" },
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
    libere: [bi("Cette ligne est réservée ESWIM, merci !", "This lane is reserved for ESWIM, thanks!"), bi("On libère la ligne, s'il vous plaît !", "Clear the lane, please!"), bi("Pardon, c'est notre créneau !", "Sorry, this is our slot!")],
    entree: [bi("!Allez, tout le monde à l'eau !", "!Come on, everybody in!"), bi("Un par un, et on laisse trois secondes.", "One by one, three seconds apart."), bi("!Le dernier à l'eau range les planches !", "!Last one in puts the kickboards away!")],
    nage: [
      bi("!Allez ESWIM !", "!Go ESWIM!"),
      bi("!On reste groupés !", "!Stay together!"),
      bi("!On pousse fort au mur !", "!Push hard off the wall!"),
      bi("!Allonge, allonge !", "!Reach, reach!"),
      bi("!Les coudes hauts !", "!High elbows!"),
      bi("!On ne double pas, on s'encourage !", "!No passing, just cheering!"),
      bi("Joli train. On garde l'écart.", "Nice train. Keep the gap."),
      bi("On respire tous les trois temps.", "Breathe every three."),
      bi("Là, c'est propre. Là, ça me plaît.", "Now that's clean. Now that I like."),
      bi("!Les pieds ! J'entends pas les pieds !", "!Feet! I can't hear those feet!"),
      bi("Qui a dit « c'est la dernière » ?", "Who said “last one”?"),
    ],
    repos: [bi("On souffle. Dix secondes, pas plus.", "Catch your breath. Ten seconds, no more.")],
    appel: bi("!C'est qui, les requins ?", "!Who are the sharks?"),
    cri: bi("C'EST NOUS !", "WE ARE!"),
    fin: [bi("Belle séance. On range le matériel !", "Good workout. Put the gear away!"), bi("Merci tout le monde, à la prochaine !", "Thanks everyone, see you next time!"), bi("Bien travaillé. Et on s'étire !", "Good work. Now stretch!")],
  },
  requins: {
    libere: [bi("Attention, les petits requins arrivent !", "Watch out, here come the little sharks!"), bi("La ligne est pour l'école de natation, merci !", "This lane is for the swim school, thanks!")],
    entree: [bi("!Qui fait la plus grosse bombe ?", "!Who does the biggest cannonball?"), bi("On marche au bord, on ne court pas !", "Walk on the deck, no running!"), bi("!Et plouf ! Au suivant !", "!And splash! Next!")],
    nage: [
      bi("!On bat des pieds, comme un petit moteur !", "!Kick your feet, like a little motor!"),
      bi("!On fait mousser l'eau !", "!Make the water foam!"),
      bi("!Les bras bien tendus sur la planche !", "!Arms nice and straight on the board!"),
      bi("Super, tu vas jusqu'au bout !", "Great, all the way to the end!"),
      bi("!On souffle dans l'eau, ça fait des bulles !", "!Blow in the water, make bubbles!"),
      bi("Et on ne mange pas la planche…", "And we don't eat the kickboard…"),
    ],
    repos: [bi("On met la tête sous l'eau. Trois, deux, un…", "Heads under water. Three, two, one…")],
    appel: bi("!On crie comme un requin !", "!Roar like a shark!"),
    cri: bi("GRRRAOU !", "GRRROAR!"),
    fin: [bi("Bravo les petits requins ! Au goûter !", "Well done, little sharks! Snack time!"), bi("Vous avez tous été champions. Tous !", "You were all champions. All of you!")],
  },
  aquagym: {
    libere: [bi("Le cours d'aquagym va commencer !", "Aqua fitness is about to start!"), bi("!Poussez-vous un peu, on va danser !", "!Make some room, we're going to dance!")],
    entree: [bi("!Allez, on se jette à l'eau !", "!Come on, jump right in!"), bi("Elle est bonne, promis !", "The water's lovely, promise!"), bi("On se place, face à moi !", "Find your spot, facing me!")],
    nage: [bi("Encore huit ! J'ai dit huit ? Seize !", "Eight more! Did I say eight? Sixteen!"), bi("!Je veux voir des sourires !", "!I want to see smiles!"), bi("On respire, on respire !", "Breathe, breathe!"), bi("!Magnifique, les bonnets à fleurs !", "!Gorgeous, those flowery caps!")],
    repos: [bi("On relâche les épaules.", "Relax those shoulders.")],
    appel: bi("!Et on s'applaudit !", "!Give yourselves a hand!"),
    cri: bi("BRAVO !", "BRAVO!"),
    fin: [bi("Bravo tout le monde ! À la semaine prochaine !", "Well done everyone! See you next week!"), bi("Demain, vous sentirez des muscles inconnus.", "Tomorrow, you'll feel muscles you never met.")],
  },
  canards: {
    libere: [bi("Ligne réservée aux Canards, merci !", "This lane is for the Ducks, thanks!")],
    entree: [bi("!Tout le monde à la mare !", "!Everybody in the pond!")],
    nage: [bi("!On cancane moins, on nage plus !", "!Less quacking, more swimming!"), bi("!En file, comme derrière maman !", "!In a row, like behind Mom!"), bi("Ça glisse tout seul, sur ces plumes.", "Like water off a duck's back."), bi("!On garde l'écart !", "!Keep the gap!")],
    repos: [bi("On se secoue les plumes.", "Shake those feathers.")],
    appel: bi("!Et les Canards font…", "!And the Ducks go…"),
    cri: bi("COIN COIN !", "QUACK QUACK!"),
    fin: [bi("Merci de l'accueil, ESWIM !", "Thanks for having us, ESWIM!")],
  },
  flamants: {
    libere: [bi("Ligne réservée aux Flamants, merci !", "This lane is for the Flamingos, thanks!")],
    entree: [bi("!On y va, avec élégance !", "!Off we go, with elegance!")],
    nage: [bi("!Les deux jambes, on n'est pas à l'arrêt !", "!Both legs, we're not standing still!"), bi("!Le cou long, le dos plat !", "!Long neck, flat back!"), bi("Quelle allure. Quelle couleur.", "Such style. Such color."), bi("!On garde l'écart !", "!Keep the gap!")],
    repos: [bi("On se repose. Sur deux pattes, cette fois.", "Rest. On two legs, this time.")],
    appel: bi("!Qui a la classe ?", "!Who's got style?"),
    cri: bi("LES FLAMANTS !", "FLAMINGOS!"),
    fin: [bi("Merci de l'accueil, ESWIM !", "Thanks for having us, ESWIM!")],
  },
  manchots: {
    libere: [bi("Ligne réservée aux Manchots, merci !", "This lane is for the Penguins, thanks!")],
    entree: [bi("!Allez, on quitte la banquise !", "!Come on, off the ice!")],
    nage: [bi("Un peu chaude, cette eau, non ?", "Bit warm, this water, no?"), bi("!Serrez-vous, comme à la maison !", "!Huddle up, like at home!"), bi("!On glisse, on glisse !", "!Glide, glide!"), bi("!On garde l'écart !", "!Keep the gap!")],
    repos: [bi("On se réchauffe. Enfin, on se refroidit.", "Warm up. Well, cool down.")],
    appel: bi("!Il fait froid ?", "!Are we cold?"),
    cri: bi("MÊME PAS !", "NO WAY!"),
    fin: [bi("Merci de l'accueil, ESWIM !", "Thanks for having us, ESWIM!")],
  },
  grenouilles: {
    libere: [bi("Ligne réservée aux Grenouilles, merci !", "This lane is for the Frogs, thanks!")],
    entree: [bi("!Tout le monde saute du nénuphar !", "!Everybody off the lily pad!")],
    nage: [bi("!Poussez avec les cuisses !", "!Push with your thighs!"), bi("!Plus loin à chaque coup de jambes !", "!Further with every kick!"), bi("La brasse, c'est de famille.", "Breaststroke runs in the family."), bi("!On garde l'écart !", "!Keep the gap!")],
    repos: [bi("On coasse à voix basse, on est invités.", "Croak quietly, we're guests here.")],
    appel: bi("!Et les Grenouilles font…", "!And the Frogs go…"),
    cri: bi("CÔA CÔA !", "RIBBIT RIBBIT!"),
    fin: [bi("Merci de l'accueil, ESWIM !", "Thanks for having us, ESWIM!")],
  },
};

/** Le relais entre ESWIM et un club invité. */
export const RELAIS = {
  avant: [bi("Quatre fois 50. Et on s'encourage !", "Four times 50. And cheer each other on!"), bi("Relais ! On ne vole pas le départ !", "Relay! No false starts!")],
  marques: bi("À vos marques…", "Take your marks…"),
  pendant: [bi("!Allez ESWIM ! Allez !", "!Go ESWIM! Go!"), bi("!Il revient, il revient !", "!They're catching up, they're catching up!"), bi("!Fort jusqu'au mur !", "!Strong to the wall!"), bi("!Prépare-toi, le suivant !", "!Next one, get ready!"), bi("!On ne lâche rien !", "!Don't let up!")],
  gagne: [bi("!Victoire ! Quel relais !", "!Victory! What a relay!"), bi("!On a gagné ! Tous au chocolat chaud !", "!We won! Hot chocolate for everyone!")],
  perdu: [bi("Bien joué à eux. La revanche jeudi !", "Well played. Rematch on Thursday!"), bi("D'accord. Bravo. Mais on veut la revanche.", "Fine. Well done. But we want a rematch.")],
};
