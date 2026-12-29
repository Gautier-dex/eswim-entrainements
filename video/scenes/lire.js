// Une séance trop longue se raccourcit.
import { chemin, caler } from "../moteur/maths.js";
const POSE = { pos: [0, -8, 0], rot: [0, 0, 0] };
const METRES = [[0, "2\u202f800 m"], [3, "2\u202f000 m"], [5, "1\u202f000 m"]];
export default {
  mesures: 2,
  passage: { genre: "fouet", duree: 1.4, avant: 0.5 },
  prises: ["pc-fiche"],
  musique: { partie: "plein" },
  sons: [[0, "souffle", 0.8], [3, "clic"], [3, "impact", 0.4], [5, "clic"], [5, "impact", 0.4]],
  dessiner(k, t) {
    k.lumiere("profond", { vers: "jour", x: 0.6 });
    const l = (x) => x;
    k.viser("ordinateur", POSE, 0.5, chemin(t, [[-1, 0.3], [9, 0.225, l]]), {
      dist: chemin(t, [[-1, 21], [9, 16.6, l]]), fov: 36, lacet: chemin(t, [[-1, 27], [9, 17, l]]), tangage: 2, roulis: 2.5, dx: 0.6, dy: 0.12, flou: 0.05, haut: { dx: 0, dy: -0.2 },
    });
    k.bassin();
    k.ordinateur({ ...POSE, ecran: { prise: "pc-fiche", sec: caler(t, [[-1, 0.2], [3, 1.1], [5, 2.13], [9, 3.5]]) } });
    k.bulles({ n: 80, graine: 2 });
    k.titre(["Trop long ?"], { x: 110, y: 430, corps: 178, t0: 0, pas: 0.04, haut: { x: 80, y: 350, corps: 210 } });
    METRES.forEach(([de, m], i) => {
      const a = METRES[i + 1]?.[0] ?? 30;
      if (t >= de && t < a + 0.8) k.texte(m, { x: 110, y: 655, corps: 235, cale: 0, couleur: "#7ddcec", entree: { t: de + 0.6 * (i === 0), genre: "monte", pas: 0.02, duree: 0.9 }, sortie: { t: a - 0.15, genre: "monte", pas: 0.01, duree: 0.45 }, ombre: 0.35, haut: { x: 80, y: 610, corps: 265 } });
    });
  },
};
