/**
 * Toute l'API du site, en un seul endroit : Cloudflare Pages l'appelle depuis functions/, et le serveur
 * de développement (vite.config.ts) l'appelle aussi, avec une base SQLite locale.
 *
 *   GET    /api/modifs                    les séances modifiées ou ajoutées (lu par tout le monde)
 *   GET    /api/vues                      la popularité de chaque séance (lu par tout le monde)
 *   POST   /api/vues/<numéro>             compte une vue de la séance (anonyme, voir vues.ts)
 *   POST   /api/montre                    (montre) un code à taper sur le site, voir montres.ts
 *   GET    /api/montre?version=<n>        (montre) ses séances, si elles ont changé
 *   POST   /api/montre/lien               (site) { code, seances } → le secret de l'appareil
 *   PUT    /api/montre/lien               (site) { seances } : remplace les séances de la montre
 *   DELETE /api/montre/lien               (site) détache l'appareil
 *   GET    /api/montre/garmin?version=<n> (montre Garmin) la liste légère de ses séances, voir garmin.ts
 *   GET    /api/montre/garmin/seance.fit  (montre Garmin) ?id=&bassin=&partie= : un entraînement
 *   GET    /api/perso                     (nageur, avec son code) ses séances personnelles, voir perso.ts
 *   POST   /api/perso                     { seance } → la séance, et un code personnel si c'est la première
 *   PUT    /api/perso/<id>                { version, seance } : la corrige
 *   DELETE /api/perso/<id>                l'efface
 *   POST   /api/perso/<id>/soumettre      { version, nom } : la soumet aux entraîneurs
 *   POST   /api/perso/<id>/retirer        { version } : la reprend avant leur réponse
 *   POST   /api/perso/<id>/prendre        { version } : prend la version proposée par un entraîneur, et la publie
 *   GET    /admin/api/soumises            les séances qui attendent une réponse
 *   POST   /admin/api/soumises/<id>/accepter  { version } : la publie
 *   POST   /admin/api/soumises/<id>/refuser   { version, message }
 *   POST   /admin/api/soumises/<id>/proposer  { version, message, seance }
 *   POST   /admin/api/connexion           { identifiant, motDePasse } → cookie de session
 *   POST   /admin/api/deconnexion
 *   GET    /admin/api/moi                 le compte connecté
 *   PUT    /admin/api/profil              { nom } : change le nom affiché du compte connecté
 *   PUT    /admin/api/photo               { image } : photo de profil (data URL, déjà réduite)
 *   DELETE /admin/api/photo               retire la photo de profil
 *   PUT    /admin/api/mot-de-passe        { ancien, nouveau } : un entraîneur change le sien
 *   PUT    /admin/api/modifs/<cle>        enregistre une séance (s:<id>) ou une version (v:<id>:2000)
 *   DELETE /admin/api/modifs/<cle>        revient au texte d'origine (ou supprime une séance ajoutée)
 *   POST   /admin/api/nouvelle            ajoute une séance et renvoie son numéro
 *   GET    /admin/api/comptes             (administrateur) la liste des comptes
 *   POST   /admin/api/comptes             (administrateur) { identifiant, nom, motDePasse }
 *   PUT    /admin/api/comptes/<id>        (administrateur) { motDePasse } : nouveau mot de passe
 *   DELETE /admin/api/comptes/<id>        (administrateur)
 */
import { fichierGarmin, listeGarmin } from "./garmin";
import { CLE, ecrire, effacer, json, lireTout, nouvelId, type D1, type Env } from "./modifs";
import { detacher, donnerCode, envoyer, lireMontre, relier, secretDe } from "./montres";
import { depublier, perso, Refus, repondre, soumises } from "./perso";
import { compterVue, ID_VUE, lirePopularite } from "./vues";
import {
  avecPhoto,
  bonMotDePasse,
  changerPhoto,
  changerMotDePasse,
  changerNom,
  compteConnecte,
  connecter,
  cookieEfface,
  cookieSession,
  creerCompte,
  deconnecter,
  listerComptes,
  normaliser,
  supprimerCompte,
} from "./comptes";

/** Trente grosses séances font moins de 400 Ko. */
const POIDS_MAX = 600_000;

