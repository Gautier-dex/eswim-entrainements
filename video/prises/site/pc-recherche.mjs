// La recherche comprend « 4x100 » et le jargon.
export default {
  format: "pc", avance: 7, graine: 9,
  async jouer(j) {
    await j.attendre(0.2);
    await j.toucher(".search input", 0.45);
    await j.taper("4x100 crawl", 0.075);
    await j.attendre(1.5);
  },
};
