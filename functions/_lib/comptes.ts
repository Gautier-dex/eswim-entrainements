/**
 * Comptes des entraîneurs, créés par l'administrateur.
 *
 * - L'administrateur n'est pas dans la base : son identifiant et son mot de passe sont deux réglages
 *   du projet Cloudflare Pages (ADMIN_IDENTIFIANT, ADMIN_MOT_DE_PASSE). Lui seul crée et supprime des comptes.
 * - Un mot de passe n'est jamais gardé : seulement son empreinte PBKDF2-SHA256 (100 000 tours, sel aléatoire).
 * - Une connexion réussie donne un jeton aléatoire dans un cookie HttpOnly ; la base n'en garde que l'empreinte.
 * - Cinq essais ratés en 15 minutes (par identifiant ou par adresse IP) bloquent la connexion 15 minutes.
 */
import { tables, type D1, type Env } from "./modifs";

export interface Compte {
  identifiant: string;
  nom: string;
  admin: boolean;
  /** date de création du compte (absente pour l'administrateur) */
  cree?: string;
  /** photo de profil facultative (data URL) */
  photo?: string;
}

/** Le nom affiché de l'administrateur : celui qu'il a choisi, sinon son identifiant. */
async function nomAdmin(db: D1, env: Env) {
  const r = await db.prepare("SELECT valeur FROM reglages WHERE cle = 'nom_admin'").first<{ valeur: string }>();
  return r?.valeur || env.ADMIN_IDENTIFIANT!.trim();
}

/** Change le nom affiché du compte connecté (pas son identifiant). */
export async function changerNom(db: D1, compte: Compte, nom: string) {
  await tables(db);
  nom = nom.replace(/\s+/g, " ").trim();
  if (!nom) return "Donne un nom.";
  if (nom.length > 60) return "60 caractères au maximum.";
  if (compte.admin)
    await db.prepare("INSERT INTO reglages (cle, valeur) VALUES ('nom_admin', ?1) ON CONFLICT(cle) DO UPDATE SET valeur = ?1").bind(nom).run();
  else await db.prepare("UPDATE comptes SET nom = ?2 WHERE identifiant = ?1").bind(compte.identifiant, nom).run();
  return null;
}

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const aleatoire = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));

/** Comparaison qui prend toujours le même temps, pour ne rien révéler sur le mot de passe. */
function egaux(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

async function empreinte(motDePasse: string, sel: string) {
  const cle = await crypto.subtle.importKey("raw", enc.encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  // 100 000 tours : le maximum accepté par Cloudflare Workers
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sel), iterations: 100_000 }, cle, 256);
  return hex(bits);
}

export const sha256 = async (t: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));

export const IDENTIFIANT = /^[a-z0-9._-]{2,40}$/;
/** Nombre maximal de comptes d'entraîneurs (l'administrateur n'est pas compté). */
export const MAX_COMPTES = 10;
export const normaliser = (s: unknown) => String(s ?? "").trim().toLowerCase();

