import { defineConfig, type Plugin } from "vite";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import type { D1, Requete } from "./functions/_lib/modifs";

/**
 * En local (npm run dev), il n'y a pas de Cloudflare : ce petit serveur fait tourner la même API
 * (functions/_lib/api.ts) sur une base SQLite locale, .local/eswim.sqlite.
 * Compte administrateur local : « admin », mot de passe « admin-local ».
 */
function apiLocale(): Plugin {
  return {
    name: "api-locale",
    apply: "serve",
    async configureServer(server) {
      // importés ici seulement : le build sur Cloudflare n'en a pas besoin
      const { DatabaseSync } = await import("node:sqlite");
      const { traiter } = await server.ssrLoadModule("/functions/_lib/api.ts");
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

      server.middlewares.use(async (req, res, next) => {
        const chemin = (req.url ?? "").split("?")[0];
        if (chemin !== "/api/modifs" && !chemin.startsWith("/admin/api/")) return next();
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
        res.end(await r.text());
      });
    },
  };
}

export default defineConfig({
  plugins: [apiLocale()],
  build: {
    rollupOptions: {
      // deux pages : le catalogue public, et le même catalogue en mode entraîneur
      input: { main: resolve(__dirname, "index.html"), admin: resolve(__dirname, "admin/index.html") },
    },
  },
});
