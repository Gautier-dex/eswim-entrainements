// Le requin du club, et le nombre de séances qui grimpe.
import { ressort, part, sortie, deux, lisse } from "../moteur/maths.js";
const SEANCES = 1032; // le nombre affiché par le site
const nombre = (n) => String(n).replace(/(\d)(?=(\d{3})$)/, "$1\u202f");
export default {
  mesures: 3,
  passage: { genre: "machoire", duree: 3.4, avant: 0.56 },
  musique: { partie: "depart" },
  sons: [[0, "impact", 1], [0, "plouf", 0.8], [2.6, "souffle", 0.6], [2.6, "compteur", 0.6], [4, "impact", 0.8], [8, "impact", 0.5]],
  dessiner(k, t) {
    k.trembler(4, 0.4);
    k.lumiere("profond", { vers: "jour", x: lisse(part(t, 0, 6)) * 0.35 });
    k.camera({ pos: [Math.sin(t * 0.18) * 9, 4 - t * 0.3, 62 - t * 2.6], cible: [0, 6, -30], fov: 42, roulis: -5 + t * 0.7 });
    k.bassin({ rayons: 1.3 });
    k.flotteurs({ pos: [0, 40, -120], glisse: t * 0.12 });
    k.bulles({ n: 260, rafale: { t: -0.6, pos: [0, -6, 0], vitesse: 1.9 }, ech: 1.5 });
    k.bulles({ n: 120, graine: 4 });
    const q = part(t, 0.1, 2.2), monte = deux(part(t, 2.3, 3.6));
    k.logo({ x: 960, y: 500 - monte * 170, taille: (780 - monte * 280) * ressort(q, 0.4) * (1 + t * 0.006 + 0.035 * k.temps_fort()), tour: (1 - sortie(q)) * -14, haut: { x: 540, y: 900 - monte * 250, taille: (900 - monte * 200) * ressort(q, 0.4) * (1 + t * 0.006 + 0.035 * k.temps_fort()) } });
    const n = Math.round(SEANCES * sortie(part(t, 2.6, 4), 3));
    k.texte(nombre(n), { y: 830, corps: 300, opacite: part(t, 2.5, 2.9), ech: 1 + 0.14 * (1 - sortie(part(t, 4, 5.4))) * (t > 4) + 0.02 * k.temps_fort() * (t > 5.9), ombre: 0.4, haut: { y: 1290, corps: 400 } });
    k.titre(["séances de natation"], { x: 960, y: 945, corps: 104, cale: 0.5, t0: 3.9, t1: 7.6, pas: 0.015, haut: { x: 540, y: 1430, corps: 118 } });
    k.titre(["de 1\u202f000 à 8\u202f800 mètres"], { x: 960, y: 945, corps: 104, cale: 0.5, t0: 8, pas: 0.015, haut: { x: 540, y: 1430, corps: 108 } });
  },
};
