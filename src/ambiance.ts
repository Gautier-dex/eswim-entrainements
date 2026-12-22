// Jour ou nuit : le site passe tout seul en mode nuit de 18 h à 7 h, à l'heure de l'appareil.
// Le visiteur ne choisit pas. Pour vérifier l'un ou l'autre à toute heure : ?ambiance=nuit ou ?ambiance=jour.
// La même règle est posée dans index.html, avant l'affichage, pour éviter un flash de jour la nuit.

import { ADRESSE } from "./adresse";

export const DEBUT_NUIT = 18;
export const FIN_NUIT = 7;

export type Ambiance = "jour" | "nuit";

// lu une seule fois : les filtres réécrivent ensuite l'adresse de la page
const FORCEE: Ambiance | null = (() => {
  const v = ADRESSE.get("ambiance");
  return v === "nuit" || v === "jour" ? v : null;
})();

export function ambianceActuelle(date = new Date()): Ambiance {
  const h = date.getHours();
  return FORCEE ?? (h >= DEBUT_NUIT || h < FIN_NUIT ? "nuit" : "jour");
}

/** Pose l'ambiance sur la page, puis la revérifie chaque demi-minute et au retour sur l'onglet. */
export function suivreAmbiance(change: (a: Ambiance) => void): Ambiance {
  let actuelle = ambianceActuelle();
  document.documentElement.dataset.ambiance = actuelle;
  const verifier = () => {
    const a = ambianceActuelle();
    if (a === actuelle) return;
    actuelle = a;
    document.documentElement.dataset.ambiance = a;
    change(a);
  };
  window.setInterval(verifier, 30_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) verifier();
  });
  return actuelle;
}
