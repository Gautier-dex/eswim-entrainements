// La fenêtre Filtres : distance, durée, niveau, matériel, puis « Afficher les N séances ».
export default {
  format: "pc", avance: 11, graine: 5,
  async jouer(j) {
    await j.attendre(0.25);
    await j.toucher("#ouvrir-filtres", 0.5);
    await j.attendre(0.45);
    await j.toucher('#fs-distances .opt:nth-child(2)', 0.4);
    await j.toucher('#fs-durees .opt:nth-child(2)', 0.4);
    await j.attendre(0.15);
    await j.toucher('#fs-niveaux .opt:nth-child(2), #filtres .fd-section:nth-of-type(3) .opt:nth-child(2)', 0.4);
    await j.attendre(0.3);
    await j.toucher("#voir-n", 0.5);
    await j.attendre(1.2);
  },
};
