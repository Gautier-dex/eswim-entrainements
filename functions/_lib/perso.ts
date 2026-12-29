/**
 * Les séances personnelles : n'importe quel visiteur écrit la sienne, la garde pour lui, puis peut la soumettre aux entraîneurs.
 *
 * - Pas de compte. Les séances d'un nageur sont dans un carnet, qu'ouvre son code personnel (« K7PM-2XQA-9FTR »). La base n'en
 *   garde que l'empreinte : le code ne se retrouve pas, ni par le club, ni par quelqu'un qui lirait la base.
 * - Une séance n'est lue que par son code, et par les entraîneurs connectés tant qu'elle attend leur réponse. Elle n'entre dans
 *   le catalogue (table « modifs », la seule que lit /api/modifs) qu'une fois acceptée.
 * - Ce qu'envoie un visiteur est relu champ par champ, et tous les chiffres (mètres, nages, matériel) sont recalculés ici.
 * - `version` augmente à chaque changement : une page restée ouverte n'écrase rien, et un coach n'accepte que le texte qu'il a lu.
 *
 *   privee → soumise → publique
 *               ↓ ↑
 *        refusee, modifs     (l'auteur retouche sa séance et la soumet à nouveau, ou prend la version du coach : publique)
 *   publique → retiree       (un entraîneur l'a supprimée du catalogue)
 */
import { calculerSeance, texteVolume } from "../../src/calcul";
import { NIVEAUX, OBJECTIFS, slugNiveau } from "../../src/commun";
import type { Bloc, Seance } from "../../src/types";
import { aleatoire, bloque, rate, sha256 } from "./comptes";
import { nouvelId, tables, type D1 } from "./modifs";

type Etat = "privee" | "soumise" | "refusee" | "modifs" | "publique" | "retiree";
/** Une réponse d'erreur, lisible par la personne. */
export class Refus extends Error {
  constructor(readonly statut: number, message: string) {
    super(message);
  }
}
interface Ligne {
  id: string;
  carnet: string;
  etat: Etat;
  donnees: string;
  version: number;
  maj: string;
  nom: string;
  soumise: string | null;
  coach: string | null;
  message: string | null;
  reponse: string | null;
  proposition: string | null;
  publique: number | null;
}

const JOUR = 24 * 3600_000;
const PAR_CARNET = 60, EN_ATTENTE = 5, FILE_MAX = 200, TOTAL_MAX = 20_000;
/** Par adresse IP et par quart d'heure. Larges : tout le club peut être derrière le même Wi-Fi. */
const ECRITURES = 150, CARNETS_NEUFS = 30, ENVOIS = 20, CODES_FAUX = 20;

// ---------- Le carnet et son code ----------

/** Sans I, L, O, U, 0 ni 1 : rien qui se confonde quand on le recopie. */
const LETTRES = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const CODE = new RegExp(`^[${LETTRES}]{12}$`);

function nouveauCode() {
  let c = "";
  // 240 = 8 × 30 : au-delà, certaines lettres sortiraient plus souvent
  while (c.length < 12) for (const x of crypto.getRandomValues(new Uint8Array(16))) if (x < 240 && c.length < 12) c += LETTRES[x % LETTRES.length];
  return c;
}
const joli = (code: string) => code.replace(/(.{4})(?=.)/g, "$1-");

const freiner = async (db: D1, cle: string, max: number) => {
  const minutes = await bloque(db, [cle], max);
  if (minutes) throw new Refus(429, `Trop de demandes d'un coup. Réessaie dans ${minutes} min.`);
  await rate(db, [cle]);
};

/** Le carnet qu'ouvre le code de la requête (« Authorization: Bearer … »), ou null s'il n'y a pas de code. */
async function carnetDe(db: D1, request: Request, ip: string): Promise<string | null> {
  const code = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code) return null;
  const cle = await sha256(code);
  if (CODE.test(code) && (await db.prepare("SELECT 1 AS x FROM carnets WHERE cle = ?1").bind(cle).first())) return cle;
  // seuls les mauvais codes sont comptés : le bon marche toujours, même si un voisin de Wi-Fi en essaie cent
  await freiner(db, `perso-code:${ip}`, CODES_FAUX);
  throw new Refus(404, "Ce code n'ouvre aucun carnet. Vérifie chaque caractère.");
}

