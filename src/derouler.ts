/**
 * Prépare une séance pour la montre : chaque bloc est déroulé dans l'ordre où il se nage (tours compris), une étape
 * par série, avec ses répétitions, ses mètres, son repos et sa nage. La montre n'a plus qu'à suivre la liste.
 * Sert au site (src/montre.ts) et à montre-essai/seances.mts. `npm run verifier` déroule toutes les séances.
 */
import { calculerBloc, dureeEstimee, lireDansBloc, lireLigne, NAGES_MOTS, repetitionsBloc, texteDuree } from "./calcul.ts";
import type { Bloc, Seance } from "./types.ts";

export interface EtapeMontre {
  bloc: number;
  tour: number;
  tours: number;
  fois: number;
  /** mètres d'une répétition ; 0 pour une consigne hors de l'eau */
  m: number;
  /** crawl, dos, brasse, pap, 4n, ou vide */
  nage: string;
  titre: string;
  consigne: string;
  /** « 25 dos », « 25 brasse »… : les morceaux d'une répétition, dans l'ordre */
  parts: { m: number; titre: string; nage: string }[];
  /** secondes de repos après chaque répétition, 0 si la séance ne le dit pas */
  repos: number;
  /** secondes de repos après la dernière répétition, quand elles sont différentes */
  apres?: number;
}

export interface SeanceMontre {
  /** le numéro de la séance, suivi de « :2000 » ou « :1000 » pour une version courte */
  id: string;
  titre: string;
  m: number;
  duree: string;
  materiel: string;
  nages: [string, number][];
  blocs: { titre: string; m: number; lignes: { n: number; t: string }[] }[];
  etapes: EtapeMontre[];
}

const CLES: Record<string, string> = { crawl: "crawl", dos: "dos", brasse: "brasse", papillon: "pap", "4 nages": "4n", "spécialité": "4n" };
const nageDe = (t: string) => {
  const n = Object.keys(NAGES_MOTS).filter((k) => NAGES_MOTS[k].test(t));
  return n.length === 1 ? CLES[n[0]] : n.length ? "4n" : "";
};

