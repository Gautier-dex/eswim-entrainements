// Les objectifs : un clic par catégorie, le nombre de séances suit.
export default {
  format: "pc", avance: 9, graine: 3,
  async jouer(j) {
    await j.attendre(0.35);
    for (const o of ["Endurance", "Vitesse", "Technique", "Jambes"]) {
      await j.toucher(`.cat[data-obj^="${o}"], .cat[data-obj="${o.toLowerCase()}"]`, 0.4);
      await j.attendre(0.3);
    }
    await j.attendre(0.8);
  },
};
