/**
 * L'anglais des séances. Chargé seulement par la page /en/.
 *
 * Le dictionnaire (public/data/en.json, et en-versions.json pour les versions courtes) va du français à l'anglais, phrase
 * par phrase, sans les nombres : « {a} × {b} dos souple, {c} s de récup » sert pour tous les « 4 × 50 dos souple, 15 s de
 * récup ». Une phrase qu'il ne connaît pas (écrite par un entraîneur) se traduit morceau par morceau ; s'il reste un mot
 * inconnu, elle s'affiche en français, en entier, plutôt qu'à moitié traduite. `npm run anglais` dit lesquelles.
 *
 * Aussi importé par scripts/anglais.mts, dans node.
 */

const LETTRES = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
/**
 * Un nombre à mettre de côté. Pas ceux qui font partie d'un mot (« 4n », « 2e », « S1 »), ni « 4 nages », ni « 1 » devant un
 * mot : en anglais, « 1 bras » et « 2 bras » ne s'écrivent pas pareil.
 */
const NOMBRE = /(?<![\p{L}\d])(?!4 nages)(?!1 \p{L})\d+(?:,\d+)?(?![\p{L}\d])/gu;

/** Espaces ordinaires, et une seule façon d'écrire la même chose. */
export const propre = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/’/g, "'").replace(/ {2,}/g, " ").trim();

/** « 4 × 50 dos, 15 s de récup » → « {a} × {b} dos, {c} s de récup » et ses nombres. */
export function modele(texte: string): { cle: string; nombres: string[] } {
  const nombres: string[] = [];
  const cle = propre(texte).replace(NOMBRE, (n) => (nombres.length < LETTRES.length ? `{${LETTRES[nombres.push(n) - 1]}}` : n));
  return { cle, nombres };
}

/** Les nombres à l'anglaise : « 1 400 m » → « 1,400 m », « 2,5 » → « 2.5 ». */
const milliers = (s: string) => s.replace(/(?<![\d:.,])(\d{1,2}) (\d{3})(?= m\b)/g, "$1,$2");

/** Remet les nombres, avec le point décimal anglais. */
const remplir = (anglais: string, nombres: string[]) =>
  milliers(anglais.replace(/\{([a-zA-Z])\}/g, (tout, l: string) => nombres[LETTRES.indexOf(l)]?.replace(",", ".") ?? tout));

export type Dictionnaire = Record<string, string>;

const dictionnaire = new Map<string, string>();
const dejaVues = new Map<string, string>();

export function apprendre(d: Dictionnaire) {
  for (const [fr, en] of Object.entries(d)) dictionnaire.set(fr, en);
  dejaVues.clear();
}

/** Une phrase de séance en anglais ; telle quelle si on ne sait pas la dire. */
export function traduire(texte: string): string {
  let r = dejaVues.get(texte);
  if (r === undefined) dejaVues.set(texte, (r = chercher(texte) ?? parMorceaux(texte) ?? texte));
  return r;
}

function chercher(texte: string): string | null {
  const { cle, nombres } = modele(texte);
  const en = dictionnaire.get(cle);
  return en === undefined ? null : remplir(en, nombres);
}

// ---------- Les phrases inconnues, morceau par morceau ----------

