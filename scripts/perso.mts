/**
 * Essaie les séances personnelles (functions/_lib/perso.ts) de bout en bout, sur la vraie API et une base en mémoire :
 * - le parcours : créer, corriger, soumettre, refuser, proposer, accepter, retirer du site ;
 * - la confidentialité : une séance pas encore acceptée ne sort d'aucune réponse publique, ni avec un autre code ;
 * - les droits : seul un compte d'entraîneur voit les séances soumises et y répond ;
 * - ce qu'envoie un visiteur : tailles, champs inconnus, caractères invisibles, chiffres recalculés, envois en masse.
 *
 *   npm run parcours
 */
import { DatabaseSync } from "node:sqlite";
import { runnerImport } from "vite";
import type { D1, Requete } from "../functions/_lib/modifs.ts";

const { module } = await runnerImport<{ traiter: (r: Request, env: unknown) => Promise<Response> }>("./functions/_lib/api.ts");

// ---------- La base, comme D1 : un lot passe en entier ou pas du tout ----------

const base = new DatabaseSync(":memory:");
type Lot = Requete & { bind(...v: unknown[]): Requete; faire(): void };
const requete = (sql: string, v: unknown[] = []): Lot => ({
  bind: (...x: unknown[]) => requete(sql, x),
  faire: () => void base.prepare(sql).run(...(v as never[])),
  run: async () => base.prepare(sql).run(...(v as never[])),
  all: async <T,>() => ({ results: base.prepare(sql).all(...(v as never[])) as T[] }),
  first: async <T,>() => (base.prepare(sql).get(...(v as never[])) as T | undefined) ?? null,
});
const DB: D1 = {
  prepare: (sql) => requete(sql),
  batch: async (s) => {
    base.exec("BEGIN");
    try {
      for (const r of s as Lot[]) r.faire();
      base.exec("COMMIT");
    } catch (e) {
      base.exec("ROLLBACK");
      throw e;
    }
  },
};
const env = { DB, ADMIN_IDENTIFIANT: "admin", ADMIN_MOT_DE_PASSE: "admin-essai" };

// ---------- Appeler l'API ----------

interface Appel {
  code?: string;
  cookie?: string;
  corps?: unknown;
  ip?: string;
  origine?: string;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reponse = { statut: number; d: any; r: Response };
async function appeler(methode: string, chemin: string, a: Appel = {}): Promise<Reponse> {
  const headers = new Headers({ "cf-connecting-ip": a.ip ?? "10.0.0.1", origin: a.origine ?? "https://essai.test" });
  if (a.code) headers.set("authorization", `Bearer ${a.code}`);
  if (a.cookie) headers.set("cookie", a.cookie);
  const body = a.corps === undefined ? undefined : typeof a.corps === "string" ? a.corps : JSON.stringify(a.corps);
  const r = await module.traiter(new Request(`https://essai.test${chemin}`, { method: methode, headers, body }), env);
  return { statut: r.status, d: await r.clone().json().catch(() => null), r };
}

let rates = 0, faits = 0;
function verifier(quoi: string, vrai: unknown, detail?: unknown) {
  faits++;
  if (vrai) return;
  rates++;
  console.log(`✗ ${quoi}${detail === undefined ? "" : ` → ${JSON.stringify(detail)?.slice(0, 300)}`}`);
}

const seance = (titre: string, plus: object = {}) => ({
  titre,
  difficulte: 1,
  objectifs: ["Technique"],
  notes: [],
  materielTexte: "",
  blocs: [{ titre: "Échauffement", lignes: [{ niveau: 1, texte: "400 crawl souple" }] }, { titre: "Corps", repetitions: 2, lignes: [{ niveau: 1, texte: "4 × 50 dos, 15 s récup" }] }],
  ...plus,
});

/** Tout ce que n'importe qui peut lire. */
const publics = ["/api/modifs", "/api/vues", "/api/perso", "/api/perso/soumises", "/api/montre", "/admin/api/soumises", "/admin/api/moi", "/admin/api/modifs"];
async function fuite(mot: string, a: Appel = {}) {
  for (const p of publics) if (JSON.stringify((await appeler("GET", p, a)).d ?? "").includes(mot)) return p;
  return "";
}

// ---------- Créer, garder en privé ----------

const neuve = await appeler("POST", "/api/perso", { corps: { seance: seance("Secrète un") } });
verifier("créer une séance sans compte", neuve.statut === 200, neuve);
const code: string = neuve.d?.code ?? "";
verifier("le code personnel est donné, en trois groupes", /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), code);
const id: string = neuve.d?.seance?.id ?? "";
verifier("elle est privée", neuve.d?.seance?.etat === "privee", neuve.d);
verifier("le serveur calcule la distance (400 + 2 × 200)", neuve.d?.seance?.seance?.distance === 800, neuve.d?.seance?.seance);
verifier("et la part des nages", neuve.d?.seance?.seance?.nages?.crawl === 50 && neuve.d?.seance?.seance?.nages?.dos === 50, neuve.d?.seance?.seance?.nages);
verifier("et le volume de chaque bloc", neuve.d?.seance?.seance?.blocs?.[1]?.volume?.startsWith("2 × 200"), neuve.d?.seance?.seance?.blocs);
verifier("le code n'est pas gardé en clair", !JSON.stringify(base.prepare("SELECT * FROM carnets").all()).includes(code.replaceAll("-", "")));

