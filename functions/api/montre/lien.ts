// /api/montre/lien : ce que le site envoie à la montre reliée, voir functions/_lib/montres.ts.
import { traiter } from "../../_lib/api";
import type { Env } from "../../_lib/modifs";

export const onRequest = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
