// Le bassin seul, plein cadre. Les autres saisons reprennent la même prise : mêmes nageurs, même instant.
export const bassin = (saison, plus = {}) => ({
  format: "plein", taille: { largeur: 800, hauteur: 450, finesse: 4.8 }, avance: 9, graine: 31, adresse: `/?saison=${saison}&ambiance=jour`,
  style: ".topbar,.hero,.cats,.catalogue,.pied-page,.evitement{visibility:hidden!important}",
  async jouer(j) { await j.attendre(2.6); },
  ...plus,
});
export default bassin("ete");