const liste = await appeler("GET", "/api/perso", { code });
verifier("on la retrouve avec le code", liste.statut === 200 && liste.d.seances.length === 1 && liste.d.seances[0].seance.titre === "Secrète un", liste);
verifier("le code marche en minuscules, sans tirets", (await appeler("GET", "/api/perso", { code: code.replaceAll("-", "").toLowerCase() })).statut === 200);
verifier("jamais gardée en cache", liste.r.headers.get("cache-control") === "no-store");
verifier("pas de liste sans code", (await appeler("GET", "/api/perso")).statut === 401);
verifier("pas de liste avec un code inconnu", (await appeler("GET", "/api/perso", { code: "AAAA-BBBB-CCCC" })).statut === 404);
verifier("privée : dans aucune réponse publique", !(await fuite("Secrète")), await fuite("Secrète"));

const deux = await appeler("POST", "/api/perso", { code, corps: { seance: seance("Secrète deux") } });
verifier("une deuxième séance va dans le même carnet, sans nouveau code", deux.statut === 200 && !deux.d.code, deux.d);
const autre = (await appeler("POST", "/api/perso", { corps: { seance: seance("Chez un autre") } })).d;
for (const [m, c, corps] of [
  ["PUT", "", { version: 1, seance: seance("Volée") }],
  ["DELETE", "", undefined],
  ["POST", "/soumettre", { version: 1 }],
  ["POST", "/retirer", { version: 1 }],
  ["POST", "/prendre", { version: 1 }],
] as const) verifier(`avec un autre code, ${m} ${c || "/"} est refusé`, (await appeler(m, `/api/perso/${id}${c}`, { code: autre.code, corps })).statut === 404);

// ---------- Les droits des entraîneurs ----------

for (const [m, c] of [["GET", "soumises"], ["POST", `soumises/${id}/accepter`], ["POST", `soumises/${id}/refuser`], ["POST", `soumises/${id}/proposer`]] as const) {
  verifier(`sans connexion, ${m} ${c} est refusé`, (await appeler(m, `/admin/api/${c}`, { code, corps: m === "POST" ? { version: 1 } : undefined })).statut === 401);
  verifier(`avec un cookie inventé, ${m} ${c} aussi`, (await appeler(m, `/admin/api/${c}`, { cookie: `eswim_session=${"a".repeat(64)}`, corps: m === "POST" ? { version: 1 } : undefined })).statut === 401);
}
const entrer = async (identifiant: string, motDePasse: string) =>
  (await appeler("POST", "/admin/api/connexion", { corps: { identifiant, motDePasse } })).r.headers.getSetCookie()[0]?.split(";")[0] ?? "";
