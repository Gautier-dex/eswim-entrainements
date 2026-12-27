/**
 * Les séances que la montre montre tant qu'elle n'est pas reliée au site : quelques vraies séances, déroulées comme
 * le site le fait pour les favoris (src/derouler.ts).
 * Usage : node montre-essai/seances.mts   (écrit montre-essai/assets/seances.json)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { derouler } from "../src/derouler.ts";
import type { Seance } from "../src/types.ts";

const CHOISIES = ["2152", "2089", "2505", "2477"];

const toutes: Seance[] = ["seances", "seances-web", "seances-instagram"].flatMap((f) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url), "utf8")));
const sortie = CHOISIES.map((id) => derouler(toutes.find((x) => String(x.id) === id)!));
writeFileSync(new URL("assets/seances.json", import.meta.url), JSON.stringify(sortie));
for (const s of sortie) {
  console.log(`\n${s.titre} · ${s.m} m · ${s.duree}`);
  for (const e of s.etapes)
    console.log(`  ${e.tours > 1 ? `[${e.tour}/${e.tours}] ` : ""}${e.fois} × ${e.m} | ${e.nage || "-"} | ${e.titre} | ${e.consigne} | ${e.parts.map((p) => `${p.m} ${p.titre} (${p.nage || "-"})`).join(" + ")} | repos ${e.repos}${e.apres === undefined ? "" : `, puis ${e.apres}`}`);
}
