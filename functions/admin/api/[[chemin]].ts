// /admin/api/* : connexion des entraîneurs, comptes, enregistrement des séances (voir functions/_lib/api.ts).
import { traiter } from "../../_lib/api";
import type { Env } from "../../_lib/modifs";

export const onRequest = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
