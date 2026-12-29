// Trouver sa séance : par objectif, par distance et durée, ou en tapant ce qu'on veut nager.
import { chemin, caler, part, deux, sortie } from "../moteur/maths.js";
const POSE = { pos: [0, -8, 0], rot: [0, 0, 0] };
export default {
  mesures: 5,
  prises: ["pc-categories", "pc-filtres", "pc-recherche"],
  musique: { partie: "plein" },
  sons: [[0, "souffle", 0.6], ...[2, 3, 4, 5].map((t) => [t, "clic", 0.8]), [7, "souffle", 0.7], ...[8, 10, 11, 12, 14].map((t) => [t, "clic", 0.8]), [15, "souffle", 0.7], [15.6, "clic", 0.8], ...Array.from({ length: 11 }, (_, i) => [16 + i * 0.19, "touche", 0.6])],
  dessiner(k, t) {
    k.lumiere("profond", { vers: "jour", x: 0.6 });
    let ecran;
    if (t < 7.2) {
      const x = sortie(part(t, 0, 2), 4);
      k.viser("ordinateur", POSE, 0.5 - 0.06 * x, 0.5 - 0.24 * x, { dist: 15.3 + 4.4 * x, fov: 62.4 - 26.4 * x, lacet: x * (-20 + t * 1.6), tangage: x * 9, roulis: x * -3, dy: x * -0.44, dx: x * 0.04, flou: 0.05 * x, haut: { dist: 12 + 7.5 * x, dx: x * 0.38, dy: x * -0.2 } });
      ecran = { prise: "pc-categories", sec: caler(t, [[0, 0.1], [2, 0.75], [5, 3.1], [8, 4.2]]) };
    } else if (t < 15.1) {
      k.viser("ordinateur", POSE, 0.5, k.selon(chemin(t, [[7.2, 0.62], [9.5, 0.33, sortie], [12, 0.42], [14.6, 0.74]]), chemin(t, [[7.2, 0.5], [9.5, 0.3, sortie], [11, 0.31], [13, 0.42]])), { dist: chemin(t, [[7.2, 30], [9.4, 20.5, sortie], [15, 18.5, (x) => x]]), fov: 36, lacet: 24 - (t - 7) * 1.3, tangage: 4, roulis: 2.5, dx: 0.4, dy: 0.02, flou: 0.05, haut: { dist: chemin(t, [[7.2, 32], [9.4, 21.5, sortie], [11, 21.5], [13, 25], [15, 24.4, (x) => x]]), dx: 0, dy: -0.28, lacet: 14 - (t - 7) * 1.3 } });
      ecran = { prise: "pc-filtres", sec: caler(t, [[7.2, 0.25], [8, 0.75], [10, 1.68], [11, 2.17], [12, 2.8], [14, 3.68], [16, 4.7]]) };
    } else {
      const x = deux(part(t, 17.6, 19.4));
      k.viser("ordinateur", POSE, 0.5, 0.06 + 0.22 * x, { dist: chemin(t, [[15.1, 24], [17, 14.5, sortie], [19.4, 21]]), fov: 36, lacet: -16 + (t - 15) * 2.2, tangage: 10 - 6 * x, roulis: -2, dy: -0.34, flou: 0.05, haut: { dy: -0.1 } });
      ecran = { prise: "pc-recherche", sec: caler(t, [[15.1, 0.2], [15.6, 0.65], [16, 0.73], [18, 1.6], [21, 3.1]]) };
    }
    k.bassin();
    k.flotteurs({ pos: [0, 46, -110], glisse: -t * 0.1 });
    k.ordinateur({ ...POSE, ecran });
    k.bulles({ n: 90, graine: 9 });
    k.titre(["Choisis ton objectif,"], { x: 120, y: 262, corps: 190, t0: 1.2, t1: 6.4, pas: 0.035, haut: { lignes: ["Choisis", "ton objectif,"], x: 80, y: 380, corps: 195 } });
    k.titre(["ta distance,", "ta durée,", "ton niveau,"], { x: 120, y: 420, corps: 170, t0: 8, t1: 14.3, ecart: 1.5, pas: 0.035, haut: { x: 80, y: 310, corps: 170 } });
    k.titre(["ou tape « 4x100 »."], { x: 120, y: 262, corps: 190, t0: 15.7, t1: 30, pas: 0.035, haut: { lignes: ["ou tape", "« 4x100 »."], x: 80, y: 380, corps: 195 } });
  },
};
