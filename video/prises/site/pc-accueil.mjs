// On arrive sur le site : le bassin vit, on fait défiler les séances.
export default {
  format: "pc", avance: 14, graine: 11,
  async jouer(j) {
    await j.attendre(1.2);
    await j.defiler(620, 1.4);
    await j.attendre(1.5);
    await j.defiler(0, 1.0);
    await j.attendre(1.2);
  },
};
