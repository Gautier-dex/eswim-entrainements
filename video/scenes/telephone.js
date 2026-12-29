// Le même site dans la poche : une séance en favori, puis le mode bassin, ligne après ligne.
import { chemin, caler, part, sortie, deux } from "../moteur/maths.js";
export default {
  mesures: 5,
  passage: { genre: "vague", duree: 2.4, avant: 0.45 },
  prises: ["tel-catalogue", "tel-bassin"],
  musique: { partie: "plein" },
  sons: [[0, "vague", 0.9], [2, "impact", 0.5], [6, "clic"], [9, "clic"], [9.1, "bulle", 0.7], [10, "souffle", 0.8], ...[12, 13, 14, 15, 16, 17].map((t) => [t, "coche", 0.9])],
  dessiner(k, t) {
    const f = k.flotter(3, 0.8), l = (x) => x, bassin = t > 10.75;
    k.lumiere("jour", { vers: "profond", x: 0.45 });
    const pose = {
      pos: [chemin(t, [[-1.5, 3], [2.5, 6.6, sortie], [10, 6.2, l], [11.8, 6.4]]) + f.pos[0] * 0.5, chemin(t, [[-1.5, -34], [2.5, 0, sortie]]) + f.pos[1] * 0.5, chemin(t, [[-1.5, -30], [2.5, 0, sortie], [5.4, 0], [8.4, 9.5], [9.8, 9.5], [11.8, 3.6, deux], [20, 5, l]])],
      rot: [f.rot[0] + chemin(t, [[-1.5, 30], [2.5, 0, sortie]]), chemin(t, [[-1.5, -400], [2.6, -20, sortie], [10, -8, l], [11.9, 342, deux], [20, 350, l]]) + f.rot[1], f.rot[2] + chemin(t, [[2, 5], [10, -3, l], [12, 4], [20, 1, l]])],
    };
    k.camera({ pos: [0, 0, 34], cible: [0, 0, 0], fov: 32, flou: 0.1, net: 28 });
    k.bassin();
    k.flotteurs({ pos: [0, 30, -90], glisse: t * 0.12 });
    k.telephone({ ...pose, ecran: bassin ? { prise: "tel-bassin", sec: caler(t, [[10.7, 0.3], [12, 1.0], [13, 1.8], [14, 2.48], [15, 3.17], [16, 3.85], [17, 4.53], [21, 6.1]]) } : { prise: "tel-catalogue", sec: caler(t, [[-1.5, 0], [1.5, 0.45], [6, 2.85], [9, 4.43], [11, 5.4]]) }, heure: bassin ? "18:12" : "17:42" });
    k.bulles({ n: 130, rafale: { t: -0.8, pos: [4, -14, 0], vitesse: 1.2 } });
    k.bulles({ n: 110, graine: 5, zone: [80, 60, 50] });
    k.titre(["Dans", "ta poche."], { x: 130, y: 500, corps: 230, t0: 1, t1: 4.8 });
    k.titre(["Garde", "tes préférées."], { x: 130, y: 500, corps: 178, t0: 5.4, t1: 9.7, pas: 0.03 });
    k.titre(["Au bord du bassin,", "coche tes lignes."], { x: 130, y: 420, corps: 142, t0: 11, t1: 30, ecart: 0.8, pas: 0.03 });
    k.titre(["Même sans réseau."], { x: 130, y: 740, corps: 112, t0: 15.4, pas: 0.03, couleur: "#7ddcec" });
  },
};