// ---------- Relire ce qu'envoie un visiteur ----------

const TROP_DE_NAGE = 20_000;
const objet = (x: unknown): Record<string, unknown> => {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Refus(400, "Séance illisible.");
  return x as Record<string, unknown>;
};
const liste = (x: unknown, max: number, quoi: string): unknown[] => {
  if (!Array.isArray(x)) throw new Refus(400, "Séance illisible.");
  if (x.length > max) throw new Refus(400, `Trop de ${quoi} : ${max} au maximum.`);
  return x;
};
/** Enlève ce qui ne se voit pas ou déborde : caractères de contrôle, inversions du sens d'écriture, piles d'accents. */
const visible = (t: string) => t.normalize("NFC").replace(/[\p{Cf}\p{Cs}\p{Co}]/gu, "").replace(/(\p{M}{3})\p{M}+/gu, "$1");
/** Un texte d'une seule ligne. */
function ligne(x: unknown, max: number, quoi: string): string {
  if (typeof x !== "string") throw new Refus(400, "Séance illisible.");
  if (x.length > max * 4) throw new Refus(400, `${quoi} : ${max} caractères au maximum.`);
  const t = visible(x).replace(/[\p{Cc}\s]+/gu, " ").trim();
  if (t.length > max) throw new Refus(400, `${quoi} : ${max} caractères au maximum.`);
  return t;
}
const nombre = (x: unknown, min: number, max: number): number => {
  if (typeof x !== "number" || !(x >= min && x <= max)) throw new Refus(400, "Un nombre de la séance n'est pas bon.");
  return x;
};
const entier = (x: unknown, min: number, max: number) => Math.round(nombre(x, min, max));

/** Le mot d'un entraîneur à l'auteur : plusieurs lignes permises. */
function mot(x: unknown): string {
  if (x !== undefined && typeof x !== "string") throw new Refus(400, "Message illisible.");
  const t = visible((x ?? "").replace(/\r\n?/g, "\n")).replace(/[^\P{Cc}\n]+/gu, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length > 1000) throw new Refus(400, "Message trop long : 1 000 caractères au maximum.");
  return t;
}

/** La séance reçue, avec seulement les champs qu'on peut écrire dans l'éditeur ; tout le reste est recalculé. */
export function relireSeance(recu: unknown): Seance {
  const s = objet(recu);
  const titre = ligne(s.titre, 100, "Titre");
  if (!titre) throw new Refus(400, "Donne un titre à la séance.");
  let total = 0;
  const blocs: Bloc[] = [];
  for (const x of liste(s.blocs, 20, "blocs")) {
    const b = objet(x);
    const lignes: Bloc["lignes"] = [];
    for (const y of liste(b.lignes, 150, "lignes")) {
      const l = objet(y);
      const texte = ligne(l.texte, 400, "Une ligne");
      if (!texte) continue;
      if (++total > 150) throw new Refus(400, "Trop de lignes : 150 au maximum.");
      // une sous-ligne ne descend pas de plus d'un cran sous la ligne d'au-dessus
      const niveau = Math.min(5, entier(l.niveau, 1, 99), (lignes.at(-1)?.niveau ?? 0) + 1);
      lignes.push({ niveau, texte, ...(l.metres === undefined || l.metres === null ? {} : { metres: nombre(l.metres, 0, TROP_DE_NAGE) }) });
    }
    const nom = ligne(b.titre ?? "", 80, "Nom de bloc");
    const repetitions = b.repetitions === undefined ? 1 : entier(b.repetitions, 1, 50);
    if (lignes.length) blocs.push({ titre: nom, volume: "", lignes, ...(repetitions > 1 ? { repetitions } : {}) });
  }
  if (!blocs.length) throw new Refus(400, "Écris au moins une ligne.");
  const notes = liste(s.notes ?? [], 10, "consignes").map((n) => ligne(n, 500, "Une consigne")).filter(Boolean);
  const materielTexte = ligne(s.materielTexte ?? "", 200, "Matériel");
  const objectifs = OBJECTIFS.filter((o) => liste(s.objectifs ?? [], 30, "objectifs").includes(o));

  const calc = calculerSeance(titre, blocs, notes);
  if (!(calc.distance > 0)) throw new Refus(400, "Aucune distance trouvée : écris les mètres au début des lignes (« 4 × 50 dos »).");
  if (calc.distance > TROP_DE_NAGE) throw new Refus(400, "Cette séance dépasse 20 000 m : vérifie les répétitions.");
  blocs.forEach((b, k) => {
    if (calc.blocs[k].tour > 0) b.volume = texteVolume(calc.blocs[k].tour, b.repetitions ?? 1);
  });
  const niveau = NIVEAUX[NIVEAUX.length - 1];
  return {
    id: "",
    numero: 0,
    titre,
    niveau,
    niveauIndex: NIVEAUX.length - 1,
    niveauSlug: slugNiveau(niveau),
    difficulte: entier(s.difficulte, 0, 2),
    tranche: "",
    distance: calc.distance,
    notes,
    ...(materielTexte ? { materielTexte } : {}),
    blocs,
    objectifs: objectifs.length ? objectifs : ["Endurance"],
    materiel: calc.materiel,
    nages: calc.nages,
    nagePrincipale: calc.nagePrincipale,
  };
}

