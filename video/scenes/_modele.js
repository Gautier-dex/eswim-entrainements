// Un modèle à copier : l'ordinateur montre une prise, la caméra s'approche, un titre explique.
// 1. copier ce fichier en « ma-scene.js »   2. mettre "ma-scene" dans la liste de film.js   3. node video/rendre.mjs image ma-scene 1 4 7
import { chemin, caler, sortie } from "../moteur/maths.js";
const POSE = { pos: [0, -8, 0], rot: [0, 0, 0] };
export default {
  mesures: 3, // la durée : 1 mesure = 4 temps = 1,6 s
  passage: { genre: "vague", duree: 2.2, avant: 0.45 }, // comment on arrive ici ; « avant » : la part jouée pendant la scène d'avant
  prises: ["pc-categories"], // les dossiers de sortie/prises/ dont la scène a besoin
  musique: { partie: "plein" },
  sons: [[0, "vague", 0.8], [4, "clic"]], // [temps, nom dans son/bruitages.js, volume]
  dessiner(k, t) {
    // t : les temps depuis le début de la scène. Il peut être négatif, ou dépasser la fin, pendant les passages.
    k.lumiere("profond", { vers: "jour", x: 0.6 });
    // viser : le point (0,4 ; 0,4) de l'écran, de plus en plus près. dx pousse l'ordinateur vers la droite : la gauche reste libre pour le titre
    // haut : le cadrage du film debout (« --vertical »), titre en haut et appareil dessous
    k.viser("ordinateur", POSE, 0.4, 0.4, { dist: chemin(t, [[-1, 44], [3, 31, sortie], [12, 28]]), fov: 36, lacet: 24 - t * 1.2, tangage: 4, roulis: 2.5, dx: 0.56, flou: 0.05, haut: { dist: chemin(t, [[-1, 32], [3, 24, sortie], [12, 22]]), dx: 0, dy: -0.3 } });
    k.bassin();
    k.ordinateur({ ...POSE, ecran: { prise: "pc-categories", sec: caler(t, [[-1, 0], [4, 0.75], [12, 4]]) } }); // le premier clic, à 0,75 s de la prise, tombe sur le temps 4
    k.bulles({ n: 90 });
    k.titre(["Ma nouvelle", "fonctionnalité."], { x: 110, y: 470, corps: 140, t0: 1, t1: 11, haut: { x: 80, y: 340, corps: 160 } });
  },
};
