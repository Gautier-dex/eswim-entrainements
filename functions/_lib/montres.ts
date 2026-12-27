/**
 * Les montres reliées au site : la montre affiche un code, on le tape une fois sur le site, et les favoris de cet
 * appareil arrivent dessus. Ni compte, ni nom, ni adresse : une ligne par montre, avec les séances à y mettre.
 *
 * - La montre et l'appareil qui l'a reliée ont chacun un secret aléatoire ; la base n'en garde que l'empreinte.
 * - Un code sert une seule fois et vit 10 minutes. Dix codes faux en 15 minutes bloquent les essais (par adresse IP,
 *   effacée ensuite).
 * - Les séances reçues sont relues champ par champ : la montre n'affiche que ce qu'elle sait lire.
 * - Une montre jamais reliée s'efface après un jour, une montre qui ne vient plus après un an.
 */
import { aleatoire, bloque, rate, sha256 } from "./comptes";
import { tables, type D1 } from "./modifs";

const MINUTE = 60_000, JOUR = 24 * 60 * MINUTE;
const DUREE_CODE = 10 * MINUTE;
const CODES_FAUX = 10;
const MONTRES_NEUVES = 30;
/** Nombre de séances gardées sur une montre (même limite dans src/montre.ts). */
export const MAX_SEANCES = 30;

type Refus = { erreur: string; status: number };
interface Montre {
  jeton: string;
  code: string | null;
  expire: number;
  cle: string | null;
  version: number;
  vue: number;
}