const admin = await entrer("admin", "admin-essai");
await appeler("POST", "/admin/api/comptes", { cookie: admin, corps: { identifiant: "paul", nom: "Paul", motDePasse: "motdepasse" } });
const paul = await entrer("paul", "motdepasse");
const soumises = async () => (await appeler("GET", "/admin/api/soumises", { cookie: paul })).d as { id: string; version: number; nom: string; seance: { titre: string }; message?: string; coach?: string }[];
verifier("un entraîneur ne voit pas les séances privées", (await soumises())?.length === 0, await soumises());
verifier("et ne peut pas en accepter une", (await appeler("POST", `/admin/api/soumises/${id}/accepter`, { cookie: paul, corps: { version: 1 } })).statut === 409);

// ---------- Soumettre, retirer ----------

let s = neuve.d.seance;
const mien = async (m: string, suite: string, corps?: object) => {
  const r = await appeler(m, `/api/perso/${id}${suite}`, { code, corps: { version: s.version, ...corps } });
  if (r.d?.seance) s = r.d.seance;
  return r;
};
await mien("PUT", "", { seance: seance("Secrète corrigée") });
verifier("l'auteur corrige sa séance", s.seance.titre === "Secrète corrigée" && s.etat === "privee", s);
verifier("une vieille page ne l'écrase pas", (await appeler("PUT", `/api/perso/${id}`, { code, corps: { version: 1, seance: seance("Vieille") } })).statut === 409);
verifier("un nom trop long est refusé", (await mien("POST", "/soumettre", { nom: "x".repeat(41) })).statut === 400);
await mien("POST", "/soumettre", { nom: "  Léa\n<b>  " });
verifier("soumise, avec un nom sur une ligne", s.etat === "soumise" && s.nom === "Léa <b>", s);
verifier("en attente : dans aucune réponse publique", !(await fuite("Secrète")), await fuite("Secrète"));
verifier("ni avec le code d'un autre", !(await fuite("Secrète", { code: autre.code })));
verifier("les entraîneurs la voient", (await soumises()).length === 1 && (await soumises())[0].seance.titre === "Secrète corrigée");
verifier("sans rien qui mène au carnet de l'auteur", !/carnet|code/.test(JSON.stringify(await soumises())), await soumises());
verifier("on ne la modifie pas pendant la relecture", (await mien("PUT", "", { seance: seance("En douce") })).statut === 409);
await mien("POST", "/retirer");
verifier("retirée : privée à nouveau", s.etat === "privee" && (await soumises()).length === 0, s);

// ---------- Refuser, avec ou sans raison ----------

const repondre = async (action: string, corps: object = {}) => {
  const x = (await soumises()).find((y) => y.id === id);
  const r = await appeler("POST", `/admin/api/soumises/${id}/${action}`, { cookie: paul, corps: { version: x?.version ?? 0, ...corps } });
  s = (await appeler("GET", "/api/perso", { code })).d.seances.find((y: { id: string }) => y.id === id);
  return r;
};
await mien("POST", "/soumettre", { nom: "Léa" });
verifier("une raison trop longue est refusée", (await repondre("refuser", { message: "x".repeat(1001) })).statut === 400);
await repondre("refuser", { message: "Trop de dos.\nAjoute du crawl." });
verifier("refusée, avec la raison et le nom du coach", s.etat === "refusee" && s.message === "Trop de dos.\nAjoute du crawl." && s.coach === "Paul", s);
verifier("refusée : dans aucune réponse publique", !(await fuite("Secrète")));
verifier("et les entraîneurs ne la voient plus", (await soumises()).length === 0);
verifier("on ne répond pas deux fois", (await repondre("accepter", { version: s.version })).statut === 409);

await mien("PUT", "", { seance: seance("Secrète version trois") });
verifier("l'auteur la retouche, la raison reste sous ses yeux", s.etat === "refusee" && !!s.message, s);
await mien("POST", "/soumettre", { nom: "Léa" });
verifier("soumise à nouveau : le coach revoit la réponse d'avant", (await soumises())[0]?.message?.startsWith("Trop de dos"), await soumises());
await repondre("refuser");
verifier("un refus sans raison marche aussi", s.etat === "refusee" && !s.message, s);

