// On écrit sa propre séance : à chaque ligne, les mètres et les nages se comptent. Puis on la garde, ou on la propose.
import { chemin, caler, part, sortie, deux } from "../moteur/maths.js";
const POSE = { pos: [0, -8, 0], rot: [0, 0, 0] };
/** Le temps, le total affiché, puis la ligne qui vient d'être écrite : ses mètres et la couleur de sa nage. */
const LIGNES = [[8, "400 m", 400, "#4b8ff2"], [10, "800 m", 400, "#e0589c"], [12, "1\u202f000 m", 200, "#1fb8aa"]];
export default {
  mesures: 6,
  passage: { genre: "fouet", duree: 1.4, avant: 0.5 },
  prises: ["pc-creer"],
  musique: { partie: "plein" },
  sons: [
    [0, "souffle", 0.7], [2, "clic"], [2.1, "bulle", 0.7], [3, "clic", 0.6], ...Array.from({ length: 8 }, (_, i) => [3.2 + i * 0.2, "touche", 0.45]), [5.2, "souffle", 0.5],
    ...LIGNES.flatMap(([t]) => [[t - 1.35, "clic", 0.5], ...Array.from({ length: 6 }, (_, i) => [t - 1.1 + i * 0.18, "touche", 0.5]), [t, "impact", 0.45], [t, "coche", 0.7]]),
    [14, "clic"], [14.1, "bulle", 0.8], [15, "souffle", 0.6], [18, "clic"], [20, "clic"], [20.1, "cloche", 0.7],
  ],
  dessiner(k, t) {
    const l = (x) => x, x = deux(part(t, 13, 16));
    k.lumiere("profond", { vers: "jour", x: 0.6 + 0.2 * part(t, 14, 17) });
    // le bouton, puis la feuille qui se remplit, puis la séance rangée
    if (t < 5) k.viser("ordinateur", POSE, chemin(t, [[-1, 0.64], [2, 0.7, l], [4.4, 0.5, deux]]), chemin(t, [[-1, 0.2], [2, 0.17, l], [4.4, 0.24, deux]]), {
      dist: chemin(t, [[-1, 24], [2, 17.5, l], [4.4, 18, deux]]), fov: 36, lacet: chemin(t, [[-1, -24], [5, -15, l]]), tangage: 7, roulis: -2.5, dx: chemin(t, [[2, -0.46], [4.4, -0.53, deux]]), dy: -0.12, flou: 0.05, haut: { dx: 0, dy: -0.25 },
    });
    else k.viser("ordinateur", POSE, chemin(t, [[13, 0.5], [16, 0.42, deux], [17.4, 0.42], [18.8, 0.5, deux], [19.6, 0.5], [21, 0.42, deux]]), chemin(t, [[5, 0.24], [7, 0.4, deux], [13, 0.47, l], [16, 0.24, deux], [17.4, 0.24], [18.8, 0.44, deux], [19.6, 0.44], [21, 0.24, deux]]) + k.selon(0, 0.02 * part(t, 9, 12) * (1 - x) + chemin(t, [[17.4, 0], [18.8, 0.07, deux], [19.6, 0.07], [21, 0, deux]])), {
      dist: chemin(t, [[5, 18], [7, 18.6, deux], [13, 17.8, l], [16, 14.2, deux], [25, 12.8, l]]), fov: 36, lacet: chemin(t, [[5, -15], [7, -11, deux], [13, -14, l], [16, 14, deux], [25, 8, l]]), tangage: 7 - 4 * x, roulis: -2.5 + 5 * x,
      dx: chemin(t, [[5, -0.53], [7, -0.47, deux]]) + 0.94 * x, dy: -0.12 + 0.08 * x, flou: 0.05, haut: { dist: chemin(t, [[5, 18], [7, 21, deux], [13, 20.6, l], [16, 14.6, deux], [25, 13.4, l]]), dx: 0.05 * (1 - x) * part(t, 5, 7), dy: -0.25 - 0.31 * deux(part(t, 5, 7)) + 0.15 * x },
    });
    k.bassin();
    k.flotteurs({ pos: [0, 46, -110], glisse: t * 0.1 });
    k.ordinateur({ ...POSE, ecran: { prise: "pc-creer", sec: caler(t, [[-1, 0.1], [2, 0.9], [3, 1.78], [5, 2.6], [6.6, 3.82], [8, 4.7], [8.6, 5.2], [10, 6.03], [10.6, 6.53], [12, 7.32], [14, 8.32], [16, 9.3], [18, 10], [20, 11.08], [24, 12.7]]) } });
    k.bulles({ n: 90, graine: 14 });
    k.titre(["Écris", "la tienne."], { x: 1210, y: 470, corps: 190, t0: 0.8, t1: 5.4, pas: 0.035, ombre: 0.6, haut: { x: 80, y: 380, corps: 220 } });
    k.titre(["Les mètres", "se comptent", "tout seuls."], { x: 1130, y: 230, corps: 104, t0: 6, t1: 13, pas: 0.02, ecart: 0.35, ombre: 0.7, haut: { lignes: ["Les mètres se", "comptent tout seuls."], x: 80, y: 290, corps: 112 } });
    LIGNES.forEach(([de, total], i) => {
      const a = LIGNES[i + 1]?.[0] ?? 13.4;
      if (t >= de && t < a + 0.8) k.texte(total, { x: 1130, y: 670, corps: 235, cale: 0, couleur: "#7ddcec", entree: { t: de, genre: "monte", pas: 0.02, duree: 0.9 }, sortie: { t: a - 0.15, genre: "monte", pas: 0.01, duree: 0.45 }, ombre: 0.6, haut: { x: 80, y: 620, corps: 215 } });
    });
    // les nages, comme sur le site : chaque ligne écrite allonge la barre
    const gauche = k.selon(1130, 80), large = LIGNES.map(([de, , m]) => k.selon(620, 904) * (m / 1000) * sortie(part(t, de, de + 0.9), 4)), voit = 1 - part(t, 13, 13.7);
    LIGNES.forEach(([, , , couleur], i) => k.aplat({ x: gauche + large.slice(0, i).reduce((s, v) => s + v + 8, 0) + large[i] / 2, y: 755, l: large[i], h: 26, coin: 8, couleur, opacite: voit, haut: { y: 690 } }));
    k.titre(["Garde-la", "pour toi,"], { x: 120, y: 330, corps: 178, t0: 14.9, pas: 0.03, ombre: 0.6, haut: { lignes: ["Garde-la pour toi,"], x: 80, y: 330, corps: 145 } });
    k.titre(["ou propose-la", "aux coachs."], { x: 120, y: 720, corps: 128, t0: 17.6, pas: 0.03, couleur: "#7ddcec", ombre: 0.6, haut: { x: 80, y: 485, corps: 145 } });
  },
};