// ---------- Lire ----------

/** La séance telle que la voit son auteur. */
const pourAuteur = (l: Ligne) => ({
  id: l.id,
  etat: l.etat,
  version: l.version,
  maj: l.maj,
  seance: JSON.parse(l.donnees) as Seance,
  nom: l.nom,
  soumise: l.soumise,
  coach: l.coach,
  message: l.message,
  reponse: l.reponse,
  proposition: l.proposition ? (JSON.parse(l.proposition) as Seance) : null,
  publique: l.publique,
});

const TROUVEE = "SELECT * FROM perso WHERE id = ?1 AND carnet = ?2";
async function sienne(db: D1, carnet: string, id: string): Promise<Ligne> {
  const l = await db.prepare(TROUVEE).bind(id, carnet).first<Ligne>();
  if (!l) throw new Refus(404, "Cette séance n'est plus dans ton carnet.");
  return l;
}

/** Les séances qui attendent une réponse, la plus ancienne d'abord. Rien n'y dit de quel carnet elles viennent. */
export async function soumises(db: D1) {
  await tables(db);
  const { results } = await db.prepare("SELECT * FROM perso WHERE etat = 'soumise' ORDER BY soumise").all<Ligne>();
  return results.map((l) => ({ id: l.id, version: l.version, seance: JSON.parse(l.donnees) as Seance, nom: l.nom, soumise: l.soumise, coach: l.coach, message: l.message, reponse: l.reponse }));
}

// ---------- Publier ----------

/**
 * Met une séance dans le catalogue, sous le numéro suivant, comme celles qu'ajoutent les entraîneurs. En un seul lot : elle n'est
 * publiée que si elle est encore dans l'état et la version lus. Rend son numéro, ou null si elle a changé entre-temps.
 */
async function publier(db: D1, l: Ligne, seance: Seance, coach: string): Promise<number | null> {
  const encore = "FROM perso WHERE id = ?5 AND etat = ?6 AND version = ?7";
  for (let essai = 0; ; essai++) {
    const n = await nouvelId(db), date = new Date().toISOString();
    const donnees = JSON.stringify({ ...seance, id: String(n), numero: n, proposee: l.nom ? { par: l.nom } : {} } satisfies Seance);
    const valeurs = [`s:${n}`, donnees, coach, date, l.id, l.etat, l.version];
    try {
      await db.batch([
        db.prepare(`INSERT INTO modifs (cle, donnees, auteur, date) SELECT ?1, ?2, ?3, ?4 ${encore}`).bind(...valeurs),
        db.prepare(`INSERT INTO historique (cle, donnees, auteur, date) SELECT ?1, ?2, ?3, ?4 ${encore}`).bind(...valeurs),
        db
          .prepare(
            `UPDATE perso SET etat = 'publique', publique = ?1, donnees = ?2, coach = ?3, reponse = ?4, maj = ?4, message = NULL, proposition = NULL, version = version + 1
             WHERE id = ?5 AND etat = ?6 AND version = ?7`,
          )
          .bind(n, JSON.stringify(seance), coach, date, l.id, l.etat, l.version),
      ]);
    } catch (e) {
      // deux publications au même instant ont pris le même numéro : on prend le suivant
      if (essai < 4 && /UNIQUE|constraint/i.test(String(e))) continue;
      throw e;
    }
    const r = await db.prepare("SELECT publique FROM perso WHERE id = ?1").bind(l.id).first<{ publique: number | null }>();
    return r?.publique === n ? n : null;
  }
}

