// /api/perso/* : les séances personnelles des nageurs, ouvertes par leur code, voir functions/_lib/perso.ts.
import { traiter } from "../../_lib/api";
import type { Env } from "../../_lib/modifs";

export const onRequest = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
