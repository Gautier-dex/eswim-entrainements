/**
 * Les modifications des entraîneurs, rangées dans la base D1 du projet Cloudflare Pages (liaison « DB »).
 *
 * Une ligne par clé :
 *   s:<id>         une séance entière (modifiée, ou ajoutée par un entraîneur)
 *   v:<id>:2000    la version vers 2 000 m d'une séance (pareil pour 1000)
 * Chaque enregistrement est aussi recopié dans `historique`, pour pouvoir retrouver une ancienne version.
 */

export interface Requete {
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
}
export interface D1 {
  prepare(sql: string): Requete & { bind(...v: unknown[]): Requete };
  batch(s: Requete[]): Promise<unknown>;
}

export interface Env {
  DB?: D1;
  /** le compte administrateur, qui crée les comptes des entraîneurs (réglages du projet Cloudflare Pages) */
  ADMIN_IDENTIFIANT?: string;
  ADMIN_MOT_DE_PASSE?: string;
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

let tablesPretes = false;
export async function tables(db: D1) {
  if (tablesPretes) return;
  await db.batch([
    db.prepare(
      "CREATE TABLE IF NOT EXISTS modifs (cle TEXT PRIMARY KEY, donnees TEXT NOT NULL, auteur TEXT NOT NULL, date TEXT NOT NULL)",
    ),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS historique (n INTEGER PRIMARY KEY AUTOINCREMENT, cle TEXT NOT NULL, donnees TEXT, auteur TEXT NOT NULL, date TEXT NOT NULL)",
    ),
    // comptes des entraîneurs : le mot de passe n'est jamais gardé, seulement son empreinte (PBKDF2 salé)
    db.prepare(
      "CREATE TABLE IF NOT EXISTS comptes (identifiant TEXT PRIMARY KEY, nom TEXT NOT NULL, empreinte TEXT NOT NULL, sel TEXT NOT NULL, cree TEXT NOT NULL)",
    ),
    // sessions : seule l'empreinte SHA-256 du jeton est gardée
    db.prepare("CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, identifiant TEXT NOT NULL, expire INTEGER NOT NULL)"),
    // essais de connexion ratés, pour bloquer qui essaie tous les mots de passe
    db.prepare("CREATE TABLE IF NOT EXISTS tentatives (cle TEXT PRIMARY KEY, n INTEGER NOT NULL, debut INTEGER NOT NULL)"),
    // petits réglages du site (ex. le nom affiché de l'administrateur, qui n'a pas de ligne dans « comptes »)
    db.prepare("CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)"),
    // photos de profil (facultatives) : une petite image carrée déjà réduite par le navigateur, en data URL
    db.prepare("CREATE TABLE IF NOT EXISTS photos (identifiant TEXT PRIMARY KEY, image TEXT NOT NULL)"),
    // combien de fois chaque séance est ouverte (functions/_lib/vues.ts) : un compteur par séance, rien sur qui l'ouvre
    db.prepare("CREATE TABLE IF NOT EXISTS vues (id TEXT PRIMARY KEY, poids REAL NOT NULL, total INTEGER NOT NULL)"),
    // les montres reliées (functions/_lib/montres.ts) : des empreintes de secrets et des séances, rien sur la personne
    db.prepare(
      "CREATE TABLE IF NOT EXISTS montres (jeton TEXT PRIMARY KEY, code TEXT, expire INTEGER NOT NULL, cle TEXT, seances TEXT, version INTEGER NOT NULL, vue INTEGER NOT NULL)",
    ),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS montres_code ON montres (code)"),
    db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS montres_cle ON montres (cle)"),
    // les séances personnelles (functions/_lib/perso.ts) : un carnet par nageur, dont on ne garde que l'empreinte du code
    db.prepare("CREATE TABLE IF NOT EXISTS carnets (cle TEXT PRIMARY KEY, cree TEXT NOT NULL)"),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS perso (id TEXT PRIMARY KEY, carnet TEXT NOT NULL, etat TEXT NOT NULL, donnees TEXT NOT NULL, version INTEGER NOT NULL, maj TEXT NOT NULL, nom TEXT NOT NULL, soumise TEXT, coach TEXT, message TEXT, reponse TEXT, proposition TEXT, publique INTEGER)",
    ),
    db.prepare("CREATE INDEX IF NOT EXISTS perso_carnet ON perso (carnet)"),
    db.prepare("CREATE INDEX IF NOT EXISTS perso_etat ON perso (etat, soumise)"),
    db.prepare("CREATE INDEX IF NOT EXISTS perso_publique ON perso (publique)"),
  ]);
  tablesPretes = true;
}

export interface Modif {
  donnees: unknown;
  auteur: string;
  date: string;
}

export async function lireTout(db: D1): Promise<Record<string, Modif>> {
  await tables(db);
  const { results } = await db.prepare("SELECT cle, donnees, auteur, date FROM modifs").all<{ cle: string; donnees: string; auteur: string; date: string }>();
  const res: Record<string, Modif> = {};
  for (const r of results) res[r.cle] = { donnees: JSON.parse(r.donnees), auteur: r.auteur, date: r.date };
  return res;
}

export const CLE = /^(s:\d+|v:\d+:(2000|1000))$/;

export async function ecrire(db: D1, cle: string, donnees: unknown, auteur: string) {
  await tables(db);
  const date = new Date().toISOString();
  const texte = JSON.stringify(donnees);
  await db.batch([
    db
      .prepare("INSERT INTO modifs (cle, donnees, auteur, date) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(cle) DO UPDATE SET donnees = ?2, auteur = ?3, date = ?4")
      .bind(cle, texte, auteur, date),
    db.prepare("INSERT INTO historique (cle, donnees, auteur, date) VALUES (?1, ?2, ?3, ?4)").bind(cle, texte, auteur, date),
  ]);
  return { auteur, date };
}

export async function effacer(db: D1, cle: string, auteur: string) {
  await tables(db);
  await db.batch([
    db.prepare("DELETE FROM modifs WHERE cle = ?1").bind(cle),
    db.prepare("INSERT INTO historique (cle, donnees, auteur, date) VALUES (?1, NULL, ?2, ?3)").bind(cle, auteur, new Date().toISOString()),
  ]);
}

/** Numéro d'une nouvelle séance : à partir de 100001, pour ne jamais croiser celles du Word ou d'Internet. */
export async function nouvelId(db: D1): Promise<number> {
  await tables(db);
  const r = await db
    .prepare("SELECT MAX(CAST(SUBSTR(cle, 3) AS INTEGER)) AS n FROM historique WHERE cle LIKE 's:%' AND CAST(SUBSTR(cle, 3) AS INTEGER) > 100000")
    .bind()
    .first<{ n: number | null }>();
  return Math.max(100000, r?.n ?? 0) + 1;
}