// ---------- Proposer des modifications ----------

await mien("POST", "/soumettre", { nom: "Léa" });
const texte = (await soumises())[0].seance;
verifier("ne rien changer et ne rien dire n'est pas une proposition", (await repondre("proposer", { seance: texte })).statut === 400);
await repondre("proposer", { message: "Regarde ma version.", seance: seance("Version du coach") });
verifier("l'auteur reçoit la version du coach, et garde la sienne", s.etat === "modifs" && s.proposition?.titre === "Version du coach" && s.seance.titre === "Secrète version trois", s);
verifier("proposée : dans aucune réponse publique", !(await fuite("Version du coach")) && !(await fuite("Secrète")));
await mien("PUT", "", { seance: seance("Secrète version quatre") });
await mien("POST", "/soumettre", { nom: "Léa" });
verifier("il préfère la sienne : elle repart chez les coachs", s.etat === "soumise" && !s.proposition && (await soumises()).length === 1, s);
await repondre("proposer", { message: "Juste un mot, sans rien changer.", seance: (await soumises())[0].seance });
verifier("un mot seul : pas de version à prendre", s.etat === "modifs" && !s.proposition, s);
verifier("donc rien à accepter", (await mien("POST", "/prendre")).statut === 409);
await mien("POST", "/soumettre", { nom: "Léa" });
await repondre("proposer", { seance: seance("Version finale") });
const pris = await mien("POST", "/prendre", { seance: seance("Glissée par l'auteur") });
verifier("il prend la version du coach : elle est publiée", pris.statut === 200 && s.etat === "publique" && s.publique > 100000, pris);
let modifs = (await appeler("GET", "/api/modifs")).d;
let pub = modifs[`s:${s.publique}`];
verifier("c'est bien le texte du coach, pas un autre", pub?.donnees.titre === "Version finale", pub);
verifier("avec le nom de l'auteur, et l'entraîneur qui l'a validée", pub?.donnees.proposee?.par === "Léa" && pub?.auteur === "Paul", pub);
verifier("et un numéro comme les autres", pub?.donnees.id === String(s.publique) && pub?.donnees.numero === s.publique);
verifier("sans rien qui mène au carnet", !JSON.stringify(pub).includes(id), pub);
verifier("elle compte dans « Les plus vues »", (await appeler("POST", `/api/vues/${s.publique}`)).statut === 204);
verifier("publiée, l'auteur ne la change plus en douce", (await mien("PUT", "", { seance: seance("En douce") })).statut === 409);

// ---------- Accepter, puis retirer du site ----------

const trois = (await appeler("POST", "/api/perso", { code, corps: { seance: seance("Acceptée") } })).d.seance;
await appeler("POST", `/api/perso/${trois.id}/soumettre`, { code, corps: { version: trois.version, nom: "" } });
const v3 = (await soumises())[0].version;
const [a, b] = await Promise.all([admin, paul].map((cookie) => appeler("POST", `/admin/api/soumises/${trois.id}/accepter`, { cookie, corps: { version: v3 } })));
verifier("deux coachs l'acceptent en même temps : une seule publication", [a.statut, b.statut].sort().join() === "200,409", [a.statut, b.statut]);
modifs = (await appeler("GET", "/api/modifs")).d;
verifier("elle est publiée une fois", Object.values(modifs).filter((m) => (m as typeof pub).donnees.titre === "Acceptée").length === 1);
const gagnante = a.statut === 200 ? a : b;
verifier("la réponse contient la séance publiée", gagnante.d?.cle && modifs[gagnante.d.cle]?.donnees.titre === "Acceptée", gagnante.d);
pub = modifs[gagnante.d.cle];
verifier("sans nom donné, aucun nom publié", pub.donnees.proposee && !pub.donnees.proposee.par, pub.donnees.proposee);
await appeler("DELETE", `/admin/api/modifs/${encodeURIComponent(gagnante.d.cle)}`, { cookie: paul });
const apres = (await appeler("GET", "/api/perso", { code })).d.seances.find((x: { id: string }) => x.id === trois.id);
verifier("un coach la supprime du site : l'auteur garde la sienne, et le sait", apres.etat === "retiree" && !apres.publique, apres);
const encore = await appeler("POST", `/api/perso/${trois.id}/soumettre`, { code, corps: { version: apres.version } });
verifier("il peut la soumettre à nouveau", encore.d?.seance?.etat === "soumise", encore.d);

