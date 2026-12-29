// La montre donne un code, le téléphone le tape une fois : les favoris passent au poignet.
import { chemin, caler, part, sortie, deux } from "../moteur/maths.js";
export default {
  mesures: 5,
  passage: { genre: "vague", duree: 2.2, avant: 0.4 },
  prises: ["tel-montre", "montre-relier"],
  musique: { partie: "calme", montee: 8 },
  sons: [[0, "vague", 0.8], [0.4, "souffle", 0.4], [1.8, "impact", 0.8], [5, "clic", 0.7], ...Array.from({ length: 6 }, (_, i) => [6 + i * 0.36, "touche", 0.8]), [9, "clic", 0.9], [9.2, "bulle", 0.9], [10, "cloche", 0.9], [10, "plouf", 0.5], [13, "souffle", 0.5]],
  dessiner(k, t) {
    const f = k.flotter(6, 0.45), g = k.flotter(8, 0.45), l = (x) => x, seule = deux(part(t, 12, 14.6)), arrive = sortie(part(t, 3.9, 5.7), 4);
    k.lumiere("profond", { vers: "jour", x: 0.35 + 0.3 * part(t, 9.5, 10.5) });
    const tel = { pos: [-4.1 - (1 - arrive) * 13 - seule * 15 + f.pos[0] * 0.4, -1.4 + f.pos[1] * 0.4, 0.5 - seule * 4], rot: [f.rot[0], 13 + (1 - arrive) * 60 + seule * 40 + f.rot[1], -3 + f.rot[2]] };
    const montre = {
      pos: [chemin(t, [[4, 0], [6, 4.4, deux], [12, 4.4], [14.6, 3.6, deux]]) + g.pos[0] * 0.3, chemin(t, [[1.2, -14], [3.8, -4.4, sortie], [6, -1.5, deux], [12, -1.5], [14.6, 0.1, deux]]) + g.pos[1] * 0.3, chemin(t, [[1.2, 3], [6, 0.8], [12, 0.8], [14.6, 4.6, deux]])],
      rot: [chemin(t, [[1.2, -62], [4.5, -16, sortie], [6, -6], [20, -2, l]]) + g.rot[0], chemin(t, [[1.2, 70], [4.5, 0, sortie], [6, -13], [12, -8, l], [14.6, -19], [20, -11, l]]) + g.rot[1], chemin(t, [[1.2, -30], [4.5, 0, sortie]]) + g.rot[2]], ech: chemin(t, [[4, 1.42], [6, 1.16, deux], [12, 1.16], [14.6, 1.42, deux]]),
    };
    k.camera({ pos: [0, 0.4, chemin(t, [[0, 21], [6, 18, l], [9, 16.6, l], [12, 17.4], [20, 16.4, l]])], cible: [0, 0.1, 0], fov: 32, flou: 0.05 });
    k.bassin();
    k.flotteurs({ pos: [0, 26, -80], glisse: t * 0.12 });
    if (arrive > 0 && seule < 1) k.telephone({ ...tel, heure: "17:58", ecran: { prise: "tel-montre", sec: caler(t, [[3, 0.2], [5, 0.95], [5.8, 1.42], [8, 2.2], [9, 2.88], [10, 3.2], [15, 4.9]]) } });
    if (t > 1) k.montre({ ...montre, ecran: { prise: "montre-relier", sec: caler(t, [[1, 0.2], [9.9, 4.95], [12.9, 7.1], [21, 14]]) } });
    // les favoris passent de l'un à l'autre, dans un filet de bulles
    if (t > 9 && t < 13) for (let i = 0; i < 6; i++) k.bulles({ n: 26, graine: i * 31, rafale: { t: 9.1 + i * 0.12, pos: [-3.2 + i * 1.25, 0.2 - i * 0.2 + Math.sin(i / 5 * Math.PI) * 1.4, 2.6], vitesse: 0.11 }, ech: 0.32 });
    k.bulles({ n: 100, graine: 3, zone: [60, 40, 40], pos: [0, 0, -20] });
    if (t < 6) {
      k.titre(["Et maintenant,"], { x: 960, y: 420, corps: 190, cale: 0.5, t0: 0.1, t1: 3.5 });
      k.titre(["au poignet."], { x: 960, y: 640, corps: 290, cale: 0.5, t0: 1.8, t1: 3.6, genre: "monte", pas: 0.03 });
    }
    k.titre(["Un code à taper,", "une seule fois."], { x: 1070, y: 170, corps: 112, t0: 5.6, t1: 12, pas: 0.02, ecart: 0.6 });
    k.titre(["Tes favoris", "sont dessus."], { x: 130, y: 500, corps: 190, t0: 13.6, pas: 0.035 });
  },
};