const corps = async (request: Request): Promise<Record<string, unknown>> => {
  try {
    const d = await request.json();
    return d && typeof d === "object" ? (d as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** Une séance personnelle fait 3 Ko, une énorme 80. */
const POIDS_SEANCE = 120_000;

/** Le corps d'un visiteur, lu seulement jusqu'à la taille permise, quoi qu'en dise l'en-tête. */
async function corpsLimite(request: Request): Promise<Record<string, unknown>> {
  const lecteur = request.body?.getReader(), morceaux: Uint8Array[] = [];
  let poids = 0;
  while (lecteur) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if ((poids += value.length) > POIDS_SEANCE) {
      await lecteur.cancel();
      throw new Refus(413, "Séance trop lourde.");
    }
    morceaux.push(value);
  }
  try {
    const d: unknown = JSON.parse(await new Blob(morceaux as BlobPart[]).text());
    if (d && typeof d === "object") return d as Record<string, unknown>;
  } catch {
    // illisible
  }
  throw new Refus(400, "Demande illisible.");
}

/** La réponse, ou l'erreur prévue avec son message. */
const oubien = (p: Promise<unknown>) =>
  p.then(
    (r) => json(r),
    (e) => {
      if (e instanceof Refus) return json({ erreur: e.message }, e.statut);
      throw e;
    },
  );

async function montre(request: Request, url: URL, db: D1 | undefined): Promise<Response> {
  if (!db) return json({ erreur: "La liaison avec la montre n'est pas encore configurée." }, 503);
  const origine = request.headers.get("origin");
  if (origine && origine !== url.origin) return json({ erreur: "Origine refusée." }, 403);
  const secret = secretDe(request), ip = request.headers.get("cf-connecting-ip") ?? "local";
  const rien = () => new Response(null, { status: 204 });
  const lien = url.pathname.endsWith("/lien");
  if (Number(request.headers.get("content-length") ?? 0) > POIDS_MAX) return json({ erreur: "Trop de séances d'un coup." }, 413);

  if (url.pathname.startsWith("/api/montre/garmin")) {
    if (request.method !== "GET") return json({ erreur: "Demande inconnue." }, 405);
    if (url.pathname.endsWith("/seance.fit")) {
      const f = await fichierGarmin(db, secret, url.searchParams);
      if (typeof f === "number") return json({ erreur: f === 401 ? "Montre inconnue." : "Séance inconnue." }, f);
      return new Response(f.octets, { headers: { "content-type": "application/vnd.ant.fit", "content-disposition": `attachment; filename="${f.nom}"`, "cache-control": "no-store" } });
    }
    const r = await listeGarmin(db, secret, Number(url.searchParams.get("version") ?? 0));
    return r ? json(r) : json({ erreur: "Montre inconnue." }, 401);
  }
  if (!lien && request.method === "POST") {
    const r = await donnerCode(db, secret, ip);
    return "erreur" in r ? json({ erreur: r.erreur }, r.status) : json(r);
  }
  if (!lien && request.method === "GET") {
    const r = await lireMontre(db, secret, Number(url.searchParams.get("version") ?? 0));
    return r ? json(r) : json({ erreur: "Montre inconnue." }, 404);
  }
  if (lien && request.method === "POST") {
    const d = await corps(request);
    const r = await relier(db, String(d.code ?? "").replace(/\s/g, ""), d.seances, ip);
    return "erreur" in r ? json({ erreur: r.erreur }, r.status) : json(r);
  }
  if (lien && request.method === "PUT") {
    const r = await envoyer(db, secret, (await corps(request)).seances);
    return r ? json({ erreur: r.erreur }, r.status) : rien();
  }
  if (lien && request.method === "DELETE") return await detacher(db, secret), rien();
  return json({ erreur: "Demande inconnue." }, 405);
}

export async function traiter(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const methode = request.method;
  const db = env.DB;

  if (url.pathname === "/api/modifs") {
    if (methode !== "GET") return json({ erreur: "Demande inconnue." }, 405);
    return json(db ? await lireTout(db) : {});
  }
  if (url.pathname === "/api/vues") {
    if (methode !== "GET") return json({ erreur: "Demande inconnue." }, 405);
    const r = json(db ? await lirePopularite(db) : {});
    // la popularité bouge lentement : 5 minutes de cache suffisent
    r.headers.set("cache-control", "public, max-age=300");
    return r;
  }
  const vue = /^\/api\/vues\/([^/]+)$/.exec(url.pathname);
  if (vue) {
    if (methode !== "POST") return json({ erreur: "Demande inconnue." }, 405);
    const origine = request.headers.get("origin");
    if (origine && origine !== url.origin) return json({ erreur: "Origine refusée." }, 403);
    if (!ID_VUE.test(vue[1]) || (db && !(await compterVue(db, vue[1])))) return json({ erreur: "Séance inconnue." }, 404);
    return new Response(null, { status: 204 });
  }
  if (/^\/api\/montre(\/lien|\/garmin(\/seance\.fit)?)?$/.test(url.pathname)) return montre(request, url, db);
  if (/^\/api\/perso(\/|$)/.test(url.pathname)) {
    if (!db) return json({ erreur: "Les séances personnelles ne sont pas encore configurées." }, 503);
    const origine = request.headers.get("origin");
    if (origine && origine !== url.origin) return json({ erreur: "Origine refusée." }, 403);
    return oubien(perso(request, url.pathname, db, () => corpsLimite(request)));
  }
  if (!url.pathname.startsWith("/admin/api/")) return json({ erreur: "Demande inconnue." }, 404);
  if (!db) return json({ erreur: "L'espace entraîneurs n'est pas encore configuré (base D1 « DB » manquante)." }, 503);

  // une écriture ne peut venir que d'une page du site lui-même
  const origine = request.headers.get("origin");
  if (methode !== "GET" && origine && origine !== url.origin) return json({ erreur: "Origine refusée." }, 403);

  const [quoi, cle, action] = url.pathname.slice("/admin/api/".length).split("/").map(decodeURIComponent);
  const secure = url.protocol === "https:";

  if (quoi === "connexion" && methode === "POST") {
    const d = await corps(request);
    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    const r = await connecter(db, env, normaliser(d.identifiant), String(d.motDePasse ?? ""), ip);
    if ("erreur" in r) return json({ erreur: r.erreur }, r.status);
    const res = json(await avecPhoto(db, r.compte));
    res.headers.append("set-cookie", cookieSession(r.jeton, secure));
    return res;
  }
  if (quoi === "deconnexion" && methode === "POST") {
    await deconnecter(db, request);
    const res = json({});
    res.headers.append("set-cookie", cookieEfface(secure));
    return res;
  }

  const compte = await compteConnecte(db, env, request);
  if (!compte) return json({ erreur: "Connecte-toi pour continuer." }, 401);

  if (quoi === "moi" && methode === "GET") return json(await avecPhoto(db, compte));

  if (quoi === "profil" && methode === "PUT") {
    const erreur = await changerNom(db, compte, String((await corps(request)).nom ?? ""));
    return erreur ? json({ erreur }, 400) : json(await avecPhoto(db, (await compteConnecte(db, env, request))!));
  }

  if (quoi === "photo" && (methode === "PUT" || methode === "DELETE")) {
    const image = methode === "PUT" ? String((await corps(request)).image ?? "") : null;
    const erreur = await changerPhoto(db, compte.identifiant, image);
    return erreur ? json({ erreur }, 400) : json(await avecPhoto(db, compte));
  }

  if (quoi === "mot-de-passe" && methode === "PUT") {
    if (compte.admin) return json({ erreur: "Le mot de passe administrateur se change dans les réglages Cloudflare." }, 400);
    const d = await corps(request);
    if (!(await bonMotDePasse(db, compte.identifiant, String(d.ancien ?? "")))) return json({ erreur: "Mot de passe actuel incorrect." }, 400);
    const erreur = await changerMotDePasse(db, compte.identifiant, String(d.nouveau ?? ""));
    if (erreur) return json({ erreur }, 400);
    // la session en cours a été fermée avec les autres : on en rouvre une
    const r = await connecter(db, env, compte.identifiant, String(d.nouveau), request.headers.get("cf-connecting-ip") ?? "local");
    const res = json({});
    if (!("erreur" in r)) res.headers.append("set-cookie", cookieSession(r.jeton, secure));
    return res;
  }

  if (quoi === "nouvelle" && methode === "POST") {
    const seance = await corps(request);
    const id = await nouvelId(db);
    const complete = { ...seance, id: String(id), numero: id };
    const meta = await ecrire(db, `s:${id}`, complete, compte.nom);
    return json({ cle: `s:${id}`, donnees: complete, ...meta });
  }

  if (quoi === "soumises" && !cle && methode === "GET") return json(await soumises(db));
  if (quoi === "soumises" && cle && /^(accepter|refuser|proposer)$/.test(action ?? "") && methode === "POST")
    return oubien(corpsLimite(request).then((d) => repondre(db, compte.nom, cle, action, d)));

  if (quoi === "modifs" && cle && CLE.test(cle)) {
    if (methode === "PUT") {
      const donnees = await corps(request);
      if (!Object.keys(donnees).length) return json({ erreur: "Séance vide." }, 400);
      const meta = await ecrire(db, cle, donnees, compte.nom);
      return json({ cle, donnees, ...meta });
    }
    if (methode === "DELETE") {
      await effacer(db, cle, compte.nom);
      if (cle.startsWith("s:")) await depublier(db, cle, compte.nom);
      return json({ cle });
    }
  }

  if (quoi === "comptes") {
    if (!compte.admin) return json({ erreur: "Réservé à l'administrateur." }, 403);
    if (methode === "GET" && !cle) return json(await listerComptes(db));
    if (methode === "POST" && !cle) {
      const d = await corps(request);
      const erreur = await creerCompte(db, env, normaliser(d.identifiant), String(d.nom ?? "").trim(), String(d.motDePasse ?? ""));
      return erreur ? json({ erreur }, 400) : json(await listerComptes(db));
    }
    if (methode === "PUT" && cle) {
      const erreur = await changerMotDePasse(db, normaliser(cle), String((await corps(request)).motDePasse ?? ""));
      return erreur ? json({ erreur }, 400) : json(await listerComptes(db));
    }
    if (methode === "DELETE" && cle) {
      await supprimerCompte(db, normaliser(cle));
      return json(await listerComptes(db));
    }
  }
  return json({ erreur: "Demande inconnue." }, 404);
}
