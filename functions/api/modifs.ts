// GET /api/modifs : les séances modifiées ou ajoutées par les entraîneurs, lues par tout le monde.
import { traiter } from "../_lib/api";
import type { Env } from "../_lib/modifs";

export const onRequestGet = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
