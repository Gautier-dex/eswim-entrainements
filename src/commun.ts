/** Ce que le catalogue et l'éditeur des entraîneurs partagent : icônes, référentiels, petits utilitaires. */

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
export const NIVEAUX_COURTS: Record<string, string> = {
  "Jeunes débutants et intermédiaires": "Jeunes débutants",
  "Jeunes confirmés": "Jeunes confirmés",
  "Seniors, niveau régional": "Seniors régional",
  "Niveau national / universitaire": "National / universitaire",
  "Masters (adultes)": "Masters",
};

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
  crawl: { label: "Crawl", cls: "n-crawl" },
  dos: { label: "Dos", cls: "n-dos" },
  brasse: { label: "Brasse", cls: "n-brasse" },
  papillon: { label: "Papillon", cls: "n-pap" },
  "4 nages": { label: "4 nages", cls: "n-4n" },
  "spécialité": { label: "Spécialité", cls: "n-spe" },
};

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const nombre = (n: number) => n.toLocaleString("fr-FR").replace(/ /g, " ");
export const metres = (n: number) => nombre(n) + " m";

export const slugNiveau = (n: string) =>
  n
    .replace(/[^\x00-\x7f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, "");

/** La corde colorée de la répartition des nages. */
export function barreNages(nages: Record<string, number>) {
  const parts = Object.entries(nages).filter(([, v]) => v > 0);
  if (!parts.length) return `<span class="rope rope-empty" title="Nage au choix ou non précisée"></span>`;
  const titre = parts.map(([k, v]) => `${NAGE_INFO[k]?.label ?? k} ${v} %`).join(", ");
  return `<span class="rope" role="img" aria-label="Répartition des nages : ${esc(titre)}">${parts
    .map(([k, v]) => `<span class="${NAGE_INFO[k]?.cls ?? ""}" style="flex-grow:${v}"></span>`)
    .join("")}</span>`;
}

export function legendeNages(nages: Record<string, number>) {
  return Object.entries(nages)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<li><i class="dot ${NAGE_INFO[k]?.cls ?? ""}"></i>${esc(NAGE_INFO[k]?.label ?? k)}<b>${v} %</b></li>`)
    .join("");
}

/** « le 18 décembre à 14 h 05 » */
export function quand(iso: string) {
  const d = new Date(iso);
  const jour = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  return `le ${jour} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
}