const suppr = await appeler("DELETE", `/api/perso/${trois.id}`, { code });
verifier("supprimer sa séance la retire aussi de la file", suppr.statut === 200 && (await soumises()).length === 0, suppr);
verifier("et de la base", !base.prepare("SELECT 1 FROM perso WHERE id = ?").get(trois.id));
await appeler("DELETE", `/api/perso/${id}`, { code });
verifier("supprimer sa copie d'une séance publiée la laisse sur le site", !!(await appeler("GET", "/api/modifs")).d[`s:${s.publique}`]);

// ---------- Ce qu'envoie un visiteur ----------

const envoyer = (x: unknown, plus: Appel = {}) => appeler("POST", "/api/perso", { code: autre.code, corps: { seance: x }, ip: "10.0.0.2", ...plus });
const piege = `<img src=x onerror=alert(1)>`;
const pris2 = await envoyer(
  seance(piege, {
    id: "105", numero: 105, distance: 99999, nages: { [piege]: 100 }, nagePrincipale: piege, materiel: [piege], niveau: piege, tranche: piege, inconnu: piege,
    source: { compte: piege, url: "javascript:alert(1)" }, proposee: { par: "Le président" },
    blocs: [{ titre: "A", volume: piege, lignes: [{ niveau: 9, texte: "200 crawl\u202e\u0000\n\u200bsouple" }] }],
  }),
);
const p = pris2.d?.seance?.seance;
verifier("les champs calculés ou réservés ne viennent pas du visiteur", p && p.distance === 200 && !p.source && !p.proposee && !p.inconnu && p.nagePrincipale === "Crawl" && !JSON.stringify({ ...p, titre: "" }).includes("onerror"), p);
verifier("les caractères invisibles disparaissent", p?.blocs[0].lignes[0].texte === "200 crawl souple", p?.blocs[0].lignes[0]);
verifier("une sous-ligne sans ligne au-dessus revient au premier niveau", p?.blocs[0].lignes[0].niveau === 1);
const ligne = (n: number, t = "50 crawl") => Array.from({ length: n }, () => ({ niveau: 1, texte: t }));
for (const [quoi, x] of [
  ["rien", null], ["un texte", "salut"], ["une liste", []], ["sans titre", seance("  ")], ["un titre trop long", seance("x".repeat(101))],
  ["un titre qui n'est pas du texte", seance("", { titre: { a: 1 } })], ["sans bloc", seance("A", { blocs: [] })], ["blocs illisibles", seance("A", { blocs: "x" })],
  ["trop de blocs", seance("A", { blocs: Array.from({ length: 21 }, () => ({ titre: "", lignes: ligne(1) })) })],
  ["trop de lignes", seance("A", { blocs: [{ titre: "", lignes: ligne(151) }] })], ["une ligne trop longue", seance("A", { blocs: [{ titre: "", lignes: ligne(1, "50 " + "x".repeat(400)) }] })],
  ["aucun mètre", seance("A", { blocs: [{ titre: "", lignes: ligne(1, "nage") }] })], ["des mètres absurdes", seance("A", { blocs: [{ titre: "", repetitions: 50, lignes: ligne(20, "20 × 1000 crawl") }] })],
  ["des mètres négatifs", seance("A", { blocs: [{ titre: "", lignes: [{ niveau: 1, texte: "x", metres: -5 }] }] })], ["un niveau inconnu", seance("A", { difficulte: 7 })],
  ["trop de consignes", seance("A", { notes: Array(11).fill("x") })],
] as [string, unknown][]) verifier(`refuse ${quoi}`, (await envoyer(x)).statut === 400, (await envoyer(x)).d);
verifier("un objectif inventé est ignoré", (await envoyer(seance("A", { objectifs: ["Instagram", piege, "Jambes"] }))).d?.seance?.seance?.objectifs.join() === "Jambes");
verifier("refuse un envoi trop lourd", (await appeler("POST", "/api/perso", { code: autre.code, corps: "x".repeat(130_000) })).statut === 413);
verifier("refuse un envoi illisible", (await appeler("POST", "/api/perso", { code: autre.code, corps: "{" })).statut === 400);
verifier("refuse une page d'un autre site", (await envoyer(seance("A"), { origine: "https://ailleurs.test" })).statut === 403);
verifier("un identifiant bizarre ne casse rien", (await appeler("DELETE", "/api/perso/%27%20OR%201=1", { code })).statut === 404);
verifier("une adresse mal codée non plus", (await appeler("GET", "/api/perso/%E0%A4%A", { code })).statut === 404);