/** Les tournures à nombres. Le résultat est mis de côté : le glossaire n'y touche plus. */
const TOURNURES: [RegExp, string][] = [
  [/(?:en accélérant|descendants?|progressifs?) (?:du |de )?(\d+) (?:au|à) (\d+)/gi, "descend $1–$2"],
  [/départ(?: toutes les)? (\d+)'(\d\d)(?!\d)/gi, "on $1:$2"],
  [/départ(?: toutes les)? (\d+)'(?!\d)/gi, "on $1:00"],
  [/départ(?: toutes les)? (\d+) ?(?:s|"|'')(?!\p{L})/giu, "on $1 s"],
  [/(\d+)'(\d\d) (?:de )?(?:récup(?:ération)?|repos|pause)(?!\p{L})/giu, "$1:$2 rest"],
  [/(\d+) ?(?:'|min) (?:de )?(?:récup(?:ération)?|repos|pause)(?!\p{L})/giu, "$1 min rest"],
  [/(\d+) ?(?:s|"|'') (?:de |d')?(?:récup(?:ération)?|repos|pause|arrêt)(?!\p{L})/giu, "$1 s rest"],
  [/(?:respiration|respirer|resp\.?) (?:en |tous les |toutes les )?(\d+)(?: temps| mouvements)?(?!\d)/gi, "breathing every $1"],
  [/n° ?(\d+) à (\d+)/gi, "#$1–$2"],
  [/n° ?(\d+)/gi, "#$1"],
  [/du (\d+) au (\d+)/gi, "$1–$2"],
  [/tous les (\d+)/gi, "every $1"],
  [/par (\d+)/gi, "by $1"],
  [/allure (\d+)/gi, "$1 pace"],
  [/(\d+)'(\d\d)(?!\d)/g, "$1:$2"],
  [/(\d+)'(?!\d)/g, "$1 min"],
  [/(\d+) ?(?:"|'')/g, "$1 s"],
  [/(\d+) ?%/g, "$1%"],
  [/(?<!\d)1(?:er|re|ère)(?!\p{L})/gu, "1st"],
  [/(?<!\d)2(?:e|ème|nd|nde)(?!\p{L})/gu, "2nd"],
  [/(?<!\d)3(?:e|ème)(?!\p{L})/gu, "3rd"],
  [/(?<!\d)(\d+)(?:e|ème)(?!\p{L})/gu, "$1th"],
];

/**
 * Le glossaire, des expressions aux mots seuls : la plus longue gagne. Un seul sens par entrée, celui des séances ; un mot
 * qui en a deux (« retour », « tenir »…) n'y est pas, pour ne rien traduire de travers.
 */
const GLOSSAIRE = new Map(
  `crawl=free|cr=free|nl=free|nage libre=free|dos=back|brasse=breast|br=breast|papillon=fly|pap=fly|4 nages=IM|4n=IM|spécialité=best stroke|spé=best stroke
2e spé=2nd best stroke|au choix=choice|nage au choix=choice|nages au choix=choice|choix=choice|les 4 nages=all four strokes|ordre 4 nages=IM order
dans l'ordre=in IM order|dans l'ordre 4 nages=in IM order|ordre inverse=reverse IM order|ordre inversé=reverse IM order|nage complète=full stroke|nagé complet=full stroke|nage=swim|nages=strokes
jambes=kick|jb=kick|jambes crawl=free kick|jb crawl=free kick|jb cr=free kick|jambes dos=back kick|jb dos=back kick|jambes brasse=breast kick|jb brasse=breast kick|jb br=breast kick
jambes papillon=fly kick|jambes pap=fly kick|jb pap=fly kick|jambes 4 nages=IM kick|jb 4n=IM kick|jambes au choix=choice kick|jambes spé=best stroke kick|bras seuls=pull|pull=pull
bras gauche=left arm|bras droit=right arm|un bras=one arm|1 bras=one arm|battements=flutter kick|ondulations=dolphin kicks|ondulation=dolphin kick
éducatif=drill|éducatifs=drills|educ=drill|éduc=drill|éducatif crawl=free drill|éducatifs crawl=free drills|educ crawl=free drill|éducatif dos=back drill|éducatifs dos=back drills|educ dos=back drill
éducatif brasse=breast drill|éducatifs brasse=breast drills|educ brasse=breast drill|éducatif papillon=fly drill|éducatifs papillon=fly drills|éducatif pap=fly drill|educ pap=fly drill
éducatif au choix=choice drill|éducatifs au choix=choice drills|éducatifs 4 nages=IM drills|éducatif 4 nages=IM drill|éducatif spé=best stroke drill|technique=technique
avec palmes=with fins|palmes=fins|avec plaquettes=with paddles|plaquettes=paddles|avec planche=with a kickboard|planche=kickboard|sans planche=without a kickboard|avec tuba=with snorkel|tuba=snorkel
pull-buoy=pull buoy|pull buoy=pull buoy|avec pull-buoy=with pull buoy|avec pull=with pull buoy|crawl pull-buoy=free with pull buoy|dos pull-buoy=back with pull buoy|brasse pull-buoy=breast with pull buoy|sans matériel=no gear|matériel au choix=choice of gear|avec matériel=with gear|sans palmes=without fins
de récup=rest|de repos=rest|récup=recovery|récupération=recovery|récup active=active recovery|récupération active=active recovery|sans arrêt=nonstop|en continu=nonstop|enchaîné=nonstop
départ croisière=on cruise interval|départ plongé=dive start|départs plongés=dive starts|départ dans l'eau=push start|départs dans l'eau=push starts|plot=block|du plot=from the block
à fond=all out|max=max|au max=all out|en sprint=sprint|sprint=sprint|sprints=sprints|lentement=slowly|tranquille=easy|en souplesse=easy|relâché=relaxed|en décontraction=relaxed
en progression=build|en accélérant=build|en accélération=build|accélération=build|accélérations=builds|descendant=descend|descendants=descend|en descendant=descend|en négatif=negative split|negative split=negative split
allure course=race pace|allure de course=race pace|allure de compétition=race pace|à allure course=at race pace|allure seuil=threshold pace|seuil=threshold|au seuil=at threshold|aérobie=aerobic|endurance=endurance
en endurance=aerobic|en amplitude=long strokes|amplitude=long strokes|fractionné=broken|fréquence=stroke rate|vitesse=speed|pyramide=pyramid|échelle=ladder|lactique=lactate|puissance=power|relâchement=relaxation
impairs=odds|pairs=evens|les impairs=odds|les pairs=evens|tours=rounds|tour=round|blocs=blocks|bloc=block|séries=sets|série=set|fois=times|longueur=length|longueurs=lengths|mètres=meters|m=m|s=s|min=min
coulée=underwater glide|coulées=underwater glides|coulée ondulée=underwater dolphin kick|coulées ondulées=underwater dolphin kick|sortie de coulée=breakout|en flèche=in streamline|virages=turns|virage=turn|culbute=flip turn|culbutes=flip turns
au mur=at the wall|arrivée=finish|arrivées=finishes|départs=starts|godille=sculling|en godille=sculling|rattrapé=catch-up|crawl rattrapé=catch-up free|poings fermés=fists|poings serrés=fists|fermeture éclair=zipper
petit chien=doggy paddle|sur le côté=on the side|sur le ventre=on the front|sur le dos=on the back|respiration bilatérale=bilateral breathing|respiration alternée=alternate breathing|respiration libre=free breathing
en hypoxie=hypoxic|hypoxie=hypoxic|sans respirer=no breath|en apnée=no breath|apnée=no breath|eau libre=open water|chronométré=timed|chrono=timed|meilleure moyenne=best average|meilleur temps=best time
temps=time|idem=same|en alternant=alternating|alterner=alternate|alterné=alternating|puis=then|et=and|ou=or|avec=with|sans=without|entre=between|dont=including|sur=on|chaque nage=each stroke|une nage par=one stroke per|une nage=one stroke
entre chaque=between each|entre les séries=between sets|entre les tours=between rounds|entre les blocs=between blocks|à chaque virage=at every turn|chacun=each|total=total|maximum=max|minimum=min
échauffement=warm-up|retour au calme=cool-down|corps de séance=main set|corps=main set|série principale=main set|pré-série=pre-set|fin de séance=end of workout|séance=workout|variante=option|option=option|relais=relay|relais 4 nages=medley relay
mixte=mixed|masters=Masters|débutants=beginners|débutant=beginner|intermédiaire=intermediate|confirmés=advanced|confirmé=advanced|longue distance=long distance|demi-fond=mid-distance
modérée=moderate|légère=light|gauche=left|droite=right|droit=right|premier=first|première=first|dernier=last|dernière=last|deux=two|trois=three|quatre=four|un=one|une=one|compter les coups de bras=count your strokes|compter ses coups de bras=count your strokes`
    .split(/[|\n]/)
    .map((x) => x.split("=") as [string, string]),
);
/** L'adjectif passe devant : « dos souple » → « easy back ». */
const ADJECTIFS: Record<string, string> = {
  souple: "easy", souples: "easy", facile: "easy", rapide: "fast", rapides: "fast", vite: "fast", soutenu: "strong", soutenus: "strong", appuyé: "strong", fort: "strong",
  modéré: "moderate", modérés: "moderate", lent: "slow", lents: "slow", progressif: "build", progressifs: "build", rythmé: "up-tempo",
};

/** Les séparateurs qu'on garde entre deux morceaux, sans l'espace que le français met devant. */
const SEPARATEUR = /(\s*[,;:()+/=→“”«»!?.]\s*|\s+[-–×]\s+)/u;

/** « 200 crawl souple, 15 s de récup » dite avec les tournures et le glossaire ; rien si un mot manque. */
function parMorceaux(texte: string): string | null {
  const debut = propre(texte);
  if (!/\p{L}/u.test(debut.replace(/(?<=\d) m\b/g, ""))) return milliers(debut).replace(/ (?=[:;])/g, "");
  const gardes: string[] = [];
  let t = debut;
  for (const [re, en] of TOURNURES)
    t = t.replace(re, (...m) => `\ue000${String.fromCharCode(0xe100 + gardes.push(en.replace(/\$(\d)/g, (_, i) => m[+i])) - 1)}`);
  const morceaux: string[] = [];
  for (const [i, bout] of t.split(SEPARATEUR).entries()) {
    if (i % 2) morceaux.push(bout.replace(/«\s*/, "“").replace(/\s*»/, "”"));
    else if (bout.trim()) {
      const en = morceau(bout.trim());
      if (en === null) return null;
      morceaux.push(/^\p{Lu}/u.test(bout.trim()) ? en[0].toUpperCase() + en.slice(1) : en);
    }
  }
  const r = morceaux.join("").replace(/\ue000(.)/gu, (_, c: string) => gardes[c.charCodeAt(0) - 0xe100]).replace(/ +(?=[,;:)!?])/g, "").trim();
  return milliers(/^\p{Lu}/u.test(debut) ? r[0].toUpperCase() + r.slice(1) : r);
}

function morceau(fr: string): string | null {
  const mots = fr.split(" ");
  const res: string[] = [];
  let debutGroupe = 0; // là où se glisse l'adjectif : après le dernier nombre, « puis », « et »…
  for (let i = 0; i < mots.length; ) {
    let n = Math.min(5, mots.length - i), en: string | undefined;
    for (; n > 0 && en === undefined; n--) en = GLOSSAIRE.get(mots.slice(i, i + n).join(" ").toLowerCase());
    if (en !== undefined) {
      i += n + 1;
      res.push(en);
      if (/^(?:then|and|or|with|without|alternating)\b/.test(en)) debutGroupe = res.length;
      continue;
    }
    if (/^(?:[\d.,]+|\ue000.)$/u.test(mots[i])) {
      res.push(mots[i++].replace(/(?<=\d),(?=\d)/, "."));
      debutGroupe = res.length;
      continue;
    }
    const adjectif = ADJECTIFS[mots[i].toLowerCase()];
    if (!adjectif) return null;
    res.splice(debutGroupe, 0, adjectif);
    i++;
  }
  return res.join(" ");
}
