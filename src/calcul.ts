/**
 * Calcul automatique d'une séance à partir de son texte : mètres de chaque ligne, volume de chaque bloc,
 * distance totale, répartition des nages, nage principale et matériel.
 * Il lit toujours le texte français, même sur la page anglaise, où la traduction ne sert qu'à l'affichage (langue.ts).
 * Mêmes règles que scripts/import_docx.py, en un peu plus complet (« 3 × (50 + 25) », « 4 × : » suivi de sous-lignes…).
 */
import { ANGLAIS } from "./langue.ts";
import type { Bloc } from "./types";

/** Un mot entier, accents compris : `\b` ne connaît pas « é ». */
const mot = (s: string) => new RegExp(`(?<![\\p{L}\\d])(?:${s})(?![\\p{L}\\d])`, "iu");

export const NAGES_MOTS: Record<string, RegExp> = {
  crawl: mot("cr|crawl|nl"),
  dos: mot("dos"),
  brasse: mot("br|brasse"),
  papillon: mot("pap|papillon"),
  "4 nages": /(?<![\p{L}\d])4n(?![\p{L}\d])|4 nages|quatre nages/iu,
  "spécialité": mot("spé|spécialité|spe"),
};

const TITRE_NAGES: Record<string, RegExp> = {
  Crawl: mot("crawl|cr|nl"),
  Dos: mot("dos"),
  Brasse: mot("brasse"),
  Papillon: mot("pap|papillon"),
  "4 nages": /(?<![\p{L}\d])4n(?![\p{L}\d])|4 nages|quatre nages/iu,
};

export const MATERIEL_MOTS: Record<string, RegExp> = {
  Palmes: /palmes/i,
  Plaquettes: /plaquettes/i,
  "Pull-buoy": mot("pull"),
  Tuba: /tuba/i,
  // « 100 jb dos sans planche » : pas de planche
  Planche: /(?<!sans )planche/i,
  Balle: mot("balle"),
};

const trouver = (motifs: Record<string, RegExp>, texte: string) =>
  Object.keys(motifs).filter((k) => motifs[k].test(texte));

const propre = (t: string) => t.replace(/[\u00a0\u202f]/g, " ").trim();

/**
 * Un nombre qui est une distance : pas « 30 s », « 1 min », « 5 sorties », « 10 sauts »,
 * ni « 10 à 20 s », « 10-15 s », « 85-95 % » ; mais « 50 à 95 % » et « 8 × 50 mini 4 nages », oui.
 */
const DISTANCE =
  /^(\d+(?:,\d+)?)(?![\d,])(?!\s*(?:min(?:utes?)?(?![a-zà-ÿ])|s\b|sec|'|’|tours?\b|blocs?\b|fois\b|séries?\b|rebonds?\b|sauts?\b|sur\s+\d|h\b|%|e\b|er\b|squats?\b|pompes?\b))(?!\s*-\s*\d+(?:,\d+)?\s*(?:min|s\b|sec|secondes?\b|'|’|%))(?!\s*à\s*\d+(?:,\d+)?\s*(?:min|s\b|sec|secondes?\b|'|’))/iu;
const FOIS = /^(\d+)\s*(?:[×x*]|blocs?\s+de|séries?\s+de|fois)\s*/iu;

/** Mètres d'une expression qui commence par une quantité : « 4 × 50 », « 2 × (75 nl + 50 dos) », « 37,5 ». */
function quantite(s: string): number | null {
  s = s.trim();
  const f = s.match(FOIS);
  if (f) {
    const q = quantite(s.slice(f[0].length));
    return q === null ? null : Number(f[1]) * q;
  }
  if (s.startsWith("(")) {
    let prof = 0;
    let fin = -1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "(") prof++;
      else if (s[i] === ")" && --prof === 0) {
        fin = i;
        break;
      }
    }
    const dedans = s.slice(1, fin < 0 ? undefined : fin);
    // « (6 × 25 crawl, 12,5 m à fond…) » : après le premier morceau, « 12,5 » ou « 12 m » précisent, ils ne s'ajoutent pas
    const total = morceaux(dedans).reduce((t, m, k) => t + (k > 0 && /^\s*\d+(?:,\d|\s*m\b)/u.test(m) ? 0 : (quantite(m) ?? 0)), 0);
    return total > 0 ? total : null;
  }
  const d = s.match(DISTANCE);
  if (!d) return null;
  const n = Number(d[1].replace(",", "."));
  return n >= 10 && n <= 5000 ? n : null;
}

