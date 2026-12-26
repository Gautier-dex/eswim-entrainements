// /api/montre : ce que demande la montre (un code, ses séances, l'oubli), voir functions/_lib/montres.ts.
import { traiter } from "../_lib/api";
import type { Env } from "../_lib/modifs";

export const onRequest = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
