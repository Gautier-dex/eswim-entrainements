/**
 * La langue de la page : français sur `/`, anglais sur `/en/` (en/index.html). Le visiteur choisit avec le bouton FR / EN.
 *
 *   - les textes du site s'écrivent dans les deux langues, l'un à côté de l'autre : bi("Fermer", "Close") ;
 *   - les textes des séances restent en français dans les données, et tous les calculs lisent ce français-là. Leur anglais
 *     vient d'un dictionnaire (anglais.ts), appliqué seulement au moment d'afficher : tx("200 dos souple").
 *
 * L'espace entraîneurs (/admin/) est toujours en français : bi() et tx() y rendent donc le français, et son bouton EN
 * mène au site public anglais.
 */
// lu sur la page, pas dans l'attribut lang : la traduction automatique d'un navigateur le change
export const ANGLAIS = typeof document !== "undefined" && document.documentElement.dataset.langue === "en";

/** Un texte du site, dans la langue de la page. */
export const bi = <T,>(fr: T, en: T): T => (ANGLAIS ? en : fr);

let traducteur = (texte: string) => texte;
/** Un texte de séance (titre, bloc, ligne, note), dans la langue de la page. */
export const tx = (texte: string) => traducteur(texte);
/** Un titre de séance ou de bloc : « 4 nages en pyramide » n'a pas de majuscule, « IM pyramid » en veut une. */
export const titreEn = (texte: string) => (ANGLAIS ? tx(texte).replace(/^\p{Ll}/u, (l) => l.toUpperCase()) : texte);
export const brancherTraducteur = (f: (texte: string) => string) => void (traducteur = f);