// une ligne écrite pour faire ramer la lecture du texte (et un entraîneur qui l'ouvre)
const { calculerSeance, dureeEstimee } = (await runnerImport<typeof import("../src/calcul.ts")>("./src/calcul.ts")).module;
for (const t of ["1 ".repeat(200), "50+".repeat(133), "(".repeat(400), "2×(".repeat(133), "1 puis ".repeat(57), "9".repeat(400), "3 × 100 " + "a ".repeat(190) + ":", "50 " + "et 5 ".repeat(79)]) {
  const blocs = [{ titre: "", volume: "", lignes: Array.from({ length: 150 }, (_, i) => ({ niveau: Math.min(i + 1, 5), texte: t })) }];
  const debut = performance.now();
  calculerSeance("A", blocs, []);
  dureeEstimee({ distance: 100, blocs });
  verifier(`« ${t.slice(0, 12)}… » ne fait pas ramer`, performance.now() - debut < 1500, Math.round(performance.now() - debut));
}

// ---------- Les envois en masse ----------

let dernier = 0, n = 0;
while (n < 80 && (dernier = (await envoyer(seance(`N ${n}`), { ip: `10.1.0.${n}` })).statut) === 200) n++;
verifier("un carnet a une limite", dernier === 409 && n <= 60, { dernier, n });
n = 0;
while (n < 80 && (dernier = (await appeler("POST", "/api/perso", { ip: "10.0.0.3", corps: { seance: seance("A") } })).statut) === 200) n++;
verifier("une adresse ne crée pas des carnets à la chaîne", dernier === 429 && n <= 40, { dernier, n });
n = 0;
const essais = (await appeler("GET", "/api/perso", { code: autre.code })).d.seances.slice(0, 20);
for (const x of essais) if ((dernier = (await appeler("POST", `/api/perso/${x.id}/soumettre`, { code: autre.code, corps: { version: x.version }, ip: "10.0.0.4" })).statut) === 200) n++;
verifier("un nageur n'a que quelques séances en attente à la fois", dernier === 409 && n === 5, { dernier, n });
n = 0;
while (n < 40 && (dernier = (await appeler("GET", "/api/perso", { code: "ZZZZ-ZZZZ-ZZZZ", ip: "10.0.0.5" })).statut) === 404) n++;
verifier("on n'essaie pas des codes à la chaîne", dernier === 429 && n <= 20, { dernier, n });
verifier("sans bloquer celui qui a le bon", (await appeler("GET", "/api/perso", { code: autre.code, ip: "10.0.0.5" })).statut === 200);

const sansBase = await module.traiter(new Request("https://essai.test/api/perso"), {});
verifier("sans base, une erreur claire", sansBase.status === 503);

console.log(rates ? `${rates} essai(s) raté(s) sur ${faits}.` : `Séances personnelles : ${faits} essais, tout va bien.`);
process.exit(rates ? 1 : 0);
