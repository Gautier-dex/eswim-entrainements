// On écrit sa propre séance : les mètres et les nages se comptent tout seuls. Enregistrée, elle n'est visible que par soi ; on peut la proposer aux coachs.
const ligne = (bloc) => `[data-b="${bloc}"] [data-l="0"] .ed-texte`;
export default {
  format: "pc", avance: 14, graine: 11,
  // le serveur date la séance du vrai jour : on lui fait dire celui du film
  avant: `{ const aller = window.fetch.bind(window); window.fetch = async (...x) => { const r = await aller(...x); if (!String(x[0]).includes("/api/perso")) return r; const t = await r.text(); return new Response(t.replace(/\\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z/g, new Date().toISOString()) || null, { status: r.status, headers: r.headers }); }; }`,
  async jouer(j) {
    j.montrerPointeur(0.58, 0.42);
    await j.attendre(0.4);
    await j.toucher(".hero-creer", 0.5);
    await j.attendre(0.45);
    await j.toucher(".ed-titre", 0.35);
    await j.taper("Papillon du mardi", 0.045);
    await j.defiler(330, 0.8, { sel: "#detail" });
    await j.attendre(0.75);
    await j.toucher(ligne(0), 0.35, 0.3);
    await j.taper("400 crawl souple", 0.05);
    j.repere("compte");
    await j.attendre(0.2);
    await j.toucher(ligne(1), 0.3, 0.3);
    await j.taper("8 × 50 papillon", 0.05);
    j.repere("compte");
    await j.attendre(0.2);
    await j.toucher(ligne(2), 0.3, 0.3);
    await j.taper("200 dos souple", 0.05);
    j.repere("compte");
    await j.attendre(0.5);
    await j.toucher("[data-ed=enregistrer]", 0.5);
    // la vraie réponse du serveur, pendant que l'horloge du film est arrêtée
    for (let i = 0; i < 100 && !(await j.evaluer(`location.hash.startsWith("#/ma-seance/")`)); i++) await new Promise((ok) => setTimeout(ok, 50));
    j.repere("gardee");
    await j.attendre(1.1);
    await j.toucher("[data-perso=soumettre]", 0.5);
    await j.attendre(0.4);
    await j.taper("Léa", 0.09);
    await j.toucher(".login-dialog .btn", 0.35);
    for (let i = 0; i < 100 && (await j.evaluer(`!!document.querySelector(".login-dialog")`)); i++) await new Promise((ok) => setTimeout(ok, 50));
    j.repere("soumise");
    await j.attendre(1.6);
  },
};
