// Le requin du club croque un nageur. Le bassin seul, de près.
import { bassin } from "./saison-ete.mjs";
export default bassin("ete", {
  adresse: "/?saison=ete&ambiance=jour&requin", taille: { largeur: 560, hauteur: 315, finesse: 48 / 7 }, haut: { largeur: 360, hauteur: 640, finesse: 6, graine: 3 }, avance: 1, graine: 31,
  async jouer(j) { await j.attendre(j.format.hauteur > j.format.largeur ? 7 : 6); },
});
