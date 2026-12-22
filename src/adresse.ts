/**
 * Les paramètres de l'adresse à l'ouverture de la page. Les filtres réécrivent ensuite l'adresse sans eux, et la
 * piscine, chargée à part, arrive après : ceux qui servent à vérifier le fond (?saison=, ?evenement=, ?requin,
 * ?ambiance=) se lisent donc ici. (Dans node, il n'y a pas d'adresse.)
 */
export const ADRESSE = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
