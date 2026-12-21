/**
 * Les séances les plus vues : un compteur anonyme par séance, pour le tri « Les plus vues » et pour la
 * popularité qui entre dans « Recommandées » (src/selection.ts).
 *
 * Une ligne par séance, et rien d'autre : ni cookie, ni adresse IP, ni date de visite, rien qui dise qui a
 * ouvert quoi. Le navigateur ne compte une séance qu'une fois par jour (src/main.ts).
 *
 * La popularité s'efface avec le temps (demi-vie de 30 jours : une vue d'il y a un mois compte moitié moins
 * qu'une vue d'aujourd'hui), sans jamais réécrire les anciennes lignes : chaque vue ajoute un poids qui
 * double tous les 30 jours, et la lecture divise par le poids du moment.
 */
import { tables, type D1 } from "./modifs";

const DEMI_VIE = 30 * 24 * 3600 * 1000;
const ORIGINE = Date.UTC(2026, 0, 1);
const poids = (t: number) => 2 ** ((t - ORIGINE) / DEMI_VIE);

/** Les séances du site (Word, Internet, Instagram) ont un numéro jusqu'à 9 999 ; celles des entraîneurs, à partir de 100 001. */
export const ID_VUE = /^\d{1,6}$/;

/** Compte une vue ; faux si la séance n'existe pas (pour ne pas remplir la table de numéros inventés). */
export async function compterVue(db: D1, id: string): Promise<boolean> {
  await tables(db);
  const n = Number(id);
  if (n < 1 || (n > 9999 && n <= 100000)) return false;
  if (n > 100000 && !(await db.prepare("SELECT 1 AS ok FROM modifs WHERE cle = ?1").bind(`s:${n}`).first())) return false;
  await db
    .prepare("INSERT INTO vues (id, poids, total) VALUES (?1, ?2, 1) ON CONFLICT(id) DO UPDATE SET poids = poids + ?2, total = total + 1")
    .bind(String(n), poids(Date.now()))
    .run();
  return true;
}

/** La popularité de chaque séance vue : à peu près son nombre de vues du dernier mois et demi. */
export async function lirePopularite(db: D1): Promise<Record<string, number>> {
  await tables(db);
  const { results } = await db.prepare("SELECT id, poids FROM vues").all<{ id: string; poids: number }>();
  const maintenant = poids(Date.now());
  const res: Record<string, number> = {};
  for (const r of results) {
    const p = Math.round((r.poids / maintenant) * 100) / 100;
    if (p >= 0.01) res[r.id] = p;
  }
  return res;
}
