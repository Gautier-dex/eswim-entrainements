/** Ce que le catalogue et l'éditeur des entraîneurs partagent : icônes, référentiels, petits utilitaires. */
import { ANGLAIS, bi } from "./langue.ts";

export const svg = (path: string, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size / 16}rem" height="${size / 16}rem" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;

export const ICONE_CROIX = svg(`<path d="M6 6l12 12M18 6L6 18"/>`, 18);

export const NIVEAUX = [
  "Jeunes débutants et intermédiaires",
  "Jeunes confirmés",
  "Seniors, niveau régional",
  "Niveau national / universitaire",
  "Masters (adultes)",
];

/**
 * Les mots des données (niveaux, nages, objectifs, matériel) servent de clés partout : dans les fichiers, l'adresse et les
 * filtres, ils restent en français. `nomme` donne celui qu'on affiche.
 */
const NOMS_ANGLAIS: Record<string, string> = {
  "Jeunes débutants et intermédiaires": "Age group, beginner to intermediate",
  "Jeunes confirmés": "Age group, advanced",
  "Seniors, niveau régional": "Senior, regional level",
  "Niveau national / universitaire": "National / college level",
  "Masters (adultes)": "Masters (adults)",
  Crawl: "Freestyle",
  Dos: "Backstroke",
  Brasse: "Breaststroke",
  Papillon: "Butterfly",
  "4 nages": "IM",
  Spécialité: "Best stroke",
  Mixte: "Mixed",
  Endurance: "Endurance",
  "Vitesse / sprint": "Speed / sprint",
  Technique: "Technique",
  Jambes: "Kick",
  "Départs, virages, coulées": "Starts, turns, underwaters",
  "Allure course": "Race pace",
  "Seuil / lactique": "Threshold / lactate",
  Affûtage: "Taper",
  Récupération: "Recovery",
  Palmes: "Fins",
  Plaquettes: "Paddles",
  "Pull-buoy": "Pull buoy",
  Planche: "Kickboard",
  Tuba: "Snorkel",
  Balle: "Ball",
  "Sans matériel": "No gear",
};
export const nomme = (cle: string) => (ANGLAIS && NOMS_ANGLAIS[cle]) || cle;

/** Ce qu'une séance peut travailler. Le serveur s'en sert aussi pour relire celles des visiteurs (functions/_lib/perso.ts). */
export const OBJECTIFS = [
  "Endurance", "Vitesse / sprint", "Technique", "Jambes", "Départs, virages, coulées", "Allure course", "Seuil / lactique", "Affûtage", "Récupération",
];

/**
 * La difficulté d'une séance, le vrai « niveau » du filtre. Les NIVEAUX ci-dessus sont les groupes
 * de SwimSwam (jeunes, seniors, national, Masters), et toutes les séances d'Internet y étaient « Masters ».
 */
export const DIFFICULTES = bi(["Débutant", "Intermédiaire", "Confirmé"], ["Beginner", "Intermediate", "Advanced"]);
export const DIFFICULTES_SLUG = ["debutant", "intermediaire", "confirme"];

/**
 * Difficulté d'une séance quand aucun entraîneur ne l'a choisie :
 * 1. le niveau écrit dans ses notes (« Niveau intermédiaire, thème… », « tous niveaux » compte comme débutant) ;
 * 2. sinon, son groupe SwimSwam : les séances « Jeunes » du Word font déjà 3 700 m en médiane, donc intermédiaires ;
 *    seniors et national, confirmées ;
 * 3. sinon (Masters sans niveau écrit), sa distance : moins de 2 000 m débutant, plus de 3 500 m confirmé.
 */
export function difficulteParDefaut(s: { notes: string[]; niveauIndex: number; distance: number }): number {
  const m = s.notes.join(" ").match(/niveau\s+(d[ée]butant|facile|interm[ée]diaire|expert|avanc[ée]|confirm[ée])|tous niveaux/i);
  if (m) {
    const n = (m[1] ?? "").toLowerCase();
    if (!n || n.startsWith("d") || n === "facile") return 0;
    return n.startsWith("i") ? 1 : 2;
  }
  if (s.niveauIndex <= 1) return 1;
  if (s.niveauIndex <= 3) return 2;
  return s.distance < 2000 ? 0 : s.distance > 3500 ? 2 : 1;
}

