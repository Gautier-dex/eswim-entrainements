/* Icônes des catégories de séances (barre du haut, pastilles des cartes, fiche, impression, éditeur).
   Dessins de Hugeicons, licence MIT (https://hugeicons.com), sauf « Départs, virages » et « Seuil »,
   dessinées pour ESWIM dans le même style. Chaque icône a son trait et, dessous, une forme pleine
   très claire (classe ic-fond, voir style.css) qui lui donne un peu de volume. */

const icone = (fond: string, trait: string) =>
  `<svg viewBox="0 0 24 24" width="1.5rem" height="1.5rem" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g class="ic-fond" fill="currentColor" stroke="none">${fond}</g>${trait}</svg>`;

/** Toutes : quatre cases. */
export const ICONE_TOUTES = icone(
  `<rect x="3" y="3" width="7" height="7" rx="2.2"/><rect x="14" y="3" width="7" height="7" rx="2.2"/><rect x="3" y="14" width="7" height="7" rx="2.2"/><rect x="14" y="14" width="7" height="7" rx="2.2"/>`,
  `<rect x="3" y="3" width="7" height="7" rx="2.2"/><rect x="14" y="3" width="7" height="7" rx="2.2"/><rect x="3" y="14" width="7" height="7" rx="2.2"/><rect x="14" y="14" width="7" height="7" rx="2.2"/>`,
);

const COEUR = `M10.41 19.968C7.59 17.858 2 13.035 2 8.694C2 5.826 4.105 3.5 7 3.5c1.5 0 3 .5 5 2.5c2-2 3.5-2.5 5-2.5c2.895 0 5 2.326 5 5.194c0 4.34-5.59 9.164-8.41 11.274c-.95.71-2.23.71-3.18 0`;
/** Endurance : le cœur et son pouls (le travail aérobie, sur la durée). */
export const ICONE_ENDURANCE = icone(
  `<path d="${COEUR}"/>`,
  `<path d="${COEUR}"/><path d="M20.001 13h-3.972c-.212 0-.318 0-.41-.036a.5.5 0 0 1-.137-.08c-.075-.063-.122-.154-.217-.335c-.273-.521-.41-.782-.605-.844a.52.52 0 0 0-.318 0c-.196.062-.332.323-.605.844l-.62 1.185c-.473.903-.71 1.355-1.046 1.328c-.338-.026-.493-.51-.804-1.475l-.465-1.442c-.335-1.042-.503-1.563-.852-1.581c-.348-.018-.573.483-1.023 1.485l-.166.372c-.126.28-.19.421-.314.5c-.126.08-.286.08-.605.08H4"/>`,
);

const ECLAIR = `M8.628 12.674H8.17c-1.484 0-2.225 0-2.542-.49c-.316-.489-.015-1.17.588-2.533l1.812-4.098c.548-1.239.822-1.859 1.353-2.206S10.586 3 11.935 3h2.09c1.638 0 2.458 0 2.767.535c.309.536-.098 1.25-.91 2.681l-1.073 1.886c-.404.711-.606 1.066-.603 1.358c.003.378.205.726.53.917c.25.147.657.147 1.471.147c1.03 0 1.545 0 1.813.178c.349.232.531.646.467 1.061c-.049.32-.395.703-1.088 1.469l-5.535 6.12c-1.087 1.203-1.63 1.804-1.996 1.613c-.365-.19-.19-.983.16-2.569l.688-3.106c.267-1.208.4-1.812.08-2.214c-.322-.402-.937-.402-2.168-.402Z`;
/** Vitesse : l'éclair. */
export const ICONE_VITESSE = icone(`<path d="${ECLAIR}"/>`, `<path d="${ECLAIR}"/>`);

const NAGEUR = `M10.718 6.862L15 16c-2.167 0-2.826-1.143-5.087-2.286c-1.809-.914-4.333-.762-5.087-.571L7.857 11c.309-.218.463-.327.512-.493c.05-.166-.02-.342-.16-.693l-.424-1.068c-.158-.4-.238-.6-.381-.744a1 1 0 0 0-.165-.134c-.17-.112-.382-.15-.805-.224l-3.25-.577a1.434 1.434 0 0 1 .455-2.83l4.395.635c.792.114 1.188.171 1.518.36a2 2 0 0 1 .38.282c.277.261.447.623.786 1.348`;
/** Technique : un nageur en plein mouvement de bras. */
export const ICONE_TECHNIQUE = icone(
  `<path d="${NAGEUR}"/><circle cx="19" cy="10" r="3"/>`,
  `<path d="${NAGEUR}"/><circle cx="19" cy="10" r="3"/><path d="M2 18.084c1.056-3.531 5.769-1.91 9.5 0c3.732 1.911 7.5 3.127 9.5 0"/>`,
);

