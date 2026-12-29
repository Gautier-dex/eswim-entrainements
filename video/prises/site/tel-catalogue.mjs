// Sur téléphone : on fait défiler, on ouvre une séance, on la met en favori.
export default {
  format: "tel", avance: 6, graine: 8,
  async jouer(j) {
    await j.attendre(0.5);
    await j.defiler(900, 1.1);
    await j.attendre(1.1);
    await j.defiler(420, 0.8);
    await j.attendre(0.9);
    await j.toucher(".cards li:nth-child(4) .card-title", 0.35);
    await j.attendre(1.1);
    await j.toucher(".btn-favori", 0.4);
    await j.attendre(1.3);
  },
};
