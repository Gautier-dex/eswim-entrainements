// Le requin du club croque un nageur. Le bassin seul, de près.
import { bassin } from "./saison-ete.mjs";
export default bassin("ete", {
  adresse: "/?saison=ete&ambiance=jour&requin", taille: { largeur: 560, hauteur: 315, finesse: 48 / 7 }, avance: 1, graine: 31,
  async jouer(j) { await j.attendre(6); },
});
