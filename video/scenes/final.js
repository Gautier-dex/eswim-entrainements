// Les trois écrans ensemble, puis l'adresse du site.
import { chemin, part, sortie, deux, ressort, lisse } from "../moteur/maths.js";
export default {
  mesures: 6,
  passage: { genre: "plongee", duree: 1.6, avant: 0.5 },
  prises: ["pc-nuit", "tel-bassin", "montre-fin"],
  musique: { partie: "final" },
  sons: [[0, "plouf", 0.9], [0, "impact", 0.8], [8, "souffle", 0.8], [9, "impact", 1], [11, "bulle", 0.7], [13, "bulle", 0.5], [20.4, "souffle", 0.6], [23.4, "croc", 1]],
  dessiner(k, t) {
    const l = (x) => x, f = k.flotter(1, 0.7), g = k.flotter(2, 0.7), h = k.flotter(5, 0.6), part2 = deux(part(t, 7.6, 10)), e = sortie(part(t, -0.8, 2.6), 4);
    k.trembler(9, 0.3);
    k.lumiere("nuit", { vers: "profond", x: 0.25 });
    k.camera({ pos: [chemin(t, [[-1, 26], [2.6, 15, sortie], [8.6, -13, l], [10.4, 0, deux]]), 4 - part2 * 2, chemin(t, [[-1, 46], [2.6, 58, sortie], [8, 55, l], [10, 62, deux], [24, 58, l]])], cible: [0, 1, 0], fov: 34, flou: 0.12, net: chemin(t, [[7.6, 50], [10, 24]]) });
    k.bassin({ rayons: 0.8 });
    k.flotteurs({ pos: [0, 44, -110], glisse: t * 0.1 });
    const v = k.vertical, bas = part2 * (v ? 95 : 62); // debout : l'ordinateur au-dessus, le téléphone et la montre devant, plus bas
    k.ordinateur({ pos: [f.pos[0], (v ? -4 : -9) - (1 - e) * 30 + f.pos[1] * 0.6 - bas, -6 - part2 * 12], rot: [f.rot[0] * 0.5, chemin(t, [[-1, 30], [2.6, 3, sortie], [8, -3, l]]), 0], ecran: { prise: "pc-nuit", sec: 5 + Math.max(0, k.s(t)) * 0.2, pointeur: false } });
    k.telephone({ pos: [(v ? 6.6 : 19.6) + (1 - e) * 26 + g.pos[0] + part2 * 22, (v ? -13.5 : -1.2) + g.pos[1], v ? 14 : 10], rot: [g.rot[0], -20 + g.rot[1] - part2 * 40, 5 + g.rot[2]], ech: 1.05, heure: "18:31", ecran: { prise: "tel-bassin", sec: 4.6 + Math.max(0, k.s(t)) * 0.2, pointeur: false } });
    k.montre({ pos: [(v ? -6 : -17.5) - (1 - e) * 26 + h.pos[0] - part2 * 22, (v ? -13 : -1) + h.pos[1], v ? 14 : 11], rot: [-6 + h.rot[0], 20 + h.rot[1] + part2 * 40, h.rot[2]], ech: 2.1, ecran: { prise: "montre-fin", sec: 2 + Math.max(0, k.s(t)) * 0.2, pointeur: false } });
    k.bulles({ n: 220, rafale: { t: 8.9, pos: [0, -4, 10], vitesse: 1.7 }, ech: 1.3 });
    k.bulles({ n: 130, graine: 8 });
    k.titre(["Ordi, téléphone, montre."], { x: 960, y: 185, corps: 150, cale: 0.5, t0: 1.6, t1: 7.4, pas: 0.025, haut: { lignes: ["Ordi, téléphone,", "montre."], x: 540, y: 340, corps: 165 } });
    const q = part(t, 8.9, 11);
    k.logo({ x: 960, y: 390, taille: 560 * ressort(q, 0.4) * (1 + 0.025 * k.temps_fort()), tour: (1 - sortie(q)) * 12, haut: { x: 540, y: 690, taille: 740 * ressort(q, 0.4) * (1 + 0.025 * k.temps_fort()) } });
    const b = sortie(part(t, 10.6, 12), 5);
    k.aplat({ x: 960, y: 800, l: 1130 * b, h: 172, coin: 86, couleur: "#7ddcec", opacite: b, haut: { x: 540, y: 1180, l: 940 * b, h: 164, coin: 82 } });
    k.texte("eswim.pages.dev", { x: 960, y: 839, corps: 112, police: "600 $px Lexend", couleur: "#04263a", entree: { t: 11, genre: "fondu", pas: 0.03, duree: 0.6 }, haut: { x: 540, y: 1214, corps: 96 } });
    k.titre(["Sans compte. Tu ouvres, tu nages."], { x: 960, y: 985, corps: 78, cale: 0.5, t0: 13, pas: 0.018, haut: { lignes: ["Sans compte.", "Tu ouvres, tu nages."], x: 540, y: 1400, corps: 108 } });
  },
};
