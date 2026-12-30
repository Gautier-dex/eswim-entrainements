import { defineConfig, minify, runnerImport, type Connect, type Plugin } from "vite";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import type { D1, Requete } from "./functions/_lib/modifs";

type Traiter = (requete: Request, env: unknown) => Promise<Response>;

/**
 * En local, il n'y a pas de Cloudflare : ce petit serveur fait tourner la même API
 * (functions/_lib/api.ts) sur une base SQLite locale, .local/eswim.sqlite.
 * Compte administrateur local : « admin », mot de passe « admin-local ».
 * Il sert avec `npm run dev` et avec `npm run preview` (le site construit, service worker compris).
 */
function apiLocale(): Plugin {
  async function brancher(middlewares: Connect.Server, traiter: Traiter) {
    // importé ici seulement : le build sur Cloudflare n'en a pas besoin
    const { DatabaseSync } = await import("node:sqlite");
    mkdirSync(resolve(__dirname, ".local"), { recursive: true });
    const base = new DatabaseSync(resolve(__dirname, ".local/eswim.sqlite"));

    // le strict nécessaire de l'API D1 de Cloudflare, par-dessus node:sqlite
    const requete = (sql: string, valeurs: unknown[] = []): Requete & { bind(...v: unknown[]): Requete } => ({
      bind: (...v: unknown[]) => requete(sql, v),
      run: async () => base.prepare(sql).run(...(valeurs as never[])),
      all: async <T,>() => ({ results: base.prepare(sql).all(...(valeurs as never[])) as T[] }),
      first: async <T,>() => (base.prepare(sql).get(...(valeurs as never[])) as T | undefined) ?? null,
    });
    const DB: D1 = {
      prepare: (sql) => requete(sql),
      batch: async (s) => {
        for (const r of s) await r.run();
        return [];
      },
    };
    const env = { DB, ADMIN_IDENTIFIANT: "admin", ADMIN_MOT_DE_PASSE: "admin-local" };

    middlewares.use(async (req, res, next) => {
      const chemin = (req.url ?? "").split("?")[0];
      if (!/^\/api\/(modifs|vues|montre|perso)(\/|$)/.test(chemin) && !chemin.startsWith("/admin/api/")) return next();
      let texte = "";
      for await (const c of req) texte += c;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const requete = new Request(`http://${req.headers.host}${req.url}`, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : texte,
      });
      const r: Response = await traiter(requete, env);
      res.statusCode = r.status;
      r.headers.forEach((v, k) => res.setHeader(k, k === "set-cookie" ? r.headers.getSetCookie() : v));
      res.end(new Uint8Array(await r.arrayBuffer()));
    });
  }

  return {
    name: "api-locale",
    apply: "serve",
    async configureServer(server) {
      const { traiter } = await server.ssrLoadModule("/functions/_lib/api.ts");
      await brancher(server.middlewares, traiter);
    },
    async configurePreviewServer(server) {
      const { module } = await runnerImport<{ traiter: Traiter }>(resolve(__dirname, "functions/_lib/api.ts"));
      await brancher(server.middlewares, module.traiter);
    },
  };
}

/**
 * Hors ligne, au bord du bassin : au build, src/sw.js devient /sw.js, précédé de la liste des fichiers à garder
 * sur l'appareil (page du catalogue, JS, CSS et polices hachés, tout public/ : logo, icônes, manifeste, séances) et d'un
 * numéro de version tiré de leur contenu. Jamais la page /admin/.
 */
function horsLigne(): Plugin {
  let base = "/";
  let dossierPublic = "";
  return {
    name: "hors-ligne",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      base = config.base;
      dossierPublic = config.publicDir;
    },
    generateBundle(_, bundle) {
      const empreinte = createHash("sha256");
      const fichiers: string[] = [];
      const garder = (nom: string, contenu: string | Uint8Array) => {
        fichiers.push(base + nom.replace(/(^|\/)index\.html$/, "$1"));
        empreinte.update(nom).update(contenu);
      };
      for (const [nom, f] of Object.entries(bundle)) {
        if (nom.startsWith("admin/") || nom.endsWith(".map")) continue;
        garder(nom, f.type === "chunk" ? f.code : f.source);
      }
      // public/ est recopié tel quel dans dist/ ; _headers, _redirects… sont pour Cloudflare, l'appli de la montre est à télécharger
      for (const nom of readdirSync(dossierPublic, { recursive: true, encoding: "utf8" }).sort()) {
        const chemin = resolve(dossierPublic, nom);
        const url = nom.replaceAll("\\", "/");
        if (statSync(chemin).isDirectory() || /(^|\/)[._]/.test(url) || url === "sw.js" || /(^|\/)404\.html$|\.apk$/.test(url)) continue;
        garder(url, readFileSync(chemin));
      }
      const modele = readFileSync(resolve(__dirname, "src/sw.js"), "utf8");
      empreinte.update(modele);
      const version = empreinte.digest("hex").slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const HORS_LIGNE = ${JSON.stringify({ version, fichiers }, null, 2)};\n\n${modele}`,
      });
    },
  };
}

/** Au build, src/secours.js passe en tête de toutes les pages, sans ses commentaires : il recharge une page restée vide. */
function secours(): Plugin {
  return {
    name: "secours",
    apply: "build",
    async transformIndexHtml(html) {
      const { code } = await minify("secours.js", readFileSync(resolve(__dirname, "src/secours.js"), "utf8"));
      const encodage = '<meta charset="UTF-8" />'; // il doit rester tout au début de la page
      if (!html.includes(encodage)) throw new Error(`secours : ${encodage} est introuvable`);
      return html.replace(encodage, () => `${encodage}\n    <script>${code.trim()}</script>`);
    },
  };
}

export default defineConfig({
  plugins: [apiLocale(), horsLigne(), secours()],
  build: {
    rollupOptions: {
      // trois pages : le catalogue public, le même en anglais, et le même en mode entraîneur
      input: { main: resolve(__dirname, "index.html"), en: resolve(__dirname, "en/index.html"), admin: resolve(__dirname, "admin/index.html") },
    },
  },
});