const PALMES = `M8.471 19.963c2.414-4.127 3.02-12.61 2.156-16.268L9 4.5S7.77 3 6.5 3S4 4.5 4 4.5l-1.627-.805c-.864 3.658-.258 12.14 2.156 16.268c.809 1.383 3.134 1.383 3.942 0m7.058-15.926c-2.414 4.127-3.02 12.61-2.156 16.268L15 19.5s1.23 1.5 2.5 1.5s2.5-1.5 2.5-1.5l1.627.805c.864-3.657.258-12.14-2.156-16.268c-.809-1.382-3.134-1.383-3.942 0`;
/** Jambes : une paire de palmes (les séries de jambes). */
export const ICONE_JAMBES = icone(`<path d="${PALMES}"/>`, `<path d="${PALMES}"/><path d="M6.5 17v-1m11-8V7"/>`);

/** Départs, virages : le plot de départ et le nageur qui plonge. Dessinée pour ESWIM. */
export const ICONE_DEPARTS = icone(
  `<path d="M3 21v-8l6.5 2.2V21z"/>`,
  `<path d="M2 21h9"/><path d="M3 21v-8l6.5 2.2V21"/><circle cx="17.3" cy="8.6" r="2"/><path d="M5.5 3.5l9.3 5.6M14.8 9.1l6.2 4.4"/><path d="M12 21.2c1.5-1 3-1 4.5 0s3 1 4.5 0"/>`,
);

/** Allure course : le chrono lancé. */
export const ICONE_ALLURE = icone(
  `<circle cx="12.5" cy="13.5" r="8.5"/>`,
  `<path d="M15 2h-5M4 13.5a8.5 8.5 0 0 1 14.51-6.01m0 0A8.5 8.5 0 0 1 12.5 22H3M18.51 7.49L20 6M8 19H3m3-3H3m9.5-2.5L16 10"/>`,
);

/** Seuil : le compteur, l'aiguille tout près de la zone rouge. Dessinée pour ESWIM. */
export const ICONE_SEUIL = icone(
  `<path d="M5.99 19.01A8.5 8.5 0 1 1 18.01 19.01z"/>`,
  `<path d="M5.99 19.01A8.5 8.5 0 1 1 18.01 19.01"/><path d="M12 4.5v1.8M6 7l1.25 1.25M3.5 13h1.8M20.5 13h-1.8"/><path d="M13.15 11.85l3.6-3.6"/><circle cx="12" cy="13" r="1.6"/>`,
);

/** Affûtage : la médaille d'or, le but de la saison. */
export const ICONE_AFFUTAGE = icone(
  `<circle cx="12" cy="15.5" r="6.5"/>`,
  `<circle cx="12" cy="15.5" r="6.5"/><path d="M9 9.5L5.5 2M15 9.5L18.5 2M15 2l-1 2.5M12.5 9l-3-7M11 18h1m0 0h1m-1 0v-5l-1 .5"/>`,
);

const PILE = `M2 12c0-2.828 0-4.243.879-5.121C3.757 6 5.172 6 8 6h5c2.828 0 4.243 0 5.121.879C19 7.757 19 9.172 19 12s0 4.243-.879 5.121C17.243 18 15.828 18 13 18H8c-2.828 0-4.243 0-5.121-.879C2 16.243 2 14.828 2 12Z`;
/** Récupération : la batterie qui se recharge. */
export const ICONE_RECUPERATION = icone(
  `<path d="${PILE}"/>`,
  `<path d="${PILE}"/><path d="m10.828 9l-1.742 2.175c-.187.233-.053.568.251.63l1.826.372c.324.066.448.438.221.664L9.222 15"/><path d="m19 9.5l1.027.171c.681.114 1.022.17 1.28.336a1.5 1.5 0 0 1 .573.675c.12.282.12.627.12 1.318c0 .69 0 1.036-.12 1.318a1.5 1.5 0 0 1-.572.675c-.259.165-.6.222-1.28.336L19 14.5"/>`,
);
