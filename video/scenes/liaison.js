// Sur le téléphone, on coche ses séances et leur longueur. La montre donne un code, à taper une fois : elles passent au poignet.
import { chemin, caler, part, sortie, deux } from "../moteur/maths.js";
export default {
  mesures: 7,
  passage: { genre: "vague", duree: 2.2, avant: 0.4 },
  prises: ["tel-montre", "montre-relier"],
  musique: { partie: "calme", montee: 14 },
  sons: [[0, "vague", 0.8], [0.4, "souffle", 0.4], [1.8, "impact", 0.8], [4, "souffle", 0.5], [6, "clic", 0.8], [8, "clic", 0.7], [10, "clic", 0.7], [10, "coche", 0.7], [11, "clic", 0.7], [12, "clic", 0.8], [12.6, "souffle", 0.5],
    ...Array.from({ length: 6 }, (_, i) => [14 + i * 0.36, "touche", 0.8]), [17, "clic", 0.9], [17.2, "bulle", 0.9], [18, "cloche", 0.9], [18, "plouf", 0.5], [21, "souffle", 0.5]],
  dessiner(k, t) {
    const f = k.flotter(6, 0.45), g = k.flotter(8, 0.45), l = (x) => x, seule = deux(part(t, 20, 22.6)), arrive = sortie(part(t, 3.9, 5.7), 4);
    k.lumiere("profond", { vers: "jour", x: 0.35 + 0.3 * part(t, 17.5, 18.5) });
    const tel = { pos: [chemin(t, [[5, -4.1], [12, -3.45, l], [14.4, -4.1, deux]]) - (1 - arrive) * 13 - seule * 15 + f.pos[0] * 0.4, chemin(t, [[5, -0.7], [12, -0.5, l], [14.4, -1.4, deux]]) + f.pos[1] * 0.4, 0.5 - seule * 4], rot: [f.rot[0], 13 + (1 - arrive) * 60 + seule * 40 + f.rot[1], -3 + f.rot[2]] };
    const montre = {
      pos: [chemin(t, [[4, 0], [6, 5.6, deux], [12, 5.6], [14.2, 4.4, deux], [20, 4.4], [22.6, 3.6, deux]]) + g.pos[0] * 0.3, chemin(t, [[1.2, -14], [3.8, -4.4, sortie], [4.2, -4.4], [6, -13, deux], [12.6, -13], [14.4, -1.5, deux], [20, -1.5], [22.6, 0.1, deux]]) + g.pos[1] * 0.3, chemin(t, [[1.2, 3], [6, 0.8], [20, 0.8], [22.6, 4.6, deux]])],
      rot: [chemin(t, [[1.2, -62], [4.5, -16, sortie], [12, -30], [14.2, -6, deux], [28, -2, l]]) + g.rot[0], chemin(t, [[1.2, 70], [4.5, 0, sortie], [6, 30, deux], [12, 40], [14.2, -13, deux], [20, -8, l], [22.6, -19], [28, -11, l]]) + g.rot[1], chemin(t, [[1.2, -30], [4.5, 0, sortie]]) + g.rot[2]], ech: chemin(t, [[4, 1.42], [6, 1.16, deux], [20, 1.16], [22.6, 1.42, deux]]),
    };
    if (k.vertical) { // debout : le téléphone en bas, la montre par-dessus, puis elle seule au milieu
      tel.pos[0] = chemin(t, [[5, 0], [12.6, 0], [14.4, -2.3, deux]]) - (1 - arrive) * 13 - seule * 15 + f.pos[0] * 0.4;
      tel.pos[1] = chemin(t, [[5, -4.6], [8, -5.1], [12, -5.3, l], [14.4, -5, deux]]) + f.pos[1] * 0.4;
      montre.pos[0] = chemin(t, [[4, 0], [6, 3.4, deux], [12.6, 3.4], [14.4, 2.65, deux], [20, 2.65], [22.6, 0, deux]]) + g.pos[0] * 0.3;
      montre.pos[1] = chemin(t, [[1.2, -20], [3.8, -5, sortie], [4.2, -5], [6, -20, deux], [12.6, -20], [14.4, 0.6, deux], [20, 0.6], [22.6, -2.2, deux]]) + g.pos[1] * 0.3;
      montre.pos[2] = chemin(t, [[1.2, 3], [6, 2.6], [20, 2.6], [22.6, 4.6, deux]]);
    }
    k.camera({ pos: [0, 0.4, chemin(t, [[0, 21], [6, 17, l], [12, 14.4, l], [14.4, 17, deux], [17, 16.6, l], [20, 17.4], [28, 16.4, l]])], cible: [0, 0.1, 0], fov: 32, flou: 0.05, haut: { pos: [0, 0.4, chemin(t, [[0, 23], [6, 21, l], [8, 17.6, deux], [12, 16.8, l], [14.4, 20.6, deux], [20, 20], [22.6, 20, deux], [28, 18.8, l]])] } });
    k.bassin();
    k.flotteurs({ pos: [0, 26, -80], glisse: t * 0.12 });
    if (arrive > 0 && seule < 1) k.telephone({ ...tel, heure: "17:58", ecran: { prise: "tel-montre", sec: caler(t, [[3, 0.2], [6, 0.95], [8, 2.18], [10, 3.22], [11, 4], [12, 5.08], [14, 5.6], [15.9, 6.31], [17, 7.02], [18, 7.3], [23, 9]]) } });
    if (t > 1) k.montre({ ...montre, ecran: { prise: "montre-relier", sec: caler(t, [[1, 0.2], [17.9, 4.95], [20.9, 7.1], [29, 14]]) } });
    // les favoris passent de l'un à l'autre, dans un filet de bulles
    if (t > 17 && t < 21) for (let i = 0; i < 6; i++) k.bulles({ n: 26, graine: i * 31, rafale: { t: 17.1 + i * 0.12, pos: [-3.2 + i * 1.25, 0.2 - i * 0.2 + Math.sin(i / 5 * Math.PI) * 1.4, 2.6], vitesse: 0.11 }, ech: 0.32 });
    k.bulles({ n: 100, graine: 3, zone: [60, 40, 40], pos: [0, 0, -20] });
    if (t < 6) {
      k.titre(["Et maintenant,"], { x: 960, y: 420, corps: 190, cale: 0.5, t0: 0.1, t1: 3.5, haut: { x: 540, y: 620, corps: 190 } });
      k.titre(["au poignet."], { x: 960, y: 640, corps: 290, cale: 0.5, t0: 1.8, t1: 3.6, genre: "monte", pas: 0.03, haut: { x: 540, y: 850, corps: 245 } });
    }
    k.titre(["Coche", "tes séances,"], { x: 1060, y: 380, corps: 170, t0: 6, t1: 12.4, pas: 0.03, haut: { x: 80, y: 310, corps: 172 } });
    k.titre(["choisis leur longueur."], { x: 1060, y: 680, corps: 98, t0: 9.6, t1: 12.3, pas: 0.02, couleur: "#7ddcec", haut: { x: 80, y: 605, corps: 108 } });
    k.titre(["Un code à taper,", "une seule fois."], { x: 1070, y: 170, corps: 112, t0: 13.6, t1: 20, pas: 0.02, ecart: 0.6, haut: { x: 80, y: 330, corps: 140 } });
    k.titre(["Tes favoris", "sont dessus."], { x: 130, y: 500, corps: 190, t0: 21.6, pas: 0.035, haut: { x: 80, y: 370, corps: 200 } });
  },
};