/** « 20 s de récup », « 1'30 de repos », « 2 min récup » (mais pas « 10 s récup entre les 25 », qui se lit). */
const REPOS = /,?\s*(?:(\d+)\s*min(?:\s*(\d{2}))?|(\d+)\s*(?:secondes|sec|s)|(\d+)\s*['’:]\s*(\d{2}))\s*(?:de\s+)?(?:r[ée]cup(?:[ée]ration)?|repos|pause)(?![\p{L}])(?!\s+entre)/iu;
const reposDe = (t: string) => {
  const seul = t.match(/^\s*(?:r[ée]cup|repos|pause)[^\d]{0,12}(\d+)\s*(s|sec|min)\b/iu);
  if (seul) return Number(seul[1]) * (seul[2] === "min" ? 60 : 1);
  const r = t.match(REPOS);
  if (!r) return 0;
  const s = r[1] ? Number(r[1]) * 60 + Number(r[2] ?? 0) : r[3] ? Number(r[3]) : Number(r[4]) * 60 + Number(r[5]);
  return Math.min(s, 900);
};
const sansRepos = (t: string) => t.replace(REPOS, "").replace(/\(\s*[,;]?\s*\)/gu, "").replace(/\(\s*[,;]\s*/gu, "(").replace(/^[\s,;:]+|[\s,;:]+$/gu, "");

/** Au bord du bassin, un titre se lit d'un coup d'œil : les abréviations du club s'écrivent en entier. */
const enClair = (t: string) =>
  t.replace(/(?<![\p{L}\d])(cr|br|jb|4n)(?![\p{L}\d])/giu, (x) => ({ cr: "crawl", br: "brasse", jb: "jambes", "4n": "4 nages" })[x.toLowerCase()]!);
/** Un premier mot qui peut servir de titre à lui seul. */
const MOT_TITRE = /^(cr|crawl|dos|br|brasse|pap|papillon|4n|jb|jambes?|battements|ondulations?|[ée]duc|[ée]ducatifs?|technique|pull|bras|nage|nl|sp[ée]|sp[ée]cialit[ée]|souple|sprint|rapide|godille|coul[ée]es?|palmes)$/iu;

/** « 6 × 50 crawl (25 éducatif, 25 nage), 15 s de récup » → 6 fois, « crawl », « 25 éducatif, 25 nage ». */
function decouper(texte: string) {
  let t = sansRepos(texte.replace(/[\u00a0\u202f]/g, " "));
  const q = t.match(/^(\d+)\s*[×x]\s*(?=[\d(])/u);
  t = t.slice(q ? q[0].length : 0).replace(/^\d+(?:,\d+)?\s*(?:m\b)?\s*[:,]?\s*/u, "").trim();
  const c = t.search(/[,(:]/u);
  let titre = (c < 0 ? t : t.slice(0, c)).trim();
  let consigne = (c < 0 ? "" : t.slice(c)).replace(/^[,:]\s*/u, "").trim();
  const tout = consigne.match(/^\(([^()]*)\)$/u);
  if (tout) consigne = tout[1];
  if (titre.length > 22) {
    const mots = titre.split(" ");
    const seul = MOT_TITRE.test(mots[0]);
    consigne = [(seul ? mots.slice(1) : mots).join(" "), consigne].filter(Boolean).join(consigne.startsWith("(") ? " " : ", ");
    titre = seul ? mots[0] : "";
  }
  return { fois: q ? Number(q[1]) : 1, titre: enClair(titre), consigne };
}

const morceau = (t: string) => {
  const d = decouper(t);
  return { titre: [d.titre, d.consigne].filter(Boolean).join(", "), nage: nageDe(t) };
};
const joindre = (...t: string[]) => t.filter(Boolean).join(", ");
const presque = (a: number, b: number) => Math.abs(a - b) < 0.5;
const metresDe = (e: EtapeMontre[]) => e.reduce((s, x) => s + x.m * x.fois, 0);

function etapesDe(b: Bloc, ib: number): EtapeMontre[] {
  const calc = calculerBloc({ ...b, repetitions: 1 });
  const parcourir = (de: number, a: number, tour: number, tours: number): EtapeMontre[] => {
    const res: EtapeMontre[] = [];
    for (let i = de; i < a; i++) {
      const l = b.lignes[i];
      let fin = i + 1;
      while (fin < a && b.lignes[fin].niveau > l.niveau) fin++;
      const lu = lireDansBloc(b, i);
      const m = calc.lignes[i].m;
      const base = { bloc: ib, tour, tours, parts: [] as EtapeMontre["parts"], repos: 0 };
      const ici = i;
      i = fin - 1;

      // « 3 × 150 (dos, puis crawl), 10 s de récup : » : ses lignes, autant de fois qu'il y a de tours
      if (lu.type === "groupe" && fin > ici + 1 && l.metres === undefined) {
        const consigne = joindre(...Object.values((({ titre, consigne }) => ({ titre, consigne }))(decouper(l.texte))));
        for (let t = 1; t <= lu.fois; t++) {
          const e = parcourir(ici + 1, fin, t, lu.fois);
          if (e.length && consigne) e[0].consigne = joindre(e[0].consigne, consigne);
          const r = reposDe(l.texte);
          if (e.length && r) e[e.length - 1].apres ??= r;
          res.push(...e);
        }
        continue;
      }
      // « Avec palmes : » : un titre, que ses lignes reprennent
      if (!m && calc.lignes.slice(ici + 1, fin).some((x) => x.m)) {
        const e = parcourir(ici + 1, fin, tour, tours), titre = sansRepos(l.texte).replace(/^\((.*)\)$/u, "$1");
        e.forEach((x, k) => {
          if (x.m && (!k || titre.length <= 24)) x.consigne = joindre(x.consigne, titre.charAt(0).toLowerCase() + titre.slice(1));
        });
        res.push(...e);
        continue;
      }
      if (!m) {
        const sous = b.lignes.slice(ici + 1, fin).map((x) => x.texte);
        res.push({ ...base, fois: 1, m: 0, nage: nageDe(l.texte), titre: "", consigne: joindre(l.texte.replace(/\s*:\s*$/u, sous.length ? "" : "$&"), ...sous) });
        continue;
      }

      const d = decouper(l.texte), unite = m / d.fois;
      const enfants = b.lignes.map((x, j) => ({ j, x })).slice(ici + 1, fin).filter(({ x }) => x.niveau === l.niveau + 1);
      const mesures = enfants.map(({ j, x }) => ({ j, x, lu: lireLigne(x.texte) })).flatMap(({ j, x, lu }) => (lu.type === "distance" ? [{ j, x, m: lu.m }] : []));
      const somme = mesures.reduce((s, x) => s + x.m, 0);

      // « 20 × 50 : 5 légers, 5 au seuil… » : le détail compte des séries, elles se nagent l'une après l'autre
      if (d.fois > 1 && !presque(somme, unite) && presque(somme, m)) {
        const e = etapesDe({ ...b, repetitions: 1, lignes: b.lignes.slice(ici + 1, fin) }, ib), nage = nageDe(l.texte);
        if (presque(metresDe(e), m)) {
          e.forEach((x, k) => {
            if (x.tours === 1) (x.tour = tour), (x.tours = tours);
            x.nage ||= nage;
            x.titre ||= d.titre;
            if (!x.repos) x.repos = reposDe(l.texte);
            if (!k) x.consigne = joindre(x.consigne, d.consigne);
          });
          res.push(...e);
          continue;
        }
      }
      let parts: EtapeMontre["parts"] = presque(somme, unite) && mesures.every((x) => Number.isInteger(x.m)) ? mesures.map((x) => ({ m: x.m, ...morceau(x.x.texte) })) : [];
      // « 4 × 50 (25 dos, 25 crawl) » : la parenthèse dit aussi les morceaux, si elle fait le compte
      const ecrits = d.consigne.split(/,\s*/u);
      if (!parts.length && ecrits.length > 1 && ecrits.length <= 4 && ecrits.every((x) => lireLigne(x).type === "distance")) {
        const p = ecrits.map((x) => ({ m: (lireLigne(x) as { m: number }).m, ...morceau(x) }));
        if (p.reduce((s, x) => s + x.m, 0) === unite) (parts = p), (d.consigne = "");
      }
      const sous = b.lignes.slice(ici + 1, fin).map((x) => x.texte);
      const nage = nageDe(l.texte) || nageDe(sous.join(" "));
      if (parts.length) d.consigne = joindre(d.consigne, ...enfants.filter(({ j }) => !mesures.some((x) => x.j === j)).map(({ x }) => x.texte.replace(/^\((.*)\)$/u, "$1")));
      else d.consigne = joindre(d.consigne, ...sous);
      // « 3 × 100 crawl + 100 dos » ne fait pas trois fois la même chose : la ligne entière, une fois
      const entier = Number.isInteger(unite) || d.fois === 1;
      res.push({ ...base, fois: entier ? d.fois : 1, m: entier ? unite : m, nage, titre: entier ? d.titre : "", consigne: entier ? d.consigne : joindre(sansRepos(l.texte), ...sous), parts, repos: reposDe(l.texte) });
    }
    return res;
  };
  const rep = repetitionsBloc(b);
  const res: EtapeMontre[] = [];
  for (let t = 1; t <= rep; t++) res.push(...parcourir(0, b.lignes.length, rep > 1 ? t : 1, rep));
  return res;
}

/** Une ligne « 2 min de récup » devient le repos de la série d'avant ; une remarque entre parenthèses la rejoint. */
function ranger(etapes: EtapeMontre[]) {
  const res: EtapeMontre[] = [];
  let suite = "";
  for (const e of etapes) {
    const avant = res.at(-1);
    if (!e.m) {
      const repos = reposDe(e.consigne);
      const seul = /^(?:r[ée]cup|repos|pause)[^\d]{0,12}\d+\s*(?:s|sec|min)\.?$/iu.test(e.consigne);
      const reste = seul ? "" : sansRepos(e.consigne).replace(/^\((.*)\)$/u, "$1");
      if (repos && avant?.m && (seul || !/^\p{L}{4}/u.test(e.consigne))) {
        avant.apres = Math.max(repos, avant.apres ?? 0);
        suite = joindre(suite, reste);
        continue;
      }
      if (/^\(.*\)$/u.test(e.consigne)) {
        // en tête de bloc, elle annonce la série d'après
        if (!avant?.m || avant.bloc !== e.bloc) suite = joindre(suite, reste);
        else if (!avant.consigne.includes(reste)) avant.consigne = joindre(avant.consigne, reste);
        continue;
      }
    }
    if (suite) (e.consigne = joindre(e.consigne, suite)), (suite = "");
    res.push(e);
  }
  return res;
}

export function derouler(s: Seance, id = String(s.id)): SeanceMontre {
  const parBloc = s.blocs.map(etapesDe);
  return {
    id,
    titre: s.titre,
    m: s.distance,
    duree: texteDuree(dureeEstimee(s), false), // l'appli de la montre est en français
    materiel: s.materiel.join(", "),
    nages: Object.entries(s.nages).map(([n, p]) => [CLES[n] ?? "", p]),
    blocs: s.blocs.map((b, i) => ({ titre: b.titre, m: Math.round(metresDe(parBloc[i])), lignes: b.lignes.map((l) => ({ n: l.niveau, t: l.texte })) })),
    etapes: ranger(parBloc.flat()),
  };
}
