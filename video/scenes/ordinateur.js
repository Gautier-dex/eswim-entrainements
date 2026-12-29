// L'ordinateur plonge, s'ouvre sur le site, et la caméra entre dans l'écran.
import { chemin, caler, part, deux, expo, sortie, mix } from "../moteur/maths.js";
export default {
  mesures: 3,
  passage: { genre: "plongee", duree: 1.6, avant: 0.5 },
  prises: ["pc-accueil"],
  musique: { partie: "plein" },
  sons: [[0, "plouf", 1], [2, "souffle", 0.5], [3, "clic", 0.5], [4, "impact", 0.5], [9, "souffle", 0.8]],
  dessiner(k, t) {
    const f = k.flotter(1, 0.7), chute = expo(part(t, -1, 3)), ouvert = chemin(t, [[1, 0.02], [3.4, 1, sortie]]);
    const pose = { ouvert, pos: [f.pos[0], -8 + (1 - chute) * 34 + f.pos[1], f.pos[2]], rot: [f.rot[0] * 0.6 + (1 - chute) * 26, chemin(t, [[-1, -110], [4, 8, sortie], [9, 0, (x) => x]]) + f.rot[1] * 0.4, (1 - chute) * -16 + f.rot[2] * 0.6] };
    k.lumiere("jour", { vers: "profond", x: 0.4 });
    const fonce = deux(part(t, 7.6, 11.9), 3), p0 = [chemin(t, [[-1, 34], [4, 25, sortie], [10, -24]]), chemin(t, [[-1, 2], [4, 3], [10, 15]]), chemin(t, [[-1, 72], [4, 49, sortie], [10, 52]])], tour = chemin(t, [[0, 9], [5, 4], [10, -4]]);
    if (fonce <= 0) k.camera({ pos: p0, cible: [0, 2.6, 0], fov: 36, flou: 0.2, roulis: tour });
    else {
      // de la caméra libre vers une caméra collée à l'écran
      const e = k.ecranDe("ordinateur", pose).m, c = [e[12], e[13], e[14]], n = [e[8], e[9], e[10]], d = mix(40, k.selon(15.3, 12), fonce);
      const p1 = c.map((v, i) => v + n[i] * d);
      k.camera({ pos: mix(p0, p1, fonce), cible: mix([0, 2.6, 0], c, fonce), fov: mix(36, 62.4, fonce), roulis: mix(tour, 0, fonce) });
    }
    k.bassin();
    k.flotteurs({ pos: [0, 46, -110], glisse: -t * 0.1 });
    k.ordinateur({ ...pose, ecran: { prise: "pc-accueil", sec: caler(t, [[2.6, 0.6], [12, 3.85]]), lum: 1.04 * part(t, 2.1, 3) } });
    k.bulles({ n: 200, rafale: { t: 0.4, pos: [0, 2, 0], vitesse: 1.6 }, ech: 1.3 });
    k.bulles({ n: 110, graine: 9 });
    k.titre(["Elles sont toutes là."], { x: 960, y: 200, corps: 170, cale: 0.5, t0: 3.6, t1: 8.2, pas: 0.03, haut: { lignes: ["Elles sont", "toutes là."], x: 540, y: 390, corps: 232 } });
  },
};
