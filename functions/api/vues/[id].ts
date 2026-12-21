// POST /api/vues/<numéro> : compte une vue de la séance, sans rien garder de qui l'a ouverte (voir functions/_lib/vues.ts).
import { traiter } from "../../_lib/api";
import type { Env } from "../../_lib/modifs";

export const onRequestPost = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