export function verifierMotDePasse(m: unknown): string | null {
  if (typeof m !== "string" || m.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  if (m.length > 200) return "Mot de passe trop long.";
  return null;
}

// ---------- Essais ratés ----------

const FENETRE = 15 * 60_000;
const ESSAIS = 5;

/** Minutes à attendre quand une de ces clés a déjà trop d'essais ratés, sinon 0. */
export async function bloque(db: D1, cles: string[], essais = ESSAIS) {
  const now = Date.now();
  for (const cle of cles) {
    const t = await db.prepare("SELECT n, debut FROM tentatives WHERE cle = ?1").bind(cle).first<{ n: number; debut: number }>();
    if (t && now - t.debut < FENETRE && t.n >= essais) return Math.ceil((t.debut + FENETRE - now) / 60_000);
  }
  return 0;
}

export async function rate(db: D1, cles: string[]) {
  const now = Date.now();
  for (const cle of cles)
    await db
      .prepare(
        `INSERT INTO tentatives (cle, n, debut) VALUES (?1, 1, ?2)
         ON CONFLICT(cle) DO UPDATE SET n = CASE WHEN ?2 - debut > ?3 THEN 1 ELSE n + 1 END,
                                         debut = CASE WHEN ?2 - debut > ?3 THEN ?2 ELSE debut END`,
      )
      .bind(cle, now, FENETRE)
      .run();
}

// ---------- Connexion et sessions ----------

export const COOKIE = "eswim_session";
const DUREE = 30 * 24 * 3600; // 30 jours

export function cookieSession(jeton: string, secure: boolean) {
  return `${COOKIE}=${jeton}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${DUREE}${secure ? "; Secure" : ""}`;
}
export function cookieEfface(secure: boolean) {
  return `${COOKIE}=; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}

/** Vérifie identifiant et mot de passe ; renvoie un jeton de session, ou un message d'erreur. */
export async function connecter(
  db: D1,
  env: Env,
  identifiant: string,
  motDePasse: string,
  ip: string,
): Promise<{ jeton: string; compte: Compte } | { erreur: string; status: number }> {
  await tables(db);
  const cles = [`id:${identifiant}`, `ip:${ip}`];
  const minutes = await bloque(db, cles);
  if (minutes) return { erreur: `Trop d'essais. Réessaie dans ${minutes} min.`, status: 429 };

  let compte: Compte | null = null;
  const adminId = normaliser(env.ADMIN_IDENTIFIANT);
  if (adminId && env.ADMIN_MOT_DE_PASSE && identifiant === adminId) {
    if (egaux(motDePasse, env.ADMIN_MOT_DE_PASSE)) compte = { identifiant, nom: await nomAdmin(db, env), admin: true };
  } else {
    const r = await db
      .prepare("SELECT identifiant, nom, empreinte, sel, cree FROM comptes WHERE identifiant = ?1")
      .bind(identifiant)
      .first<{ identifiant: string; nom: string; empreinte: string; sel: string; cree: string }>();
    // même calcul quand le compte n'existe pas : le temps de réponse ne dit pas si l'identifiant existe
    const calcul = await empreinte(motDePasse, r?.sel ?? "sel-factice");
    if (r && egaux(calcul, r.empreinte)) compte = { identifiant: r.identifiant, nom: r.nom, admin: false, cree: r.cree };
  }
  if (!compte) {
    await rate(db, cles);
    return { erreur: "Identifiant ou mot de passe incorrect.", status: 401 };
  }
  await db.prepare("DELETE FROM tentatives WHERE cle = ?1").bind(cles[0]).run();
  const jeton = aleatoire(32);
  await db
    .prepare("INSERT INTO sessions (jeton, identifiant, expire) VALUES (?1, ?2, ?3)")
    .bind(await sha256(jeton), identifiant, Date.now() + DUREE * 1000)
    .run();
  // un peu de ménage : les sessions expirées
  await db.prepare("DELETE FROM sessions WHERE expire < ?1").bind(Date.now()).run();
  return { jeton, compte };
}

/** Le compte connecté, d'après le cookie de la requête. */
export async function compteConnecte(db: D1, env: Env, request: Request): Promise<Compte | null> {
  const jeton = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`))?.[1];
  if (!jeton) return null;
  await tables(db);
  const s = await db
    .prepare("SELECT identifiant, expire FROM sessions WHERE jeton = ?1")
    .bind(await sha256(jeton))
    .first<{ identifiant: string; expire: number }>();
  if (!s || s.expire < Date.now()) return null;
  const adminId = normaliser(env.ADMIN_IDENTIFIANT);
  if (adminId && s.identifiant === adminId) return { identifiant: adminId, nom: await nomAdmin(db, env), admin: true };
  const c = await db
    .prepare("SELECT identifiant, nom, cree FROM comptes WHERE identifiant = ?1")
    .bind(s.identifiant)
    .first<{ identifiant: string; nom: string; cree: string }>();
  return c ? { ...c, admin: false } : null;
}

export async function deconnecter(db: D1, request: Request) {
  const jeton = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`))?.[1];
  if (jeton) await db.prepare("DELETE FROM sessions WHERE jeton = ?1").bind(await sha256(jeton)).run();
}

// ---------- Gestion des comptes (administrateur) ----------

export async function listerComptes(db: D1) {
  await tables(db);
  const { results } = await db
    .prepare("SELECT c.identifiant, c.nom, c.cree, p.image AS photo FROM comptes c LEFT JOIN photos p ON p.identifiant = c.identifiant ORDER BY c.nom")
    .all<{ identifiant: string; nom: string; cree: string; photo: string | null }>();
  return results.map(({ photo, ...c }) => (photo ? { ...c, photo } : c));
}

