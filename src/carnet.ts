/**
 * Le carnet d'un nageur : les séances qu'il a écrites, ouvertes par son code personnel. Elles sont sur le serveur
 * (functions/_lib/perso.ts), et l'appareil en garde une copie, avec le code, pour les lire aussi sans réseau.
 */
import { ANGLAIS, bi } from "./langue";
import type { Seance } from "./types";

export type EtatPerso = "privee" | "soumise" | "refusee" | "modifs" | "publique" | "retiree";
export interface Perso {
  id: string;
  etat: EtatPerso;
  /** Augmente à chaque changement : le serveur refuse ce qui vient d'une page en retard. */
  version: number;
  maj: string;
  seance: Seance;
  /** Le prénom ou pseudo donné en la soumettant. */
  nom: string;
  soumise: string | null;
  /** Qui a répondu, son mot, et quand. */
  coach: string | null;
  message: string | null;
  reponse: string | null;
  /** La version corrigée par le coach. */
  proposition: Seance | null;
  /** Son numéro dans le catalogue, une fois acceptée. */
  publique: number | null;
}

export const CARNET = "eswim-perso";
interface Carnet {
  code: string;
  /** Le dernier nom donné en soumettant, pour ne pas le retaper. */
  nom: string;
  seances: Perso[];
  /** Les réponses de coachs déjà lues sur cet appareil. */
  lues: string[];
}
const vide = (): Carnet => ({ code: "", nom: "", seances: [], lues: [] });

function lire(): Carnet {
  try {
    const c = JSON.parse(localStorage.getItem(CARNET) ?? "null");
    if (typeof c?.code !== "string" || !Array.isArray(c.seances)) return vide();
    return {
      code: c.code,
      nom: typeof c.nom === "string" ? c.nom : "",
      seances: c.seances.filter((p: Perso) => typeof p?.id === "string" && Array.isArray(p.seance?.blocs)),
      lues: Array.isArray(c.lues) ? c.lues : [],
    };
  } catch {
    return vide();
  }
}

let carnet = lire();
/** Faux quand l'appareil refuse de stocker : le code affiché est alors le seul moyen de retrouver ses séances. */
export let garde = true;
/** Change à chaque écriture : une lecture partie avant ne doit pas remettre l'ancien texte. */
let ecritures = 0;

function garder(c: Carnet) {
  carnet = c;
  try {
    if (c.code) localStorage.setItem(CARNET, JSON.stringify(c));
    else localStorage.removeItem(CARNET);
    garde = true;
  } catch {
    garde = false;
  }
}

export const codePerso = () => carnet.code;
export const nomPerso = () => carnet.nom;
export const mesSeances = () => carnet.seances;
export const maSeance = (id: string) => carnet.seances.find((p) => p.id === id);
/** Le carnet a changé dans un autre onglet. */
export const relireCarnet = () => void (carnet = lire());

const marque = (p: Perso) => `${p.id}:${p.reponse}`;
/** Un coach a répondu, et l'auteur ne l'a pas encore lu ici. */
export const aLire = (p: Perso) => !!p.reponse && p.etat !== "soumise" && p.etat !== "privee" && !carnet.lues.includes(marque(p));
export function noterLue(p: Perso) {
  if (aLire(p)) garder({ ...carnet, lues: [marque(p), ...carnet.lues].slice(0, 100) });
}

/** Le serveur écrit ses messages en français : sur /en/, on dit l'essentiel d'après le numéro de l'erreur. */
const ERREURS: Record<number, string> = {
  404: "That code doesn't open anything. Check each character.",
  409: "This workout has changed in the meantime. Here is where it stands.",
  429: "Too many requests at once. Try again in a few minutes.",
};
class ErreurCarnet extends Error {
  constructor(readonly statut: number, message: string) {
    super(message);
  }
}

async function appeler<T>(methode: string, suite = "", corps?: object, code = carnet.code): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/perso${suite}`, {
      method: methode,
      headers: { ...(code ? { authorization: `Bearer ${code}` } : {}), ...(corps ? { "content-type": "application/json" } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ErreurCarnet(0, bi("Pas de connexion à Internet. Réessaie dans un instant.", "No internet connection. Try again in a moment."));
  }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new ErreurCarnet(r.status, ANGLAIS ? (ERREURS[r.status] ?? "Something went wrong. Try again in a moment.") : (d?.erreur ?? `Le serveur a répondu ${r.status}.`));
  return d as T;
}

/** Redemande le carnet au serveur. Rend vrai si quelque chose a changé. */
export async function rafraichirCarnet(): Promise<boolean> {
  if (!carnet.code) return false;
  const avant = ecritures, code = carnet.code;
  const { seances } = await appeler<{ seances: Perso[] }>("GET");
  if (avant !== ecritures || code !== carnet.code) return false;
  const etats = (l: Perso[]) => l.map((p) => `${p.id}:${p.version}`).join();
  if (etats(seances) === etats(carnet.seances)) return false;
  garder({ ...carnet, seances });
  return true;
}

/** Ouvre un autre carnet sur cet appareil, avec son code. */
export async function ouvrirCarnet(code: string) {
  const { seances } = await appeler<{ seances: Perso[] }>("GET", "", undefined, code);
  ecritures++;
  const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(?=.)/g, "$1-");
  garder({ ...vide(), code: propre, seances, nom: seances.find((p) => p.nom)?.nom ?? "" });
}
/** Retire le carnet de cet appareil ; il reste sur le serveur, et s'ouvre avec son code. */
export function oublierCarnet() {
  ecritures++;
  garder(vide());
}

/** Une écriture : la séance rendue par le serveur passe en tête du carnet. Refusée parce que la page était en retard : on relit. */
async function ecrire(methode: string, suite: string, corps?: object): Promise<Perso | undefined> {
  try {
    const { code, seance } = await appeler<{ code?: string; seance?: Perso }>(methode, suite, corps);
    ecritures++;
    const id = seance?.id ?? suite.slice(1, 17);
    garder({ ...carnet, code: code ?? carnet.code, seances: [...(seance ? [seance] : []), ...carnet.seances.filter((p) => p.id !== id)] });
    return seance;
  } catch (e) {
    if (e instanceof ErreurCarnet && (e.statut === 409 || e.statut === 404)) await rafraichirCarnet().catch(() => {});
    throw e;
  }
}

export const creer = async (seance: Seance) => (await ecrire("POST", "", { seance }))!;
export const corriger = async (p: Perso, seance: Seance) => (await ecrire("PUT", `/${p.id}`, { version: p.version, seance }))!;
export const supprimer = (p: Perso) => ecrire("DELETE", `/${p.id}`);
export async function soumettre(p: Perso, nom: string) {
  await ecrire("POST", `/${p.id}/soumettre`, { version: p.version, nom });
  garder({ ...carnet, nom: nom.trim() });
}
export const reprendre = (p: Perso) => ecrire("POST", `/${p.id}/retirer`, { version: p.version });
/** Prend la version du coach : elle est publiée tout de suite. */
export async function prendreVersion(p: Perso) {
  const apres = await ecrire("POST", `/${p.id}/prendre`, { version: p.version });
  if (apres) noterLue(apres);
  return apres!;
}