/** Découpe aux virgules, « + », « ; » (et « / » si `barre`) qui ne sont pas dans des parenthèses (ni la virgule de « 37,5 »). */
function morceaux(s: string, barre = true): string[] {
  const res: string[] = [];
  let prof = 0;
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") prof++;
    if (c === ")") prof--;
    const decimale = c === "," && /\d/.test(s[i - 1] ?? "") && /\d/.test(s[i + 1] ?? "");
    if (prof === 0 && !decimale && (c === "," || c === "+" || c === ";" || (barre && c === "/"))) {
      res.push(cur);
      cur = "";
    } else cur += c;
  }
  res.push(cur);
  return res;
}

export type Lecture =
  /** la ligne compte ces mètres (une fois) */
  | { type: "distance"; m: number }
  /** « 5 × 350 : », « 3 × : », « 5 tours : » : les sous-lignes sont répétées */
  | { type: "groupe"; fois: number }
  /** pas de distance trouvée */
  | { type: "aucune" };

/**
 * « 400 en 100 crawl, 100 dos… », « 600 en répétant 50… », « 2 × 500 en échelle 25, 50… », « 800 en 2 tours de 100… » :
 * la suite découpe, elle ne s'ajoute pas.
 */
const DECOUPE = /\ben\s+(?:échelle\s+|pyramide\s+|alternant\s+|répétant\s+|\d\s+(?:fois|tours?)\s+(?:de\s+)?)?\d{2,}/iu;
/** « 5 s de récup », « 10 puis 5 s », « 1'30 » : un temps. */
const TEMPS = /^\s*\d+(?:\s*(?:puis|et|à)\s*\d+)?\s*(?:s\b|sec|min|['’])/iu;

/** Lit une ligne seule. */
export function lireLigne(texte: string): Lecture {
  let t = propre(texte);
  // « départ croisière + 20 s puis +15, +10, +5 » : des secondes ajoutées au départ, pas des distances
  if (/croisi[èe]re/iu.test(t)) t = t.replace(/croisi[èe]re\s*\+\s*\d+/giu, "croisière").replace(/\+\d+/g, "");
  const g = t.match(/^(?:\D*?[\s,])?(\d+)\s*(?:[×x*]|tours?|fois|séries?|blocs?)(?![^:]*\d)[^:]*:\s*$/iu);
  if (g) return { type: "groupe", fois: Number(g[1]) };
  // « 5 × (tour 1 : cr, 2 : dos…) : », « 2 × (nage au choix, 10-15 s récup) : » : la parenthèse dit comment, pas combien
  const gp = t.match(/^(\d+)\s*[×x*]\s*(\([^()]*\))\s*:\s*$/u);
  if (gp && quantite(gp[2]) === null) return { type: "groupe", fois: Number(gp[1]) };
  // « (3 × 100 : vise les 3/5 de ton temps…) » : une ligne entre parenthèses est une remarque sur les autres
  if (/^\(.*\)$/u.test(t)) return { type: "aucune" };
  // « 75 : 50 cr, 25 br » : la quantité avant les deux-points suffit
  const avant = t.split(/\s:\s/)[0];
  // « alterner 25 souple / 25 rapide » : hors parenthèses, la barre ne sépare pas des distances à additionner
  const parts = morceaux(avant, false);
  const premier = quantite(parts[0]);
  if (premier === null) {
    // « 1 min de pause puis 100 pap sprint », « culbute au mur puis 25 pap » : la distance vient après « puis »
    // (seulement si rien avant « puis » ne ressemble à une distance : pas « 0, 50, 100 puis 200 selon le tour »)
    const suite = t.match(/^(.*?)\bpuis\s+(\d.*)$/iu);
    const avantPuis = suite?.[1].replace(/\d+(?:\s*(?:min|s\b|sec)|\s*['’]\s*\d*)/giu, "");
    return suite && !/\d/.test(avantPuis!) ? lireLigne(suite[2]) : { type: "aucune" };
  }
  // « 25, 50, 75 allure course, chacun suivi de la même distance souple » : chaque distance compte deux fois
  // (mais « 300 : 25, 50, 75…, chacun suivi… » : les 300 le comptent déjà)
  const double = /suivi[es]* de la même distance/iu.test(avant) ? 2 : 1;
  if (DECOUPE.test(parts[0])) return { type: "distance", m: premier * double };
  // « 100 nl, 4 × 25 sprint », « 50, 100, 150 crawl » : les morceaux suivants qui commencent par une distance s'ajoutent.
  // Mais pas : « 12 m de coulée », « 37,5 rapide » (une partie de longueur), « 100 fractionné » (la série redite),
  // « 15 ondulations » (des mouvements), « 25 derniers mètres », « 100 du milieu », « 75 de chaque » (une partie de la série),
  // « descendant à 60, 70, 80 puis 90 % » (des pourcentages), « 20, 15, 10 puis 5 s de récup » (des temps),
  // ni « 8 × 50, 25 vite et 25 souple » (le 50 découpé).
  let m = premier;
  let enListe = false;
  // la distance d'une répétition : les 50 de « 8 × 50 », ou les 150 de « 150 crawl pull-buoy »
  const unite = Number(parts[0].match(/^\s*\d+\s*[×x*]\s*(\d+)(?![\d,])/u)?.[1] ?? (/^\s*\d+(?![\d,])(?!\s*[×x*])/u.test(parts[0]) ? premier : 0));
  for (const [k, brut] of parts.entries()) {
    if (k === 0) continue;
    const p = brut.replace(/^\s*puis\s+(?=\d)/iu, "");
    const moities = p.match(/^\s*(\d+)\b[^,]*?\bet\s+(\d+)\b/u);
    const redecoupe =
      unite > 0 &&
      ((moities !== null && Number(moities[1]) + Number(moities[2]) === unite) ||
        // « 6 × 150, départ 3'00, 50 rapide tournant » : un morceau de chaque 150
        (/^\s*\d+\s+(?:rapide|vite|sprint|souple|fort|lent|à fond)\b/iu.test(p) && Number(p.match(/\d+/)![0]) < unite));
    const nombreSeul = /^\s*\d+\s*(?:(?:puis|et)\s+\d+\s*)?%?\s*(?:et plus)?\s*$/iu.test(p);
    enListe = nombreSeul && (enListe || /(?:^|\s)à\s+\d+\s*%?\s*$/iu.test(parts[k - 1]));
    let j = k;
    while (j < parts.length && /^\s*\d+\s*$/.test(parts[j])) j++;
    const listeDeTemps = /^\s*\d+\s*$/.test(p) && j < parts.length && TEMPS.test(parts[j]);
    const compte = p.match(/^\s*(\d+)\s*(?:ondulations?|coups?|battements?|respirations?|mouvements?|temps|culbutes?|cycles?)/iu);
    const partie = /^\s*\d+(?:,\d+)?\s*(?:m(?:ètres)?\s+)?(?:derni|premi|du milieu|de chaque|par nage)/iu.test(p);
    const ajout =
      /^\s*\d/.test(p) && !/^\s*\d+\s*m\b/.test(p) && !/^\s*\d+,\d/.test(p) && !/^\s*\d+\s+fractionn/iu.test(p) &&
      !(compte && Number(compte[1]) < 25) && !partie && !enListe && !listeDeTemps && !TEMPS.test(p) && !redecoupe;
    const q = ajout ? quantite(p) : null;
    if (q !== null) m += q;
    // « chaque 150 en 50 jambes, 50 sprint… » : ce qui suit découpe, ça ne s'ajoute plus
    if (DECOUPE.test(p)) break;
  }
  return { type: "distance", m: m * double };
}

/** Les sous-lignes d'une ligne, à tous les niveaux. */
function sousLignes(b: Bloc, i: number): number[] {
  const res: number[] = [];
  for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > b.lignes[i].niveau; j++) res.push(j);
  return res;
}

/** Mètres d'un tour : ce que font ensemble les lignes écrites sous la ligne i. */
export function metresTour(b: Bloc, i: number): number {
  const sous = sousLignes(b, i);
  const niveau = Math.min(...sous.map((j) => b.lignes[j].niveau));
  let total = 0;
  for (const j of sous) {
    const l = b.lignes[j];
    if (l.niveau !== niveau) continue;
    const lu = lireLigne(l.texte);
    if (l.metres !== undefined && l.metres !== null) total += l.metres;
    else if (lu.type === "distance") total += lu.m;
    else total += metresTour(b, j) * (lu.type === "groupe" ? lu.fois : 1);
  }
  return total;
}

/**
 * « 5 × 350 : », « 3 × 200 (15 s de récup) : » : des tours, avec les mètres d'un tour. Les deux-points de la fin annoncent les
 * lignes du tour, nagées l'une après l'autre. « 6 × 75 » sans deux-points, ou « 4 × 100 crawl : » : une seule nage, détaillée.
 */
function toursEcrits(texte: string): { fois: number; m: number; suite: string } | null {
  const q = propre(texte).match(/^(\d+)\s*[×x*]\s*(\d+(?:,\d+)?)(?!\d|,\d)(.*):$/u);
  if (!q || trouver(NAGES_MOTS, q[3].replace(/\(.*\)/u, "")).length) return null;
  return { fois: Number(q[1]), m: Number(q[2].replace(",", ".")), suite: q[3] };
}

/** Lit une ligne à sa place dans le bloc : « 5 × 350 : » est un groupe quand les lignes du dessous font bien 350. */
export function lireDansBloc(b: Bloc, i: number): Lecture {
  const t = toursEcrits(b.lignes[i].texte);
  if (t && Math.abs(metresTour(b, i) - t.m) < 0.5) return { type: "groupe", fois: t.fois };
  return lireLigne(b.lignes[i].texte);
}

/**
 * Le titre d'une série de tours avec les mètres d'un tour : « 5 × : » → « 5 × 350 : », « 5 tours : » → « 5 × 350 : »,
 * « Avec palmes, 2 × : » → « 2 × 150 avec palmes : ». Rend null si la ligne n'annonce pas des tours.
 */
export function titreTours(texte: string, m: number): string | null {
  if (m <= 0) return null;
  const t = propre(texte);
  const n = String(Math.round(m * 10) / 10).replace(".", ",");
  const deja = toursEcrits(t);
  if (deja) return `${deja.fois} × ${n}${deja.suite}:`;
  if (lireLigne(t).type !== "groupe") return null;
  const q = t.match(/^(\d+)\s*(?:[×x*]|tours?|fois|séries?|blocs?)\s*(.*)$/iu);
  if (q) return `${q[1]} × ${n}${q[2].startsWith(",") ? "" : " "}${q[2]}`;
  const avec = t.match(/^((?:avec|sans)\s[^,\d]*),\s*(\d+)\s*[×x*]\s*:$/iu);
  return avec ? `${avec[2]} × ${n} ${avec[1].toLowerCase()} :` : null;
}

/** « 6 × 75, départ 1'30 » : six fois 75. */
const REPETITIONS = /^(\d+)\s*[×x*]\s*(\d{2,4})(?!\d|,\d)/u;

/**
 * Le détail d'une ligne écrit dans ses sous-lignes : « 6 × 75 » puis « 25 jb crawl » et « 50 crawl ». Rend chaque
 * sous-ligne avec ses mètres, comptés sur toute la ligne (150 et 300), ou null si elles ne disent pas toute la distance
 * (« impairs vite, pairs souple », ou un seul morceau précisé).
 */
export function detailLigne(b: Bloc, i: number, m: number): { j: number; m: number }[] | null {
  const l = b.lignes[i];
  const q = l.texte.match(REPETITIONS);
  const unite = q ? Number(q[2]) : m;
  const res: { j: number; m: number }[] = [];
  let somme = 0;
  for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > l.niveau; j++) {
    if (b.lignes[j].niveau !== l.niveau + 1) continue;
    const lu = lireLigne(b.lignes[j].texte);
    if (lu.type !== "distance") continue;
    somme += lu.m;
    res.push({ j, m: lu.m });
  }
  if (somme <= 0 || (Math.round(somme) !== Math.round(unite) && Math.round(somme) !== Math.round(m))) return null;
  return res.map((x) => ({ j: x.j, m: (x.m * m) / somme }));
}

export interface LigneCalculee {
  /** ce que la ligne compte elle-même, ou null si elle est comptée par sa ligne parent */
  lecture: Lecture | null;
  /** mètres retenus pour une répétition du bloc (saisie à la main prioritaire) */
  m: number;
  /** combien de fois la ligne est nagée dans un tour du bloc (groupes « 3 × : ») */
  fois: number;
  /** comptée dans la ligne au-dessus */
  incluse: boolean;
}

export interface BlocCalcule {
  /** mètres d'une répétition */
  tour: number;
  /** mètres du bloc entier (× répétitions) */
  m: number;
  lignes: LigneCalculee[];
  nages: Record<string, number>;
}

/** Calcule un bloc : chaque ligne, ses sous-lignes, et les nages. */
export function calculerBloc(b: Bloc): BlocCalcule {
  const lignes: LigneCalculee[] = b.lignes.map(() => ({ lecture: null, m: 0, fois: 1, incluse: false }));
  const nages: Record<string, number> = {};
  const rep = Math.max(1, b.repetitions ?? 1);
  let tour = 0;

  const enfants = (i: number) => sousLignes(b, i);

  /** Parcourt les lignes [debut, fin) d'un même niveau, multipliées par `fois`. Renvoie les mètres. */
  const parcourir = (indices: number[], fois: number): number => {
    let total = 0;
    const premierNiveau = Math.min(...indices.map((i) => b.lignes[i].niveau));
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k];
      if (b.lignes[i].niveau !== premierNiveau) continue;
      const l = b.lignes[i];
      const sous = enfants(i);
      const lecture = lireDansBloc(b, i);
      const info = lignes[i];
      info.lecture = lecture;
      info.fois = fois;
      if (l.metres !== undefined && l.metres !== null) {
        // mètres saisis à la main : ils remplacent le calcul, sous-lignes comprises
        info.m = l.metres;
        sous.forEach((j) => (lignes[j].incluse = true));
        repartir(i, sous, l.metres * fois);
        total += l.metres;
      } else if (lecture.type === "distance") {
        info.m = lecture.m;
        sous.forEach((j) => (lignes[j].incluse = true));
        repartir(i, sous, lecture.m * fois);
        total += lecture.m;
      } else if (lecture.type === "groupe" && sous.length) {
        const m = parcourir(sous, fois * lecture.fois);
        info.m = m * lecture.fois;
        total += info.m;
      } else if (sous.length) {
        // « Avec plaquettes : » puis des sous-lignes : elles comptent normalement
        total += parcourir(sous, fois);
      }
    }
    return total;
  };

  /**
   * Répartit les mètres d'une ligne entre les nages : celles de chaque sous-ligne, au mètre près, quand elles détaillent
   * toute la distance ; sinon les nages que la ligne cite (ou, à défaut, que citent ses sous-lignes).
   */
  const repartir = (i: number, sous: number[], m: number) => {
    const ici = trouver(NAGES_MOTS, b.lignes[i].texte);
    const detail = sous.length ? detailLigne(b, i, m) : null;
    if (detail) {
      for (const d of detail) {
        const propres = trouver(NAGES_MOTS, [d.j, ...enfants(d.j)].map((j) => b.lignes[j].texte).join(" "));
        const n = propres.length ? propres : ici;
        for (const k of n) nages[k] = (nages[k] ?? 0) + (d.m * rep) / n.length;
      }
      return;
    }
    const n = ici.length ? ici : trouver(NAGES_MOTS, sous.map((j) => b.lignes[j].texte).join(" "));
    for (const k of n) nages[k] = (nages[k] ?? 0) + (m * rep) / n.length;
  };

  if (b.lignes.length) tour = parcourir(b.lignes.map((_, i) => i), 1);
  return { tour, m: tour * rep, lignes, nages };
}

/** Le volume écrit en haut d'un bloc, d'après ses lignes. */
export function texteVolume(tour: number, rep: number) {
  const n = (x: number) => (Math.round(x * 10) / 10).toLocaleString("fr-FR").replace(/\s/g, "\u202f");
  return rep > 1 ? `${rep} × ${n(tour)} m` : `${n(tour)} m`;
}

export interface SeanceCalculee {
  distance: number;
  blocs: BlocCalcule[];
  nages: Record<string, number>;
  nagePrincipale: string;
  materiel: string[];
}

export function calculerSeance(titre: string, blocs: Bloc[], notes: string[] = []): SeanceCalculee {
  const calc = blocs.map(calculerBloc);
  const metresNages: Record<string, number> = {};
  for (const c of calc) for (const [k, v] of Object.entries(c.nages)) metresNages[k] = (metresNages[k] ?? 0) + v;
  const totalNages = Object.values(metresNages).reduce((a, b) => a + b, 0);
  const nages: Record<string, number> = {};
  if (totalNages > 0) {
    // pourcentages arrondis qui font bien 100 au total (méthode du plus fort reste)
    const brut = Object.entries(metresNages).map(([k, v]) => ({ k, p: (100 * v) / totalNages }));
    const bas = brut.map((x) => ({ ...x, e: Math.floor(x.p) }));
    let reste = 100 - bas.reduce((a, x) => a + x.e, 0);
    [...bas].sort((a, b) => b.p - b.e - (a.p - a.e)).forEach((x) => {
      if (reste > 0) {
        x.e++;
        reste--;
      }
    });
    for (const x of bas) if (x.e > 0) nages[x.k] = x.e;
  }
  const corps = [titre, ...notes, ...blocs.map((b) => `${b.titre} ${b.volume} ${b.lignes.map((l) => l.texte).join(" ")}`)].join(" ");
  return {
    distance: Math.round(calc.reduce((t, c) => t + c.m, 0)),
    blocs: calc,
    nages,
    nagePrincipale: nagePrincipale(metresNages, titre),
    materiel: trouver(MATERIEL_MOTS, corps),
  };
}

function nagePrincipale(parts: Record<string, number>, titre: string): string {
  const dansTitre = trouver(TITRE_NAGES, titre);
  if (dansTitre.length === 1) return dansTitre[0];
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  if (total === 0) return "Mixte";
  const part = (k: string) => (parts[k] ?? 0) / total;
  if (["crawl", "dos", "brasse", "papillon"].every((n) => part(n) >= 0.12)) return "4 nages";
  const best = Object.keys(parts).reduce((a, b) => (parts[b] > parts[a] ? b : a));
  if (best === "4 nages" || part(best) < 0.45) return part("4 nages") >= 0.3 ? "4 nages" : "Mixte";
  return ({ crawl: "Crawl", dos: "Dos", brasse: "Brasse", papillon: "Papillon", "spécialité": "Spécialité" } as Record<string, string>)[best];
}

// ---------- Durée estimée ----------

/**
 * Secondes pour nager 100 m, pour un nageur amateur de club qui prend son temps (pas un compétiteur), récupérations
 * non comprises. Réglé sur le repère du club : une séance de 2 400 m dure environ 1 h 40, soit 1 400 à 1 450 m
 * de l'heure. Pour comparer : un nageur de club loisir nage le crawl vers 1'50–2'10 aux 100 m, un débutant vers
 * 2'15–2'45 ; l'allure retenue est un peu plus lente, car elle compte aussi la fatigue et les arrêts au mur que les
 * repos écrits ne disent pas.
 */
const ALLURE: Record<string, number> = {
  crawl: 170,
  dos: 185,
  brasse: 200,
  papillon: 200,
  "4 nages": 190,
  "spécialité": 180,
  jambes: 230,
  educatifs: 210,
};
/** Hors de l'eau : la préparation physique ne compte pas dans le temps de nage. */
const A_SEC = /hors de l['’]eau|à sec\b|pr[ée]paration physique|\bppg\b/i;
/** Une ligne de jambes, d'éducatifs (mêmes mots que scripts/objectifs.mts, qui les importe d'ici). */
export const JAMBES = /\bjambes?\b|\bjb\b|battements/i;
export const TECHNIQUE_LIGNE =
  /techni|[ée]duc|rattrap|un bras|1 bras|bras (?:gauche|droit)|poings? ferm|godille|catch[- ]?up|sculling|drill|fermeture|zipper|superman|amplitude|swolf|coups de bras|compter|position|glisse|allong|sur le c[ôo]t[ée]|polo|chien|rotation|coude|bras tendu|doigts|t[êe]te (?:haute|hors)/i;
const VITE = mot("sprint|sprints|vite|rapide|rapides|à fond|max|maximum|fort|forts|explosif|allure course");
const SOUPLE = mot("souple|souples|lent|lente|facile|relâché|tranquille|cool");

/** Combien de fois on nage le bloc : le champ de l'éditeur, ou « 6 × 50 m » écrit dans le Word. */
export function repetitionsBloc(b: Bloc): number {
  if (b.repetitions) return Math.max(1, b.repetitions);
  const m = propre(b.volume).match(/^(\d+)\s*[×x]\s*\d/);
  return m ? Math.max(1, Number(m[1])) : 1;
}

/** « 1:30 », « 1'30 » → 90 s. */
const secondes = (t: string) => {
  const m = t.match(/(\d+)\s*[:'’]\s*(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};

/** Secondes pour 100 m sur cette ligne : la nage citée, les jambes, les éducatifs, les palmes, l'allure demandée. */
function allureLigne(texte: string, dessous = ""): number {
  const part = (motif: RegExp) => (motif.test(texte) ? 1 : motif.test(dessous) ? 0.5 : 0);
  let nages = trouver(NAGES_MOTS, texte);
  if (!nages.length) nages = trouver(NAGES_MOTS, dessous);
  const nage = nages.length ? nages.reduce((a, k) => a + ALLURE[k], 0) / nages.length : ALLURE.crawl;
  const jambes = part(JAMBES);
  const educ = jambes ? 0 : part(TECHNIQUE_LIGNE);
  let a = jambes * ALLURE.jambes + educ * ALLURE.educatifs + (1 - jambes - educ) * nage;
  if (/palmes/i.test(texte)) a *= 0.85;
  if (VITE.test(texte)) a *= 0.92;
  else if (SOUPLE.test(texte)) a *= 1.08;
  return a;
}

/** Le repos écrit après chaque répétition, en secondes (« 15 s de récup », « récup 1'00 »), ou null. */
function reposEcrit(t: string): number | null {
  const s = t.match(/(\d+)\s*(?:s\b|sec\b|secondes?\b|["”]|'')\s*(?:de\s+)?(?:r[ée]cup|repos|pause)/iu) ?? t.match(/(?:r[ée]cup|repos|pause)\s*:?\s*(\d+)\s*(?:s\b|sec\b|secondes?\b|["”]|'')/iu);
  if (s) return Number(s[1]);
  const m = t.match(/(\d+\s*[:'’]\s*\d{2})\s*(?:de\s+)?(?:r[ée]cup|repos|pause)/iu) ?? t.match(/(?:r[ée]cup|repos|pause)\s*:?\s*(\d+\s*[:'’]\s*\d{2})/iu);
  return m ? secondes(m[1]) : null;
}

/** Le départ écrit (« départ 1'45 », « départ toutes les 2:00 », « sur 1'30 », « départ 50 s »), en secondes, ou null. */
function departEcrit(t: string): number | null {
  const m = t.match(/(?:d[ée]part(?:\s+toutes\s+les)?|\bsur)\s+(\d+\s*[:'’]\s*\d{2})/iu);
  if (m) return secondes(m[1]);
  const s = t.match(/d[ée]part(?:\s+toutes\s+les)?\s+(\d+)\s*(?:s\b|sec\b|["”]|'')/iu);
  return s ? Number(s[1]) : null;
}

/**
 * La durée d'une séance, en minutes, pour un nageur amateur de club, quel que soit le niveau affiché de la séance :
 * - chaque ligne à son allure (nage citée, jambes, éducatifs, palmes, sprint ou souple) ;
 * - après chaque répétition, le repos écrit ; sinon, s'il y a un départ, le départ, mais au moins le temps de nage
 *   plus 15 s (un départ écrit pour des compétiteurs, l'amateur ne le tient pas) ; sinon un repos de 25 s plus
 *   1 s par 8 m (30 s après un 50, 40 s après un 100, 50 s après un 200, 80 s au plus), une fois et demie plus
 *   pour un sprint ;
 * - les pauses écrites (« 2 min de pause ») et les lignes en minutes (« 10 min de nage continue »), mais pas
 *   la préparation physique hors de l'eau : c'est le temps passé dans l'eau ;
 * - 4 min par bloc, pour les consignes, le matériel et boire.
 * C'est un ordre de grandeur, affiché arrondi aux 5 minutes.
 */
export function dureeEstimee(s: { distance: number; blocs: Bloc[] }): number {
  let total = 0;
  let comptes = 0;
  for (const b of s.blocs) {
    const rep = repetitionsBloc(b);
    const c = calculerBloc({ ...b, repetitions: 1 });
    // les consignes et le matériel entre deux blocs (pas pour un bloc sans nage, comme la préparation à sec)
    if (c.tour > 0) total += 240;
    b.lignes.forEach((l, i) => {
      const t = propre(l.texte);
      const info = c.lignes[i];
      if (info.incluse || A_SEC.test(t)) return;
      const pause = t.match(/(\d+)\s*min(?:utes?)?\b(?=[^\d]*(?:pause|r[ée]cup|repos))/iu);
      const minutes = t.match(/^(\d+)\s*(?:min\b|minutes?\b|['’](?!\s*\d))/iu);
      if (info.m <= 0 || (info.lecture?.type === "groupe" && (l.metres === undefined || l.metres === null))) {
        // une ligne sans mètres : « 10 min de nage continue », « 2 min de pause », « 1'30 de récup », ou un titre de groupe
        const repos = reposEcrit(t);
        if (minutes) total += Number(minutes[1]) * 60 * info.fois * rep;
        else if (pause) total += Number(pause[1]) * 60 * info.fois * rep;
        else if (repos !== null) total += repos * info.fois * rep;
        return;
      }
      // la ligne, les lignes qui l'englobent (« En jambes : ») et le titre du bloc ; ses sous-lignes à part
      const contexte = [b.titre, t];
      for (let j = i - 1, niv = l.niveau; j >= 0 && niv > 1; j--)
        if (b.lignes[j].niveau < niv) {
          contexte.push(b.lignes[j].texte);
          niv = b.lignes[j].niveau;
        }
      const sous: string[] = [];
      for (let j = i + 1; j < b.lignes.length && b.lignes[j].niveau > l.niveau; j++) sous.push(b.lignes[j].texte);
      // des sous-lignes qui détaillent toute la distance : chacune à son allure
      const detail = sous.length ? detailLigne(b, i, info.m) : null;
      const allure = detail
        ? detail.reduce((a, d) => a + d.m * allureLigne([b.lignes[d.j].texte, ...contexte.filter((x) => trouver(NAGES_MOTS, b.lignes[d.j].texte).length === 0 || x !== b.titre)].join(" ")), 0) / info.m
        : allureLigne(contexte.join(" "), sous.join(" "));
      const fois = Math.max(1, Number(t.match(FOIS)?.[1] ?? 1));
      const une = info.m / fois;
      const nage = (une * allure) / 100;
      const repos = reposEcrit(t);
      const depart = departEcrit(t);
      let parRep: number;
      if (repos !== null) parRep = nage + repos;
      else if (depart !== null && depart > 0) parRep = Math.max(depart, nage + 15);
      else parRep = nage + Math.min(80, 25 + une / 8) * (VITE.test(t) ? 1.5 : 1);
      total += parRep * fois * info.fois * rep;
      if (pause) total += Number(pause[1]) * 60 * info.fois * rep;
      comptes += info.m * info.fois * rep;
    });
  }
  // des mètres que les lignes ne disent pas (volume écrit seulement) : en crawl, avec 20 % de repos
  if (s.distance > comptes) total += ((s.distance - comptes) * ALLURE.crawl * 1.2) / 100;
  return total / 60;
}

/** « 1 h 20 », « 45 min », arrondi aux 5 minutes. En anglais : « 1h 20m ». */
export function texteDuree(min: number, anglais = ANGLAIS) {
  const m = Math.max(5, Math.round(min / 5) * 5);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (anglais && h) return `${h}h${r ? ` ${r}m` : ""}`;
  return h ? `${h} h${r ? " " + String(r).padStart(2, "0") : ""}` : `${r} min`;
}

/** Volume d'un bloc tel qu'écrit : « 4 × 400 m » → 1600, « 750 m » → 750, « 10 min » → 0. */
export function volumeBloc(v: string): number {
  const t = v.replace(/[\u00a0\u202f]/g, " ");
  if (/min|sec|\bs\b/.test(t) && !/\bm\b/.test(t)) return 0;
  const m = t.match(/(?:(\d+)\s*[×x]\s*)?(\d+(?:[ ,]\d+)*)\s*m\b/);
  if (!m) return 0;
  return (Number(m[1] ?? 1) || 1) * Number(m[2].replace(/ /g, "").replace(",", "."));
}
