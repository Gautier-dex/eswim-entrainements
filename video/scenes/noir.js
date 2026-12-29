// La mâchoire se referme sur le noir : le temps que la musique s'éteigne.
export default {
  mesures: 1,
  passage: { genre: "machoire", duree: 4, avant: 0.62 },
  musique: { partie: "fin" },
  dessiner(k) { k.noir(0); },
};
