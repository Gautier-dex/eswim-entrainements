/**
 * Le service worker d'ESWIM : après une première visite, le catalogue, les fiches et le mode bassin
 * s'ouvrent aussi sans réseau, au bord de la piscine.
 *
 * Au build, vite.config.ts (plugin « hors-ligne ») publie ce fichier en /sw.js et place devant
 * `const HORS_LIGNE = { version, fichiers, polices }` : la liste des fichiers du site à garder et un numéro de
 * version tiré de leur contenu. Une mise en ligne qui change un seul fichier change donc /sw.js : le navigateur
 * installe la nouvelle version, qui télécharge une copie complète, prend la main tout de suite et efface l'ancienne.
 *
 *   - pages du catalogue : le réseau d'abord (3 s au plus), sinon la copie ;
 *   - séances (data/*.json) : la copie tout de suite, et une mise à jour en arrière-plan ;
 *   - JS, CSS, logo, icônes, manifeste, polices : la copie ;
 *   - jamais de copie : /admin/ (pages et API) ni /api/ (les modifications des entraîneurs), toujours le réseau.
 *
 * Pas de service worker en développement (npm run dev) : main.ts ne l'enregistre qu'après un build.
 */
/* global HORS_LIGNE */

const CACHE = `eswim-${HORS_LIGNE.version}`;
/**
 * Une seule copie par adresse : on ignore « Vary » (un serveur peut répondre « Vary: Origin », et une balise
 * <script crossorigin> envoie l'en-tête Origin, ce qui ferait manquer la copie).
 */
const UNE_COPIE = { ignoreVary: true };
/** Une piscine où le réseau traîne : au-delà, on ouvre la copie plutôt que d'attendre. */
const ATTENTE_MAX = 3000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Tout ou rien : une copie incomplète ne servirait à rien sans réseau (le navigateur réessaiera à la
      // prochaine visite). « no-cache » : on vérifie auprès du serveur, sans retélécharger ce qui n'a pas changé.
      await cache.addAll(HORS_LIGNE.fichiers.map((f) => new Request(f, { cache: "no-cache" })));
      // les polices en plus ; sans elles, le site s'affiche quand même, avec celles de l'appareil
      await garderPolices(cache).catch(() => {});
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const nom of await caches.keys()) if (nom.startsWith("eswim-") && nom !== CACHE) await caches.delete(nom);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const requete = event.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);

  if (url.origin === self.location.origin) {
    const chemin = url.pathname;
    // l'API (modifications des entraîneurs, comptes) : le navigateur s'en occupe seul, comme sans service worker
    if (chemin.startsWith("/api/") || chemin.startsWith("/admin/api/")) return;
    // l'espace entraîneurs : toujours le réseau ; sans réseau, une page qui le dit et ramène au catalogue
    if (chemin === "/admin" || chemin.startsWith("/admin/")) {
      if (requete.mode === "navigate") event.respondWith(fetch(requete).catch(pageSansReseau));
      return;
    }
    if (requete.mode === "navigate") return event.respondWith(pageDuCatalogue(requete));
    if (chemin.startsWith("/data/")) return event.respondWith(seances(event, url));
    if (HORS_LIGNE.fichiers.includes(chemin)) return event.respondWith(copieDabord(requete));
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(police(event, requete));
  }
});

/** La page du catalogue : la dernière mise en ligne si le réseau répond vite, sinon la copie de cette version. */
async function pageDuCatalogue(requete) {
  const reseau = fetch(requete);
  reseau.catch(() => {}); // la copie a peut-être déjà répondu : pas d'erreur « non gérée »
  const tropLong = new Promise((fini) => setTimeout(fini, ATTENTE_MAX));
  try {
    const r = await Promise.race([reseau, tropLong]);
    if (r && r.status < 500) return r;
  } catch {
    // pas de réseau
  }
  // la copie de la page n'est jamais remplacée par celle du réseau : elle va avec les JS et CSS de sa version
  const copie = await (await caches.open(CACHE)).match("/", UNE_COPIE);
  return copie ?? reseau;
}

/** Les séances : la copie tout de suite (rien à attendre au bord du bassin), et on la remet à jour en arrière-plan. */
async function seances(event, url) {
  const cache = await caches.open(CACHE);
  const cle = url.origin + url.pathname;
  const copie = await cache.match(cle, UNE_COPIE);
  if (!copie) {
    const r = await fetch(cle);
    if (r.ok) event.waitUntil(cache.put(cle, r.clone()));
    return r;
  }
  event.waitUntil(rafraichir(cache, cle, copie).catch(() => {}));
  return copie;
}

/** Demande au serveur si le fichier a changé (ETag) : s'il n'a pas changé, rien ne se télécharge (réponse 304). */
async function rafraichir(cache, cle, copie) {
  const etag = copie.headers.get("etag");
  const r = await fetch(cle, etag ? { headers: { "if-none-match": etag } } : { cache: "no-cache" });
  if (r.ok) await cache.put(cle, r);
}

async function copieDabord(requete) {
  const copie = await (await caches.open(CACHE)).match(requete, { ...UNE_COPIE, ignoreSearch: true });
  return copie ?? fetch(requete);
}

/** Barlow Condensed et Lexend, chez Google Fonts : la copie, sinon le réseau (et on garde ce qui arrive). */
async function police(event, requete) {
  const cache = await caches.open(CACHE);
  const copie = await cache.match(requete.url, UNE_COPIE);
  if (copie) return copie;
  const r = await fetch(requete);
  if (r.ok) event.waitUntil(cache.put(requete.url, r.clone()));
  return r;
}

/** À l'installation : la feuille de Google Fonts lue par index.html, et chaque fichier de police qu'elle cite. */
async function garderPolices(cache) {
  for (const url of HORS_LIGNE.polices) {
    const feuille = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!feuille.ok) continue;
    const css = await feuille.clone().text();
    const fichiers = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
    await Promise.all(
      fichiers.map(async (f) => {
        const r = await fetch(f, { mode: "cors", credentials: "omit" });
        if (r.ok) await cache.put(f, r);
      }),
    );
    await cache.put(url, feuille);
  }
}

function pageSansReseau() {
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#063049">
<title>Pas de réseau · ESWIM</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #063049; color: #e4f2f7;
    font: 1.05rem/1.5 Lexend, system-ui, sans-serif; text-align: center; padding: 1.5rem; box-sizing: border-box; }
  h1 { font-size: 1.5rem; margin: 0 0 .5rem; }
  p { margin: 0 0 1.25rem; max-width: 26rem; }
  a { display: inline-block; background: #7ddcec; color: #063049; font-weight: 600; text-decoration: none;
    padding: .7rem 1.2rem; border-radius: 999px; }
</style>
</head>
<body>
<main>
<h1>Pas de réseau</h1>
<p>L'espace entraîneurs a besoin d'Internet. Les séances, elles, restent consultables sans réseau.</p>
<a href="/">Revenir au catalogue</a>
</main>
</body>
</html>`;
  return new Response(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
}
