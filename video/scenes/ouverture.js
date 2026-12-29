// Le bassin vu du dessus. « Ce soir, tu nages quoi ? » Puis le requin du club arrive, et croque.
import { chemin, caler, sortie, expo } from "../moteur/maths.js";
export default {
  mesures: 5,
  prises: ["requin"],
  musique: { partie: "calme", montee: 8 },
  sons: [[0, "plouf", 0.5], [2, "souffle", 0.5], [4, "impact", 0.8], [8, "souffle", 0.6], [10, "coeur"], [12, "coeur"], [13, "coeur"], [14, "coeur"], [15, "coeur"], [15.8, "croc", 1]],
  dessiner(k, t) {
    if (t < 8) {
      const zoom = chemin(t, [[0, 3.4], [4, 3.0, (x) => x], [6.2, 1.12, expo], [8, 1.06, (x) => x]]);
      k.plein("requin", caler(t, [[0, 0.1], [8, 2.4]]), { zoom, cx: chemin(t, [[0, 0.3], [4, 0.33, (x) => x], [6.2, 0.5, expo]]), cy: chemin(t, [[0, 0.42], [4, 0.44, (x) => x], [6.2, 0.5, expo]]), lum: chemin(t, [[0, 0], [2, 0.8], [4, 0.75], [8, 0.7]]),
        haut: { zoom: chemin(t, [[0, 2.7], [4, 2.45, (x) => x], [6.2, 1.08, expo], [8, 1.04, (x) => x]]), cx: chemin(t, [[0, 0.42], [4, 0.47, (x) => x], [6.2, 0.5, expo]]), cy: 0.5 } });
      k.titre(["Ce soir,"], { x: 960, y: 610, corps: 230, cale: 0.5, t0: 1.6, t1: 3.7, haut: { x: 540, y: 1150, corps: 270 } });
      k.titre(["tu nages quoi ?"], { x: 960, y: 640, corps: 290, cale: 0.5, t0: 4, t1: 7.4, genre: "frappe", pas: 0.04, haut: { lignes: ["tu nages", "quoi ?"], x: 540, y: 930, corps: 310, ecart: 0.35, saut: 0.95 } });
      k.eclat(4, 0.35);
    } else {
      k.trembler(15.9, 0.9);
      const z = chemin(t, [[8, 1.5], [14, 2.1, (x) => x], [16.2, 3, sortie], [20, 3.3, (x) => x]]); // debout, le requin arrive par le haut et croque vers la gauche
      const zoom = chemin(t, [[8, 1.75], [14, 2.05, (x) => x], [16.2, 2.75, sortie], [20, 3.1, (x) => x]]);
      k.plein("requin", caler(t, [[8, 2.55], [15.9, 5.15], [22, 5.95]]), { zoom, cx: chemin(t, [[8, 0.47], [12, 0.54, (x) => x], [16, 0.68, (x) => x], [20, 0.7]]), cy: 0.5 / zoom, lum: chemin(t, [[8, 0.8], [15, 0.72], [16, 1]]),
        haut: { zoom: z, cx: chemin(t, [[8, 0.65], [12, 0.6, (x) => x], [15.9, 0.37, (x) => x], [20, 0.27, (x) => x]]), cy: Math.max(0.5 / z, 0.22) } });
      k.eclat(15.9, 0.3, 1);
    }
  },
};
