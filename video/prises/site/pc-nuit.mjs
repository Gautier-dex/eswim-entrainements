// À 18 h, la nuit tombe toute seule : la page est ouverte juste avant, puis on revient sur l'onglet à 18 h passées.
export default {
  format: "pc", avance: 7, graine: 21, date: "2026-12-12T17:59:51",
  async jouer(j) {
    await j.attendre(1.2);
    await j.js('document.dispatchEvent(new Event("visibilitychange"))');
    await j.attendre(5.4);
  },
};
