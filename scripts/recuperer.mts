/**
 * Une version courte doit garder la récupération de sa séance d'origine. En raccourcissant, on garde les séries dures et on
 * retire facilement le « 100 relâché » qui les séparait : le nageur enchaîne alors 4 × 50, 4 × 25 et 200 à l'allure de course.
 *
 * Ici, on retrouve ces endroits : deux séries dures qui se suivent dans la version, alors que l'originale mettait au moins
 * 50 m tranquilles entre les deux.
 */
import { calculerBloc, lireDansBloc, repetitionsBloc } from "../src/calcul.ts";
import type { Bloc } from "../src/types.ts";

const DUR =
  /allure (?:de )?(?:course|50|100|200|du (?:50|100|200))\b|sprint|à fond|\bmax\b|maximal|maximum|rapides?\b|\bvite\b|\bfort\b|explosi|lactique|anaérobie|survitesse|intens(?:e|ité (?:élevée|max))|meilleur temps|chronométr|zone rouge|moins de \(temps|négatif|negative|vitesse [345]|vo2/iu;
/** Le plus dur du dur : même avec « par 25 » ou « dernier », la ligne entière compte. */
const COURSE = /allure course|sprint|à fond/iu;
const DOUX = /souple|relâch|récup(?![ée]r| active)|récupérer|\blents?\b|lentement|facile|calme|tranquille|léger|légère|\bcool\b|décélér|pour récup/iu;
/** Des mots de vitesse qui ne disent pas l'effort : « coulée max », « amplitude maximale », « virages rapides », « modéré, chronométré ». */
const GESTE =
  /modérée?, chronométrée?|amplitude max(?:imale?|imum)?|coul[ée]es?(?: ondulées?)? (?:la plus longue|max(?:imales?)?)|le moins|pas rapide|moins (?:vite|rapide)|sans aller vite|un peu plus vite|jambes rapides|pieds rapides|virages? rapide|(?:sortie de coulée|coulée|arrivée|virage)s? (?:rapide|explosi)/giu;
/** « 20 s de repos », « 1'00 de récup » : le mot « récup » d'un temps d'arrêt ne rend pas la nage souple. */
const ARRETS = [/\(?(?:\d+ (?:à \d+ )?(?:s|min)|\d+['’]\d\d)[^,;:()]*(?:récup|repos)[^,;:()]*\)?/giu, /récup(?:ération)? (?:active )?(?:entre|après)[^,;:]*/giu];

/** 2 : dur ; 1 : dur en partie, ou soutenu ; 0 : ni l'un ni l'autre ; -1 : souple. Sans indication, l'effort est celui de la ligne du dessus. */
export function effort(texte: string, dessus = ""): number {
  const t = [...ARRETS, GESTE].reduce((x, r) => x.replace(r, " "), texte);
  const dur = DUR.test(t);
  const doux = DOUX.test(t);
  if (dur && doux) return 1;
  if (dur) {
    if (COURSE.test(t)) return 2;
    return /(?:finir|finis?|plus|passée?|dernier|un peu) (?:\d+ )?(?:rapide|vite|fort)|impairs?|pairs?|en accélérant jusqu|progressi|dernier|\bpar 25\b|\/ /iu.test(t) ? 1 : 2;
  }
  if (doux) return -1;
  if (/seuil|soutenu|lactate/iu.test(t)) return 1;
  return dessus ? effort(dessus) : 0;
}

interface Nagee {
  texte: string;
  m: number;
  effort: number;
  bloc: number;
  ligne: number;
  /** « 1'00 de récup » sur sa ligne : on s'arrête, rien ne s'enchaîne */
  pause: boolean;
}

/** Les lignes dans l'ordre où on les nage, tours compris. */
export function dansLOrdre(blocs: Bloc[]): Nagee[] {
  const res: Nagee[] = [];
  blocs.forEach((b, bloc) => {
    const calcul = calculerBloc({ ...b, repetitions: 1 });
    const debut = res.length;
    const aller = (ids: number[], dessus: string) => {
      const niveau = Math.min(...ids.map((i) => b.lignes[i].niveau));
      for (const i of ids) {
        const l = b.lignes[i];
        if (l.niveau !== niveau) continue;
        const sous: number[] = [];
        for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > l.niveau; j++) sous.push(j);
        const lu = lireDansBloc(b, i);
        if (lu.type === "groupe" && sous.length) {
          for (let k = 0; k < Math.min(lu.fois, 12); k++) aller(sous, l.texte.replace(/^[^:(]*/u, "").replace(/\btours? \d.*$/u, ""));
          continue;
        }
        const m = calcul.lignes[i].m ?? 0;
        if (!m && sous.length && !calcul.lignes[sous[0]].incluse) aller(sous, "");
        else if (m) res.push({ texte: l.texte, m, effort: effort([l.texte, ...sous.map((j) => b.lignes[j].texte)].join(" ; "), dessus), bloc, ligne: i, pause: false });
        else if (/\d+ (?:min|s)\b|\d['’]\d\d/u.test(l.texte)) res.push({ texte: l.texte, m: 0, effort: 0, bloc, ligne: i, pause: true });
      }
    };
    for (let k = 0; k < Math.min(repetitionsBloc(b), 12) && b.lignes.length; k++) aller([...b.lignes.keys()], "");
    // « Vitesse », « Sprint » : ce que le bloc ne précise pas y est au moins soutenu
    if (/sprint|vitesse|allure course|à fond/iu.test(b.titre)) for (const x of res.slice(debut)) if (!x.pause && x.effort === 0) x.effort = 1;
  });
  return res;
}

const VIDES = new Set("de du la le les en au par et ou une un dans ta er avec puis à repos récup".split(" "));
const mots = (t: string) => {
  const nets = t.toLowerCase().replace(/\d+ (?:s|min)\b.*?(?:repos|récup)|départ.*$|\d+['’]\d*/gu, " ");
  return new Set((nets.match(/\p{L}{2,}|\d{2,}/gu) ?? []).filter((x) => !VIDES.has(x)));
};
/** 0 : rien en commun ; 1 : les mêmes mots. */
const ressemblance = (a: string, b: string) => {
  const [x, y] = [mots(a), mots(b)];
  const communs = [...x].filter((q) => y.has(q)).length;
  return communs / Math.max(1, x.size + y.size - communs);
};

/** Les endroits où la version enchaîne deux séries dures que l'originale séparait : « 4 × 50 allure course → 200 allure course ». */
export function recuperationsPerdues(version: Bloc[], originale: Bloc[]): { bloc: string; texte: string }[] {
  const v = dansLOrdre(version);
  const o = dansLOrdre(originale);
  // chaque ligne de la version retrouve la sienne dans l'originale, plutôt après la précédente et dans le même bloc
  let avant = 0;
  const place = v.map((x, i) => {
    let ou = -1;
    let mieux = 0.24;
    o.forEach((y, j) => {
      const memeBloc = originale[y.bloc].titre.slice(0, 5) === version[x.bloc].titre.slice(0, 5);
      const note = ressemblance(x.texte, y.texte) + (j >= avant ? 0.12 : -0.15) + (memeBloc ? 0.12 : 0) - Math.abs(j / o.length - i / v.length) * 0.15;
      if (note > mieux) [ou, mieux] = [j, note];
    });
    if (ou >= 0) avant = ou;
    return ou;
  });
  const res: { bloc: string; texte: string }[] = [];
  const vus = new Set<string>();
  v.forEach((a, i) => {
    if (a.effort < 1) return;
    let j = i + 1;
    let calme = 0;
    while (j < v.length && v[j].effort < 1 && !v[j].pause) calme += v[j++].m;
    const b = v[j];
    if (!b || b.pause || calme >= 50 || (a.bloc === b.bloc && a.ligne === b.ligne)) return;
    const cle = `${a.bloc}:${a.ligne}>${b.bloc}:${b.ligne}`;
    // moins de 100 m durs en tout : pas la peine de couper
    if (vus.has(cle) || (a.effort * a.m + b.effort * b.m) / 2 < 100) return;
    vus.add(cle);
    const entre = place[i] >= 0 && place[j] > place[i] ? o.slice(place[i] + 1, place[j]) : [];
    const calmeAvant = entre.filter((x) => x.effort < 1).reduce((t, x) => t + x.m, 0);
    if (calmeAvant < 50 || calmeAvant <= calme) return;
    // l'originale les enchaîne aussi à un autre endroit : la version lui est fidèle
    const [ra, rb] = [a, b].map((x) => Math.max(...o.map((y) => ressemblance(x.texte, y.texte))));
    const fidele = ra > 0.3 && rb > 0.3 && o.some((y, k) => {
      if (ressemblance(a.texte, y.texte) < ra - 0.05) return false;
      for (let h = k + 1, m = 0; h < o.length && !o[h].pause && m < 50; m += o[h++].m) if (o[h].effort >= 1) return ressemblance(b.texte, o[h].texte) >= rb - 0.05;
      return false;
    });
    if (!fidele) res.push({ bloc: version[a.bloc].titre, texte: `${a.texte} → ${b.texte}` });
  });
  return res;
}
