// La séance au poignet : la couleur de chaque nage, le repos qui se vide, les pages, et le bravo de la fin.
import { chemin, caler, couleur, mix, part, sortie, deux, expo } from "../moteur/maths.js";
const NAGES = [[0, "#6ba6ff"], [3, "#2fd0c0"], [5, "#ffae4a"], [7, "#d5e7ee"]];
const PAGES = [[16.9, "Ton temps."], [18.9, "Tes longueurs."], [20.9, "Ton cœur."]];
export default {
  mesures: 8,
  passage: { genre: "fouet", duree: 1.4, avant: 0.5 },
  prises: ["montre-nage", "montre-repos", "montre-pages", "montre-fin"],
  musique: { partie: "plein" },
  sons: [[0, "souffle", 0.8], ...[3, 5, 7].flatMap((t) => [[t, "clic", 0.9], [t + 0.1, "impact", 0.55]]), [8, "souffle", 0.6], [9, "clic", 0.9], [9.1, "vidange", 0.9], [14.6, "bip", 0.8], ...[17, 19, 21].map((t) => [t, "souffle", 0.6]), [23.4, "souffle", 0.7], [25, "clic", 1], [25.1, "cloche", 1], [25.1, "plouf", 0.8]],
  dessiner(k, t) {
    const l = (x) => x, f = k.flotter(4, 0.5);
    let ecran, pose = { pos: f.pos.map((v) => v * 0.12), rot: [f.rot[0] * 0.8, f.rot[1] * 0.6, f.rot[2]] };
    if (t < 8) {
      // toute l'eau prend la couleur de la nage
      let i = NAGES.findLastIndex(([a]) => t >= a + 0.1); if (i < 0) i = 0;
      const c = mix(couleur(NAGES[Math.max(0, i - 1)][1]), couleur(NAGES[i][1]), sortie(part(t, NAGES[i][0] + 0.1, NAGES[i][0] + 1)));
      k.lumiere("profond", { teinte: c, force: 0.86 });
      k.viser("montre", pose, 0.5, 0.5, { dist: chemin(t, [[-1, 15], [3, 11.6, sortie], [8, 10.4, l]]), lacet: chemin(t, [[-1, 58], [2.6, 27, sortie], [8, 15, l]]), tangage: 9 - t * 0.6, roulis: chemin(t, [[-1, 14], [3, 5, sortie], [8, 2, l]]), dx: 0.44, fov: 34, flou: 0.05, haut: { dx: 0, dy: -0.2 } });
      ecran = { prise: "montre-nage", sec: caler(t, [[-1, 0], [3, 1.85], [5, 3.5], [7, 5.15], [9, 6.6]]) };
    } else if (t < 16) {
      k.lumiere("jour", { vers: "profond", x: part(t, 9, 14.6) });
      k.viser("montre", pose, 0.5, 0.5, { dist: chemin(t, [[8, 11], [9.6, 7.6, sortie], [15, 6.7, l], [16, 6.4, l]]), lacet: chemin(t, [[8, -34], [10, -13, sortie], [16, -4, l]]), tangage: chemin(t, [[8, -12], [16, 3, l]]), roulis: -3 + (t - 8) * 0.4, dx: -0.5, fov: 34, flou: 0.035, haut: { dist: chemin(t, [[8, 11], [9.6, 8, sortie], [16, 7, l]]), dx: 0, dy: -0.25 } });
      ecran = { prise: "montre-repos", sec: caler(t, [[8, 0.55], [9, 0.95], [9.4, 1.55], [14.6, 5.1], [17, 6.6]]), pointeur: t < 9.7 };
    } else if (t < 24) {
      const n = part(t, 17, 18) + part(t, 19, 20) + part(t, 21, 22), pas = Math.floor(n) + deux(n % 1);
      k.lumiere("profond", { vers: "jour", x: 0.3, teinte: "#ff4a5c", force: 0.8 * part(t, 20.9, 21.8) });
      k.viser("montre", pose, 0.5, 0.5, { dist: 9.6 - (t - 16) * 0.12, lacet: 30 - pas * 9, tangage: 14 - pas * 8, roulis: 4 - pas * 2.4, dx: 0.44, fov: 34, flou: 0.04, haut: { dx: 0, dy: -0.2 } });
      ecran = { prise: "montre-pages", sec: caler(t, [[16, 0.45], [17, 0.95], [19, 2.7], [21, 4.43], [24.5, 6.0]]), pointeur: t > 16.6 && (t - 16.6) % 2 < 0.75 };
    } else {
      k.lumiere("jour", { vers: "profond", x: 0.25 });
      k.trembler(25.1, 0.12);
      k.viser("montre", pose, 0.5, 0.5, { dist: chemin(t, [[24, 14], [25, 11.5, l], [27, 10.6, expo], [33, 12.6, l]]), lacet: chemin(t, [[24, 40], [27, -20, sortie], [33, -31, l]]), tangage: 6, roulis: chemin(t, [[24, 10], [27, -4, sortie]]), dx: -0.42, fov: 34, flou: 0.05, haut: { dx: 0, dy: -0.25 } });
      ecran = { prise: "montre-fin", sec: caler(t, [[24, 0.55], [25, 0.95], [33, 4.2]]), pointeur: t < 25.8 };
    }
    k.bassin({ sol: 24 });
    if (!k.vertical || t < 8 || t >= 24) k.flotteurs({ pos: [0, 22, -70], glisse: -t * 0.12 }); // debout, quand la caméra bascule, elle passerait sur les titres
    k.montre({ ...pose, ecran });
    if (t > 24) k.bulles({ n: 220, rafale: { t: 25.1, pos: [0, -2, -3], vitesse: 0.75 }, ech: 0.5 });
    k.bulles({ n: 120, graine: 12, zone: [40, 30, 26], pos: [0, 0, -8], ech: 0.4, vitesse: 0.5 });
    k.titre(["Chaque nage", "a sa couleur."], { x: 130, y: 500, corps: 172, t0: 0.6, t1: 6.9, pas: 0.035, haut: { x: 80, y: 370, corps: 185 } });
    k.titre(["Le repos", "se vide sous", "tes yeux."], { x: 1150, y: 430, corps: 156, t0: 9.2, t1: 15, pas: 0.03, haut: { lignes: ["Le repos se vide", "sous tes yeux."], x: 80, y: 340, corps: 150 } });
    PAGES.forEach(([a, m]) => t > a - 0.1 && t < a + 2.6 && k.titre([m], { x: 120, y: 590, corps: 150, t0: a, t1: a === 20.9 ? 23.1 : a + 1.4, pas: 0.015, haut: { x: 80, y: 430, corps: 180 } }));
    k.titre(["Et c'est", "bouclé."], { x: 1080, y: 470, corps: 215, t0: 25.6, pas: 0.035, haut: { x: 80, y: 370, corps: 250 } });
    k.titre(["Pour Galaxy Watch 4", "ou plus récente."], { x: 1084, y: 810, corps: 56, saut: 1.25, t0: 27.4, pas: 0.012, couleur: "#bfeaf2", police: "400 $px Lexend", ecart: 0.3, haut: { x: 84, y: 1655 } });
  },
};
