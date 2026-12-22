// La saison de la piscine, à la date de l'appareil (en France, hémisphère nord) : elle choisit le décor
// des plages, ce qui tombe du ciel et la couleur de l'eau (voir decor.ts et water.ts).
// Le visiteur ne choisit pas. Pour vérifier à toute date : ?saison=noel, hiver, printemps, ete, automne ou halloween.

import { ADRESSE } from "../adresse";

export type Saison = "noel" | "hiver" | "printemps" | "ete" | "automne" | "halloween";

export const SAISONS: readonly Saison[] = ["noel", "hiver", "printemps", "ete", "automne", "halloween"];

const FORCEE: Saison | null = SAISONS.find((s) => s === ADRESSE.get("saison")) ?? null;

export function saisonActuelle(date = new Date()): Saison {
  if (FORCEE) return FORCEE;
  const jour = (date.getMonth() + 1) * 100 + date.getDate(); // 25 décembre : 1225
  if (jour >= 1201 || jour <= 106) return "noel";
  if (jour < 301) return "hiver";
  if (jour < 601) return "printemps";
  if (jour < 901) return "ete";
  if (jour >= 1015 && jour <= 1102) return "halloween";
  return "automne";
}
