// Le film : la liste des scènes, dans l'ordre. Une scène = un fichier de video/scenes/.
// Pour en ajouter une : écrire scenes/<nom>.js, mettre son nom ici, puis « node video/rendre.mjs film ».
export const SCENES = (globalThis.process?.env?.ESWIM_SCENES?.split(",") ?? null) ?? ["ouverture", "logo", "ordinateur", "trouver", "lire", "creer", "telephone", "saisons", "liaison", "montre", "final", "noir"];

/** Charge les scènes et les met bout à bout. Les temps sont ceux de la musique : 4 par mesure, 150 à la minute. */
export async function deroule(seulement = null) {
  const scenes = [];
  let debut = 0;
  for (const nom of seulement ?? SCENES) {
    const { default: scene } = await import(`./scenes/${nom}.js`);
    // passage : comment on arrive dans la scène. `avant` : la part du passage jouée avant son premier temps.
    scenes.push({ nom, scene, debut, mesures: scene.mesures, passage: { genre: "coupe", duree: 2, avant: 0.5, ...scene.passage } });
    debut += scene.mesures * 4;
  }
  return { scenes, temps: debut, duree: debut * 0.4 };
}
