// /api/montre/garmin : la liste légère et les entraînements de l'appli pour montres Garmin, voir functions/_lib/garmin.ts.
import { traiter } from "../../../_lib/api";
import type { Env } from "../../../_lib/modifs";

export const onRequest = ({ request, env }: { request: Request; env: Env }) => traiter(request, env);
