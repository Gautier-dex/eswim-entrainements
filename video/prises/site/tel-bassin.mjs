// Le mode bassin : on touche « Ligne faite », la ligne d'eau se remplit.
export default {
  format: "tel", graine: 8, adresse: "/#/seance/2141/bassin", attendre: ".bassin, [class*=bassin]",
  async jouer(j) {
    await j.attendre(0.6);
    const bouton = await j.evaluer(`(() => { const b = [...document.querySelectorAll("button")].find((b) => /Ligne faite/.test(b.textContent)); b.dataset.fait = ""; return 1; })()`);
    for (let i = 0; i < 6; i++) {
      await j.toucher("[data-fait]", i ? 0.12 : 0.4);
      await j.attendre(i ? 0.48 : 0.6);
    }
    await j.attendre(1);
  },
};
