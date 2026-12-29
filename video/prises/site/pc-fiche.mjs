// Une séance : ses trois longueurs, puis le jargon expliqué.
export default {
  format: "pc", avance: 6, graine: 4, adresse: "/#/seance/2141", attendre: ".sheet",
  async jouer(j) {
    j.montrerPointeur(0.66, 0.7);
    await j.attendre(0.6);
    await j.toucher(".versions li:nth-child(2) a", 0.5);
    await j.attendre(0.55);
    await j.toucher(".versions li:nth-child(3) a", 0.4);
    await j.attendre(0.55);
    await j.toucher(".versions li:nth-child(1) a", 0.45);
    await j.attendre(0.4);
    await j.defiler(430, 0.9, { sel: "#detail" });
    await j.attendre(0.75);
    await j.toucher(".bloc .terme", 0.4);
    await j.attendre(1.3);
  },
};
