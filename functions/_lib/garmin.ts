/**
 * L'appli pour montres Garmin (montre-garmin/). La liaison est celle des autres montres (montres.ts) : un code tapé une fois,
 * puis les favoris suivent. Mais une montre Garmin a trop peu de mémoire pour les séances entières : elle reçoit une liste
 * légère, puis un seul entraînement à la fois, le même fichier que le bouton « Montre Garmin » du site (src/fit.ts).
 */
import type { SeanceMontre } from "../../src/derouler";
import { fichiersMontre, type Fichier } from "../../src/fit";
import type { D1 } from "./modifs";
import { lireMontre } from "./montres";

/** Une séance gardée pour la montre (src/montre.ts), et en combien d'entraînements elle tient selon le bassin. */
type Gardee = SeanceMontre & { parties?: { 25: number; 50: number } };

/** Est-elle reliée, et ses favoris s'ils ont changé ; null pour une montre inconnue. */
export async function listeGarmin(db: D1, jeton: string | null, version: number) {
  const r = await lireMontre(db, jeton, version);
  if (!r) return null;
  const seances = (r.seances as Gardee[] | undefined)?.map(({ id, titre, m, parties }) => ({ id, titre, m, parties: parties ?? { 25: 1, 50: 1 } }));
  // la version en texte : c'est un trop grand nombre pour la montre
  return { ...r, version: String(r.version), seances };
}

/** L'entraînement d'un favori, ou le numéro de l'erreur : 401 si la montre n'est pas reliée, 404 s'il n'y est pas. */
export async function fichierGarmin(db: D1, jeton: string | null, demande: URLSearchParams): Promise<Fichier | 401 | 404> {
  const r = await lireMontre(db, jeton, 0);
  if (!r?.reliee) return 401;
  const s = (r.seances as Gardee[] | undefined)?.find((x) => x.id === demande.get("id"));
  if (!s) return 404;
  return fichiersMontre(s, demande.get("bassin") === "50" ? 50 : 25)[Number(demande.get("partie") ?? 1) - 1] ?? 404;
}