/** Un entraîneur a supprimé cette séance du catalogue : son auteur garde la sienne, et le voit. */
export async function depublier(db: D1, cle: string, coach: string) {
  await db
    .prepare("UPDATE perso SET etat = 'retiree', publique = NULL, coach = ?2, reponse = ?3, version = version + 1 WHERE publique = ?1")
    .bind(Number(cle.slice(2)), coach, new Date().toISOString())
    .run();
}

// ---------- Côté entraîneurs ----------

/** Accepter, refuser ou proposer des modifications. Ne vaut que pour le texte lu (`version`), et une seule fois. */
export async function repondre(db: D1, coach: string, id: string, action: string, d: Record<string, unknown>) {
  await tables(db);
  const trop_tard = new Refus(409, "Cette séance n'attend plus de réponse : un autre entraîneur a répondu, ou son auteur l'a reprise.");
  const l = await db.prepare("SELECT * FROM perso WHERE id = ?1 AND etat = 'soumise' AND version = ?2").bind(id, Number(d.version)).first<Ligne>();
  if (!l) throw trop_tard;
  if (action === "accepter") {
    const n = await publier(db, l, JSON.parse(l.donnees), coach);
    if (!n) throw trop_tard;
    const m = await db.prepare("SELECT donnees, auteur, date FROM modifs WHERE cle = ?1").bind(`s:${n}`).first<{ donnees: string; auteur: string; date: string }>();
    return { cle: `s:${n}`, ...m, donnees: JSON.parse(m!.donnees) };
  }
  const message = mot(d.message);
  let proposition: string | null = null;
  if (action === "proposer") {
    proposition = JSON.stringify(relireSeance(d.seance));
    if (proposition === l.donnees) proposition = null;
    if (!proposition && !message) throw new Refus(400, "Change la séance, ou écris un mot à son auteur.");
  }
  const fait = await db
    .prepare(
      `UPDATE perso SET etat = ?3, coach = ?4, message = ?5, proposition = ?6, reponse = ?7, version = version + 1
       WHERE id = ?1 AND etat = 'soumise' AND version = ?2 RETURNING id`,
    )
    .bind(id, l.version, action === "proposer" ? "modifs" : "refusee", coach, message || null, proposition, new Date().toISOString())
    .first();
  if (!fait) throw trop_tard;
  return {};
}

// ---------- Côté nageur : /api/perso ----------

const CHEMIN = /^\/api\/perso(?:\/([0-9a-f]{16})(?:\/(soumettre|retirer|prendre))?)?$/;
/** Les états où l'auteur a la main sur sa séance. */
const A_LUI = "('privee', 'refusee', 'modifs', 'retiree')";

