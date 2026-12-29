// Une séance trop longue se raccourcit, un mot inconnu s'explique.
import { chemin, caler, sortie, deux } from "../moteur/maths.js";
const POSE = { pos: [0, -8, 0], rot: [0, 0, 0] };
const METRES = [[0, "2\u202f800 m"], [3, "2\u202f000 m"], [5, "1\u202f000 m"]];
export default {
  mesures: 4,
  passage: { genre: "fouet", duree: 1.4, avant: 0.5 },
  prises: ["pc-fiche"],
  musique: { partie: "plein" },
  sons: [[0, "souffle", 0.8], [3, "clic"], [3, "impact", 0.4], [5, "clic"], [5, "impact", 0.4], [7.6, "souffle", 0.6], [11, "clic"], [11.1, "bulle", 0.8]],
  dessiner(k, t) {
    k.lumiere("profond", { vers: "jour", x: 0.6 });
    const l = (x) => x;
    k.viser("ordinateur", POSE, chemin(t, [[7, 0.5], [9.4, 0.4, sortie]]), chemin(t, [[-1, 0.3], [7, 0.24, l], [9.4, 0.46, sortie], [16, 0.48, l]]), {
      dist: chemin(t, [[-1, 21], [7, 17.5, l], [9.4, 13.4, sortie], [17, 10.6, l]]), fov: 36, lacet: chemin(t, [[-1, 27], [7, 19, l], [9.4, -14, deux], [17, -8, l]]), tangage: chemin(t, [[7, 2], [9.4, 9]]),
      roulis: chemin(t, [[7, 2.5], [9.4, -2.5]]), dx: chemin(t, [[7, 0.6], [9.4, 0.5]]), dy: chemin(t, [[7, 0.12], [9.4, -0.18]]), flou: 0.05,
    });
    k.bassin();
    k.ordinateur({ ...POSE, ecran: { prise: "pc-fiche", sec: caler(t, [[-1, 0.2], [3, 1.1], [5, 2.13], [7, 3.22], [11, 4.85], [15, 6.2]]) } });
    k.bulles({ n: 80, graine: 2 });
    k.titre(["Trop long ?"], { x: 110, y: 430, corps: 178, t0: 0, t1: 7, pas: 0.04 });
    METRES.forEach(([de, m], i) => {
      const a = METRES[i + 1]?.[0] ?? 7.1;
      if (t >= de && t < a + 0.8) k.texte(m, { x: 110, y: 655, corps: 235, cale: 0, couleur: "#7ddcec", entree: { t: de + 0.6 * (i === 0), genre: "monte", pas: 0.02, duree: 0.9 }, sortie: { t: a - 0.15, genre: "monte", pas: 0.01, duree: 0.45 }, ombre: 0.35 });
    });
    k.titre(["Un mot", "t'échappe ?"], { x: 110, y: 470, corps: 178, t0: 8.6, t1: 30, pas: 0.035 });
  },
};
