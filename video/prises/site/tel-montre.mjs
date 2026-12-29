// Le téléphone envoie les favoris à la montre. Lancée par filmer-montre.mjs, qui donne le code affiché par la montre.
export const FAVORIS = [["2141", "originale"], ["2152", "originale"], ["137", "originale"], ["2477", "originale"], ["2505", "originale"]];
export default {
  format: "tel", avance: 6, graine: 8, adresse: "/?favoris=1", attendre: "[data-montre=relier]",
  memoire: { "eswim-favoris": JSON.stringify(FAVORIS.map(([id, version]) => ({ id, version }))) },
  async jouer(j) {
    const code = process.env.CODE;
    if (!code) throw new Error("lancer plutôt « filmer-montre.mjs montre-relier » : il faut le code de la montre");
    await j.attendre(0.5);
    await j.toucher("[data-montre=relier]", 0.45);
    await j.attendre(0.45);
    j.cacherPointeur();
    await j.taper(code, 0.13);
    await j.attendre(0.25);
    j.montrerPointeur(0.8, 0.75);
    await j.toucher(".montre-form .btn", 0.35);
    // la vraie réponse du serveur, pendant que l'horloge du film est arrêtée
    for (let i = 0; i < 100 && !(await j.evaluer(`!!localStorage.getItem("eswim-montre")`)); i++) await new Promise((ok) => setTimeout(ok, 50));
    j.repere("relie");
    await j.attendre(2);
  },
};
