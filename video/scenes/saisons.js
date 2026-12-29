// Le même bassin aux six saisons, une par demi-mesure. Puis il est 18 h, et tout bascule dans la nuit.
import { chemin, caler, part, sortie, deux, expo } from "../moteur/maths.js";
const SAISONS = [["saison-ete", "L'été"], ["saison-automne", "L'automne"], ["saison-halloween", "Halloween"], ["saison-noel", "Noël"], ["saison-hiver", "L'hiver"], ["saison-printemps", "Le printemps"]];
export default {
  mesures: 5,
  passage: { genre: "eclair", duree: 1.6, avant: 0.6 },
  prises: [...SAISONS.map(([p]) => p), "pc-nuit"],
  musique: { partie: "coupe" },
  sons: [...SAISONS.map((_, i) => [i * 2, "impact", 0.75]), [11.4, "souffle", 0.9], [14, "cloche", 1], [14, "impact", 0.8], [15, "nuit", 0.8]],
  dessiner(k, t) {
    if (t < 11.9) {
      const i = Math.max(0, Math.min(5, Math.floor(t / 2))), u = t - i * 2, [prise, nom] = SAISONS[i], g = i % 2 ? 1 : -1;
      // on tombe sur le bassin, puis on glisse le long du bord où sont les décors
      const zoom = 1.62 + 0.8 * (1 - expo(part(u, -0.6, 1.3))) + (t < 0 ? 0 : u * 0.05);
      k.plein(prise, 0.15 + k.s(u) * 1.1, { zoom, cx: 0.5 + g * (0.5 - 0.5 / zoom - 0.004) , cy: 0.44 + u * 0.03, tour: g * (1 - expo(part(u, 0, 1.4))) * 5, lum: i === 2 ? 1.25 : 0.9, haut: { zoom: zoom * 0.78, cx: 0.5 + g * (0.5 - 0.5 / (zoom * 0.78) - 0.004) } });
      k.eclat(i * 2, 0.22, 0.7);
      k.texte(nom, { x: 960 - g * 130, y: 650, corps: nom.length > 9 ? 280 : 330, entree: { t: i * 2 - 0.05, genre: "frappe", pas: 0.02, duree: 0.75 }, ombre: 0.5, haut: { x: 540 - g * 80, y: 1040, corps: Math.min(400, 1920 / nom.length) } });
    } else {
      const pose = { pos: [0, -13, 0], rot: [0, chemin(t, [[11.9, -24], [16, -9, sortie], [24, 5, (x) => x]]), 0] }, soir = deux(part(t, 14, 17.5));
      k.lumiere("jour", { vers: "nuit", x: soir });
      k.camera({ pos: [0, 3, chemin(t, [[11.9, 74], [14, 60, sortie], [21, 41, deux]])], cible: [0, chemin(t, [[16, 1.6], [21, 0.2, deux]]), 0], fov: 34, flou: 0.1, haut: { pos: [0, 5, chemin(t, [[11.9, 74], [14, 62, sortie], [21, 48, deux]])], cible: [0, 4, 0] } });
      k.bassin();
      k.flotteurs({ pos: [0, 48, -120], glisse: t * 0.1 });
      k.ordinateur({ ...pose, ecran: { prise: "pc-nuit", sec: caler(t, [[12, 0.4], [14, 1.2], [21, 4.8], [26, 6.5]]), pointeur: false } });
      k.bulles({ n: 120, graine: 7 });
      if (t < 14) k.texte("17:59", { y: 330, corps: 300, entree: { t: 11.8, genre: "monte", pas: 0.03, duree: 1 }, ombre: 0.4, haut: { y: 560, corps: 400 } });
      else k.texte("18:00", { y: 330, corps: 300, ech: 1 + 0.16 * (1 - sortie(part(t, 14, 15.4))), ombre: 0.4, opacite: 1 - part(t, 15.7, 16.2), haut: { y: 560, corps: 400 } });
      k.eclat(14, 0.18, 0.6);
      k.titre(["Et la nuit tombe."], { x: 960, y: 245, corps: 200, cale: 0.5, t0: 16.2, pas: 0.03, haut: { lignes: ["Et la nuit", "tombe."], x: 540, y: 430, corps: 250 } });
    }
  },
};