export async function perso(request: Request, chemin: string, db: D1, lireCorps: () => Promise<Record<string, unknown>>): Promise<unknown> {
  const c = CHEMIN.exec(chemin);
  if (!c) throw new Refus(404, "Demande inconnue.");
  const [, id, action] = c, methode = request.method;
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  await tables(db);
  let carnet = await carnetDe(db, request, ip);

  if (!id && methode === "GET") {
    if (!carnet) throw new Refus(401, "Il faut un code personnel.");
    const { results } = await db.prepare("SELECT * FROM perso WHERE carnet = ?1 ORDER BY maj DESC").bind(carnet).all<Ligne>();
    return { seances: results.map(pourAuteur) };
  }

  if (!id && methode === "POST") {
    const donnees = JSON.stringify(relireSeance((await lireCorps()).seance));
    await freiner(db, `perso:${ip}`, ECRITURES);
    const maintenant = new Date().toISOString();
    let code: string | undefined;
    if (!carnet) {
      await freiner(db, `perso-neuf:${ip}`, CARNETS_NEUFS);
      // les adresses IP ne servent qu'à freiner les envois en masse : effacées le lendemain
      await db.prepare("DELETE FROM tentatives WHERE cle LIKE 'perso%' AND debut < ?1").bind(Date.now() - JOUR).run();
      code = nouveauCode();
      carnet = await sha256(code);
      await db.prepare("INSERT INTO carnets (cle, cree) VALUES (?1, ?2)").bind(carnet, maintenant).run();
    }
    const n = await db.prepare("SELECT COUNT(*) AS total, SUM(carnet = ?1) AS siennes FROM perso").bind(carnet).first<{ total: number; siennes: number | null }>();
    if ((n?.siennes ?? 0) >= PAR_CARNET) throw new Refus(409, `Ton carnet est plein (${PAR_CARNET} séances) : supprimes-en une d'abord.`);
    if ((n?.total ?? 0) >= TOTAL_MAX) throw new Refus(503, "Il n'y a plus de place pour de nouvelles séances. Préviens le club.");
    const neuf = aleatoire(8);
    await db.prepare("INSERT INTO perso (id, carnet, etat, donnees, version, maj, nom) VALUES (?1, ?2, 'privee', ?3, 1, ?4, '')").bind(neuf, carnet, donnees, maintenant).run();
    return { ...(code ? { code: joli(code) } : {}), seance: pourAuteur(await sienne(db, carnet, neuf)) };
  }

  if (!id) throw new Refus(405, "Demande inconnue.");
  if (!carnet) throw new Refus(401, "Il faut un code personnel.");
  const l = await sienne(db, carnet, id);
  await freiner(db, `perso:${ip}`, ECRITURES);

  if (!action && methode === "DELETE") {
    await db.prepare("DELETE FROM perso WHERE id = ?1 AND carnet = ?2").bind(id, carnet).run();
    return {};
  }

  const d = await lireCorps();
  const maintenant = new Date().toISOString();
  /** Change la séance si elle est encore dans la version que montrait la page. */
  const changer = async (quoi: string, si: string, valeurs: unknown[] = []) => {
    const fait = await db
      .prepare(`UPDATE perso SET ${quoi}, version = version + 1 WHERE id = ?1 AND carnet = ?2 AND version = ?3 AND etat IN ${si} RETURNING id`)
      .bind(id, carnet, Number(d.version), ...valeurs)
      .first();
    if (!fait) throw new Refus(409, "Cette séance a changé entre-temps. Recharge la page pour voir où elle en est.");
    return { seance: pourAuteur(await sienne(db, carnet!, id)) };
  };

  if (!action && methode === "PUT") return changer("donnees = ?4, maj = ?5", A_LUI, [JSON.stringify(relireSeance(d.seance)), maintenant]);
  if (action === "soumettre" && methode === "POST") {
    const nom = ligne(d.nom ?? "", 40, "Prénom ou pseudo");
    const n = await db.prepare("SELECT COUNT(*) AS total, SUM(carnet = ?1) AS siennes FROM perso WHERE etat = 'soumise'").bind(carnet).first<{ total: number; siennes: number | null }>();
    if ((n?.siennes ?? 0) >= EN_ATTENTE) throw new Refus(409, `Tu as déjà ${EN_ATTENTE} séances en attente : laisse aux coachs le temps de les lire.`);
    if ((n?.total ?? 0) >= FILE_MAX) throw new Refus(503, "Les coachs ont trop de séances à lire en ce moment. Réessaie dans quelques jours.");
    await freiner(db, `perso-envoi:${ip}`, ENVOIS);
    // la réponse d'avant reste : le coach qui relit sait ce qui avait été demandé
    return changer("etat = 'soumise', nom = ?4, soumise = ?5, proposition = NULL", A_LUI, [nom, maintenant]);
  }
  if (action === "retirer" && methode === "POST") return changer("etat = 'privee', soumise = NULL, coach = NULL, message = NULL, reponse = NULL", "('soumise')");
  if (action === "prendre" && methode === "POST") {
    // le texte publié est celui que le coach a envoyé, gardé ici : jamais celui de cette requête
    if (l.etat !== "modifs" || !l.proposition || l.version !== Number(d.version) || !(await publier(db, l, JSON.parse(l.proposition), l.coach ?? "")))
      throw new Refus(409, "Cette version n'est plus proposée. Recharge la page pour voir où en est ta séance.");
    return { seance: pourAuteur(await sienne(db, carnet, id)) };
  }
  throw new Refus(405, "Demande inconnue.");
}