/** Trois barres qui montent : la difficulté d'un coup d'œil. */
export const barresDifficulte = (d: number) =>
  `<span class="lvl-bars" aria-hidden="true">${[0, 1, 2].map((k) => `<i class="${k <= d ? "on" : ""}"></i>`).join("")}</span>`;

export const NAGE_CLASSE: Record<string, string> = {
  Crawl: "n-crawl",
  Dos: "n-dos",
  Brasse: "n-brasse",
  Papillon: "n-pap",
  "4 nages": "n-4n",
  Spécialité: "n-spe",
  Mixte: "n-mixte",
};

// clé dans le JSON -> libellé + couleur de nage
export const NAGE_INFO: Record<string, { label: string; cls: string }> = {
  crawl: { label: nomme("Crawl"), cls: "n-crawl" },
  dos: { label: nomme("Dos"), cls: "n-dos" },
  brasse: { label: nomme("Brasse"), cls: "n-brasse" },
  papillon: { label: nomme("Papillon"), cls: "n-pap" },
  "4 nages": { label: nomme("4 nages"), cls: "n-4n" },
  "spécialité": { label: nomme("Spécialité"), cls: "n-spe" },
};

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Texte prêt à afficher : « : », « ; », « × » et les unités restent collés à leur voisin, pour ne jamais se retrouver
 * seuls en début de ligne (l'anglais n'a pas d'espace devant sa ponctuation : seuls « × » et les unités le concernent). À passer après esc() (ou sur du HTML déjà échappé).
 */
export const typo = (html: string) =>
  html
    .replace(/ (?=[:;!?»])/g, "\u00a0")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d) × (?=\d)/g, "$1\u00a0×\u00a0")
    .replace(/(\d) (?=(?:s|m|min|%)(?![\p{L}\d]))/gu, "$1\u00a0")
    .replace(/(séance|jour|tour|niv\.|sem\.|n°) (?=\d)/giu, "$1\u00a0");

/** Un texte de séance (titre, ligne, note), échappé et bien coupé. */
export const escTexte = (s: string) => typo(esc(s));

export const nombre = (n: number) => n.toLocaleString(bi("fr-FR", "en-US")).replace(/ /g, " ");
export const metres = (n: number) => nombre(n) + " m";
/** « 45 % », et en anglais « 45% ». */
export const pour100 = (n: number) => n + bi(" %", "%");

export const slugNiveau = (n: string) =>
  n
    .replace(/[^\x00-\x7f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, "");

/** La corde colorée de la répartition des nages. */
export function barreNages(nages: Record<string, number>) {
  const parts = Object.entries(nages).filter(([, v]) => v > 0);
  if (!parts.length) return `<span class="rope rope-empty" title="${bi("Nage au choix ou non précisée", "Choice of stroke, or not specified")}"></span>`;
  const titre = parts.map(([k, v]) => `${NAGE_INFO[k]?.label ?? k} ${pour100(v)}`).join(", ");
  return `<span class="rope" role="img" aria-label="${bi("Répartition des nages :", "Stroke breakdown:")} ${esc(titre)}">${parts
    .map(([k, v]) => `<span class="${NAGE_INFO[k]?.cls ?? ""}" style="flex-grow:${v}"></span>`)
    .join("")}</span>`;
}

export function legendeNages(nages: Record<string, number>) {
  return Object.entries(nages)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<li><i class="dot ${NAGE_INFO[k]?.cls ?? ""}"></i>${esc(NAGE_INFO[k]?.label ?? k)}<b>${pour100(v)}</b></li>`)
    .join("");
}

/** « le 18 décembre à 14 h 05 », « on December 18 at 2:05 PM » */
export function quand(iso: string) {
  const d = new Date(iso);
  const jour = d.toLocaleDateString(bi("fr-FR", "en-US"), { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  if (ANGLAIS) return `on ${jour} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  return `le ${jour} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}