const SECRET = /^[0-9a-f]{64}$/;
/** Le secret envoyé dans « Authorization: Bearer … », ou rien. */
export const secretDe = (r: Request) => {
  const s = (r.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  return SECRET.test(s) ? s : null;
};

// ---------- Côté montre ----------

async function montreDe(db: D1, jeton: string | null): Promise<Montre | null> {
  if (!jeton) return null;
  await tables(db);
  return db.prepare("SELECT jeton, code, expire, cle, version, vue FROM montres WHERE jeton = ?1").bind(await sha256(jeton)).first<Montre>();
}

async function codeLibre(db: D1) {
  for (;;) {
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    if (!(await db.prepare("SELECT 1 AS x FROM montres WHERE code = ?1").bind(code).first())) return code;
  }
}

/** Un nouveau code à taper sur le site, pour une montre neuve ou déjà connue. */
export async function donnerCode(db: D1, jeton: string | null, ip: string): Promise<{ jeton: string; code: string; secondes: number } | Refus> {
  await tables(db);
  const maintenant = Date.now();
  await db.batch([
    db.prepare("UPDATE montres SET code = NULL WHERE expire < ?1").bind(maintenant),
    db.prepare("DELETE FROM montres WHERE (cle IS NULL AND vue < ?1) OR vue < ?2").bind(maintenant - JOUR, maintenant - 365 * JOUR),
    db.prepare("DELETE FROM tentatives WHERE cle LIKE 'montre%' AND debut < ?1").bind(maintenant - JOUR),
  ]);
  const code = await codeLibre(db), secondes = DUREE_CODE / 1000;
  const connue = await montreDe(db, jeton);
  if (connue) {
    await db.prepare("UPDATE montres SET code = ?2, expire = ?3, vue = ?4 WHERE jeton = ?1").bind(connue.jeton, code, maintenant + DUREE_CODE, maintenant).run();
    return { jeton: jeton!, code, secondes };
  }
  const cle = [`montre-neuve:${ip}`];
  if (await bloque(db, cle, MONTRES_NEUVES)) return { erreur: "Trop de demandes. Réessaie dans un quart d'heure.", status: 429 };
  await rate(db, cle);
  const neuf = aleatoire(32);
  await db.prepare("INSERT INTO montres (jeton, code, expire, version, vue) VALUES (?1, ?2, ?3, 0, ?4)").bind(await sha256(neuf), code, maintenant + DUREE_CODE, maintenant).run();
  return { jeton: neuf, code, secondes };
}

/** Ce que la montre doit savoir : est-elle reliée, et ses séances si elles ont changé depuis `version`. */
export async function lireMontre(db: D1, jeton: string | null, version: number): Promise<{ reliee: boolean; attend: boolean; version: number; seances?: unknown } | null> {
  const m = await montreDe(db, jeton);
  if (!m) return null;
  if (Date.now() - m.vue > JOUR) await db.prepare("UPDATE montres SET vue = ?2 WHERE jeton = ?1").bind(m.jeton, Date.now()).run();
  // un code affiché n'a pas encore été tapé
  const attend = !!m.code && m.expire > Date.now();
  if (!m.cle) return { reliee: false, attend, version: m.version };
  if (m.version === version) return { reliee: true, attend, version };
  const r = await db.prepare("SELECT seances FROM montres WHERE jeton = ?1").bind(m.jeton).first<{ seances: string | null }>();
  return { reliee: true, attend, version: m.version, seances: JSON.parse(r?.seances ?? "[]") };
}

// ---------- Côté site ----------

/** Relie la montre qui affiche ce code, et y met les séances. L'appareil reçoit son secret, à garder pour la suite. */
export async function relier(db: D1, code: string, recu: unknown, ip: string): Promise<{ cle: string } | Refus> {
  await tables(db);
  const seances = relire(recu);
  if (!seances) return { erreur: "Ces séances ne peuvent pas aller sur la montre.", status: 400 };
  const cles = [`montre:${ip}`];
  const minutes = await bloque(db, cles, CODES_FAUX);
  if (minutes) return { erreur: `Trop d'essais. Réessaie dans ${minutes} min.`, status: 429 };
  const cle = aleatoire(32), maintenant = Date.now();
  const m = /^\d{6}$/.test(code) ? await db.prepare("SELECT jeton, version FROM montres WHERE code = ?1 AND expire > ?2").bind(code, maintenant).first<{ jeton: string; version: number }>() : null;
  if (!m) {
    await rate(db, cles);
    return { erreur: "Ce code n'est pas bon, ou il a changé. Regarde celui de la montre.", status: 404 };
  }
  await db
    .prepare("UPDATE montres SET code = NULL, expire = 0, cle = ?2, seances = ?3, version = ?4 WHERE jeton = ?1 AND code = ?5")
    .bind(m.jeton, await sha256(cle), JSON.stringify(seances), Math.max(maintenant, m.version + 1), code)
    .run();
  return { cle };
}

/** Remplace les séances de la montre ; faux si elle n'est plus reliée à cet appareil. */
export async function envoyer(db: D1, cle: string | null, recu: unknown): Promise<Refus | null> {
  const seances = relire(recu);
  if (!seances) return { erreur: "Ces séances ne peuvent pas aller sur la montre.", status: 400 };
  await tables(db);
  const m = cle && (await db.prepare("SELECT jeton, version FROM montres WHERE cle = ?1").bind(await sha256(cle)).first<{ jeton: string; version: number }>());
  if (!m) return { erreur: "Cette montre n'est plus reliée.", status: 404 };
  await db.prepare("UPDATE montres SET seances = ?2, version = ?3 WHERE jeton = ?1").bind(m.jeton, JSON.stringify(seances), Math.max(Date.now(), m.version + 1)).run();
  return null;
}

/** L'appareil se détache de la montre, qui garde ce qu'elle a déjà. */
export async function detacher(db: D1, cle: string | null) {
  if (!cle) return;
  await tables(db);
  await db.prepare("UPDATE montres SET cle = NULL, seances = NULL WHERE cle = ?1").bind(await sha256(cle)).run();
}

// ---------- Relecture des séances ----------

type Objet = Record<string, unknown>;
const NAGES = ["", "crawl", "dos", "brasse", "pap", "4n"];

/** Les séances, avec seulement les champs connus et des tailles raisonnables ; null si quelque chose ne va pas. */
function relire(recu: unknown): unknown[] | null {
  const mauvais = () => {
    throw new TypeError("séance illisible");
  };
  const objet = (x: unknown): Objet => (x && typeof x === "object" && !Array.isArray(x) ? (x as Objet) : mauvais());
  const texte = (x: unknown, max: number): string => (typeof x === "string" ? x.slice(0, max) : mauvais());
  const nombre = (x: unknown, max: number): number => (typeof x === "number" && x >= 0 && x <= max ? x : mauvais());
  const entier = (x: unknown, max: number): number => (Number.isInteger(x) ? nombre(x, max) : mauvais());
  const nage = (x: unknown): string => (NAGES.includes(x as string) ? (x as string) : mauvais());
  const liste = <T>(x: unknown, max: number, lire: (y: unknown) => T): T[] => (Array.isArray(x) && x.length <= max ? x.map(lire) : mauvais());
  try {
    return liste(recu, MAX_SEANCES, (x) => {
      const s = objet(x);
      if (!/^\d{1,6}(:2000|:1000)?$/.test(String(s.id))) mauvais();
      const blocs = liste(s.blocs, 60, (y) => {
        const b = objet(y);
        return {
          titre: texte(b.titre, 200),
          m: nombre(b.m, 100_000),
          lignes: liste(b.lignes, 200, (z) => ({ n: entier(objet(z).n, 9), t: texte(objet(z).t, 600) })),
        };
      });
      const etapes = liste(s.etapes, 800, (y) => {
        const e = objet(y);
        return {
          bloc: entier(e.bloc, Math.max(0, blocs.length - 1)),
          tour: entier(e.tour, 999),
          tours: entier(e.tours, 999),
          fois: Math.max(1, entier(e.fois, 999)),
          m: nombre(e.m, 100_000),
          nage: nage(e.nage),
          titre: texte(e.titre, 200),
          consigne: texte(e.consigne, 1500),
          parts: liste(e.parts, 60, (z) => ({ m: nombre(objet(z).m, 100_000), titre: texte(objet(z).titre, 300), nage: nage(objet(z).nage) })),
          repos: entier(e.repos, 3600),
          ...(e.apres === undefined ? {} : { apres: entier(e.apres, 3600) }),
        };
      });
      if (!blocs.length || !etapes.length) mauvais();
      return {
        id: String(s.id),
        titre: texte(s.titre, 200),
        m: entier(s.m, 100_000),
        duree: texte(s.duree, 30),
        materiel: texte(s.materiel, 200),
        nages: liste(s.nages, 8, (y) => (Array.isArray(y) ? [nage(y[0]), nombre(y[1], 100)] : mauvais())),
        blocs,
        etapes,
        // pour les montres Garmin (garmin.ts) ; une page ouverte avant leur arrivée ne l'envoie pas
        ...(s.parties === undefined ? {} : { parties: { 25: entier(objet(s.parties)[25], 99), 50: entier(objet(s.parties)[50], 99) } }),
      };
    });
  } catch {
    return null;
  }
}
