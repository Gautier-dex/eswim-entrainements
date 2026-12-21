import type { Seance } from "./types";

/**
 * L'ordre « Recommandées », celui du catalogue à l'ouverture.
 *
 * Comme le « meilleur choix » des sites marchands : pas un classement par distance, qui ne montrerait d'abord
 * que des séances de 1 000 m, ni par popularité seule, qui ne montrerait qu'un genre de séance, mais une
 * sélection variée et bien choisie, qui donne tout de suite une idée de l'éventail du catalogue.
 *
 *   1. Chaque séance a une note. Le tirage du jour en fait la plus grande part : la sélection change chaque
 *      jour, et reste la même toute la journée (d'une page à l'autre, et pour tout le monde). S'y ajoutent :
 *      une séance complète (échauffement, corps, retour au calme) passe un peu devant, une « version courte »
 *      d'une autre séance et les distances extrêmes passent derrière, une séance qu'un entraîneur du club vient
 *      d'ajouter passe devant, et les plus vues de tout le monde (le compteur anonyme, functions/_lib/vues.ts)
 *      passent un peu devant : un ingrédient, pas le classement, pour ne pas montrer toujours les mêmes.
 *   2. Sur cet appareil seulement (rien n'est envoyé) : les séances déjà ouvertes passent derrière, pour en
 *      découvrir d'autres ; après quelques séances ouvertes, celles du niveau et de la distance habituels
 *      passent un peu devant.
 *   3. On tire ensuite les séances une à une, parmi les mieux notées, en évitant de répéter ce que montrent
 *      les dernières cartes : mêmes objectifs, même niveau, même tranche de distance, même nage, même origine.
 */
export interface Contexte {
  /** « 2026-12-21 » : la graine du tirage du jour. */
  jour: string;
  /** Les séances ouvertes sur cet appareil, de la plus récente à la plus ancienne. */
  vues: string[];
  /** Les séances ajoutées récemment par un entraîneur. */
  nouveautes: Set<string>;
  /** À peu près le nombre de vues de chaque séance ces dernières semaines, tous appareils confondus (vide sans réseau). */
  popularite: Record<string, number>;
  /** Le niveau de la séance : 0 débutant, 1 intermédiaire, 2 confirmé. */
  difficulte: (s: Seance) => number;
}

/** Parmi combien de séances, les mieux notées qui restent, on choisit la suivante. */
const CHOIX = 40;
/** Combien de cartes précédentes on évite de répéter. */
const MEMOIRE = 4;

/** Un nombre entre 0 et 1, toujours le même pour un même texte (hachage cyrb53). */
function hasard(texte: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0) * 2 ** 21 + (h1 >>> 11)) / 2 ** 53;
}

const ORIGINES = new Set(["Instagram", "Internet"]);
const origine = (s: Seance) => (s.source ? (s.source.site ? "web" : "instagram") : "club");
const tranche = (s: Seance) => Math.max(1, Math.min(5, Math.floor(s.distance / 1000)));

function ressemblance(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  let communs = 0;
  for (const x of a) if (b.has(x)) communs++;
  return communs / (a.size + b.size - communs);
}

/** Le rang de chaque séance (0 : la première) dans l'ordre « Recommandées ». */
export function ordreRecommande(seances: Seance[], c: Contexte): Map<string, number> {
  const parId = new Map(seances.map((s) => [s.id, s]));
  const vues = new Set(c.vues.filter((id) => parId.has(id)));

  // le profil, d'après les dix dernières séances ouvertes (à partir de trois)
  const recentes = c.vues.filter((id) => parId.has(id)).slice(0, 10).map((id) => parId.get(id)!);
  let profil: { difficulte: number; distance: number } | null = null;
  if (recentes.length >= 3) {
    const n = [0, 0, 0];
    for (const s of recentes) n[c.difficulte(s)]++;
    const distances = recentes.map((s) => s.distance).sort((a, b) => a - b);
    profil = { difficulte: n.indexOf(Math.max(...n)), distance: distances[distances.length >> 1] };
  }

  // La popularité compte en logarithme (100 vues ne pèsent pas dix fois plus que 10), et comme s'il y avait au moins
  // 20 vues sur la plus vue : tant que le site a peu de visites, quelques vues ne suffisent pas à faire monter une séance.
  const echelle = Math.log1p(Math.max(20, ...Object.values(c.popularite)));
  const note = (s: Seance) => {
    let n = 0.8 * hasard(`${c.jour}:${s.id}`);
    n += (0.2 * Math.log1p(c.popularite[s.id] ?? 0)) / echelle;
    if (/version courte/i.test(s.titre)) n -= 0.6;
    if (s.blocs.length >= 3) n += 0.15;
    if (s.distance < 1500) n -= 0.1;
    else if (s.distance > 5000) n -= 0.2;
    if (c.nouveautes.has(s.id)) n += 0.6;
    if (vues.has(s.id)) n -= 0.5;
    if (profil) {
      // un coup de pouce, pas un filtre : la page reste variée
      if (c.difficulte(s) === profil.difficulte) n += 0.1;
      if (Math.abs(s.distance - profil.distance) <= profil.distance * 0.25) n += 0.06;
    }
    return n;
  };

  const restantes = seances
    .map((s) => ({
      id: s.id,
      note: note(s),
      objectifs: new Set(s.objectifs.filter((o) => !ORIGINES.has(o))),
      difficulte: c.difficulte(s),
      tranche: tranche(s),
      nage: s.nagePrincipale,
      origine: origine(s),
    }))
    .sort((a, b) => b.note - a.note || (a.id < b.id ? -1 : 1));

  const ordre: typeof restantes = [];
  while (restantes.length) {
    let choisie = 0;
    let meilleure = -Infinity;
    for (let i = 0; i < Math.min(CHOIX, restantes.length); i++) {
      const x = restantes[i];
      let redite = 0;
      for (let k = 1; k <= MEMOIRE && k <= ordre.length; k++) {
        const y = ordre[ordre.length - k];
        redite +=
          (0.45 * ressemblance(x.objectifs, y.objectifs) +
            0.2 * Number(x.difficulte === y.difficulte) +
            0.25 * Number(x.tranche === y.tranche) +
            0.15 * Number(x.nage === y.nage) +
            0.1 * Number(x.origine === y.origine)) /
          k; // la carte juste avant compte le plus
      }
      if (x.note - redite > meilleure) {
        meilleure = x.note - redite;
        choisie = i;
      }
    }
    ordre.push(restantes.splice(choisie, 1)[0]);
  }
  return new Map(ordre.map((x, i) => [x.id, i]));
}
