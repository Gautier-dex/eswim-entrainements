// GET /api/vues : la popularité de chaque séance (voir functions/_lib/vues.ts), lue par tout le monde.
// Gardée 5 minutes dans le cache de Cloudflare : la base n'est relue qu'une fois par période, quel que soit le nombre de visites.
import { traiter } from "../_lib/api";
import type { Env } from "../_lib/modifs";

export const onRequestGet = async ({ request, env, waitUntil }: { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }) => {
  const cache = typeof caches === "undefined" ? null : (caches as unknown as { default: Cache }).default;
  const cle = new Request(new URL("/api/vues", request.url).toString());
  const gardee = await cache?.match(cle);
  if (gardee) return gardee;
  const r = await traiter(request, env);
  if (r.ok && cache) waitUntil(cache.put(cle, r.clone()));
  return r;
};