/** Une photo acceptée : une petite image (déjà carrée et réduite par le navigateur). */
const PHOTO = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/;
const PHOTO_MAX = 150_000; // caractères, soit ~110 Ko d'image : largement assez pour 256 × 256

export async function changerPhoto(db: D1, identifiant: string, image: string | null) {
  await tables(db);
  if (image === null) {
    await db.prepare("DELETE FROM photos WHERE identifiant = ?1").bind(identifiant).run();
    return null;
  }
  if (!PHOTO.test(image)) return "Image non reconnue : choisis une photo JPEG, PNG ou WebP.";
  if (image.length > PHOTO_MAX) return "Photo trop lourde.";
  await db
    .prepare("INSERT INTO photos (identifiant, image) VALUES (?1, ?2) ON CONFLICT(identifiant) DO UPDATE SET image = ?2")
    .bind(identifiant, image)
    .run();
  return null;
}

async function photoDe(db: D1, identifiant: string) {
  const r = await db.prepare("SELECT image FROM photos WHERE identifiant = ?1").bind(identifiant).first<{ image: string }>();
  return r?.image;
}

/** Le compte, avec sa photo s'il en a une (pour /moi et la connexion). */
export async function avecPhoto(db: D1, c: Compte): Promise<Compte> {
  const photo = await photoDe(db, c.identifiant);
  return photo ? { ...c, photo } : c;
}

export async function creerCompte(db: D1, env: Env, identifiant: string, nom: string, motDePasse: string) {
  await tables(db);
  if (!IDENTIFIANT.test(identifiant)) return "Identifiant : 2 à 40 lettres sans accent, chiffres, point, tiret ou tiret bas.";
  if (identifiant === normaliser(env.ADMIN_IDENTIFIANT)) return "Cet identifiant est celui de l'administrateur.";
  if (!nom) return "Donne le nom de l'entraîneur.";
  const erreur = verifierMotDePasse(motDePasse);
  if (erreur) return erreur;
  const existe = await db.prepare("SELECT 1 AS x FROM comptes WHERE identifiant = ?1").bind(identifiant).first();
  if (existe) return "Cet identifiant existe déjà.";
  const total = await db.prepare("SELECT COUNT(*) AS n FROM comptes").first<{ n: number }>();
  if ((total?.n ?? 0) >= MAX_COMPTES)
    return `${MAX_COMPTES} comptes au maximum : supprime un compte avant d'en créer un autre.`;
  const sel = aleatoire(16);
  await db
    .prepare("INSERT INTO comptes (identifiant, nom, empreinte, sel, cree) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(identifiant, nom.slice(0, 80), await empreinte(motDePasse, sel), sel, new Date().toISOString())
    .run();
  return null;
}

export async function changerMotDePasse(db: D1, identifiant: string, motDePasse: string) {
  await tables(db);
  const erreur = verifierMotDePasse(motDePasse);
  if (erreur) return erreur;
  const sel = aleatoire(16);
  await db.batch([
    db.prepare("UPDATE comptes SET empreinte = ?2, sel = ?3 WHERE identifiant = ?1").bind(identifiant, await empreinte(motDePasse, sel), sel),
    // les sessions ouvertes avec l'ancien mot de passe sont fermées
    db.prepare("DELETE FROM sessions WHERE identifiant = ?1").bind(identifiant),
  ]);
  return null;
}

/** Vérifie le mot de passe actuel d'un entraîneur (pour qu'il change le sien). */
export async function bonMotDePasse(db: D1, identifiant: string, motDePasse: string) {
  const r = await db.prepare("SELECT empreinte, sel FROM comptes WHERE identifiant = ?1").bind(identifiant).first<{ empreinte: string; sel: string }>();
  return !!r && egaux(await empreinte(motDePasse, r.sel), r.empreinte);
}

export async function supprimerCompte(db: D1, identifiant: string) {
  await tables(db);
  await db.batch([
    db.prepare("DELETE FROM comptes WHERE identifiant = ?1").bind(identifiant),
    db.prepare("DELETE FROM sessions WHERE identifiant = ?1").bind(identifiant),
    db.prepare("DELETE FROM photos WHERE identifiant = ?1").bind(identifiant),
  ]);
}
