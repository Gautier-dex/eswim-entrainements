/**
 * « Envoyer sur ma montre » : la montre affiche un code, on le tape une fois dans la vue « Favoris », et les favoris de
 * cet appareil y arrivent. Ensuite ils la suivent tout seuls : chaque changement est renvoyé, tout de suite ou au
 * retour du réseau. L'autre bout est dans functions/_lib/montres.ts, montre-essai/ (Samsung) et montre-garmin/.
 * Chargé à part, seulement dans la vue « Favoris » ou quand une montre est déjà reliée.
 */
import { quand, svg } from "./commun";
import { ANGLAIS, bi } from "./langue";
import { derouler } from "./derouler.ts";
import { partiesDe } from "./fit.ts";
import type { Seance } from "./types";

/** Le secret de la liaison et le dernier envoi, gardés sur l'appareil (main.ts lit seulement s'il y en a un). */
export const LIEN = "eswim-montre";
/** Même limite que le serveur (functions/_lib/montres.ts). */
const MAX_SEANCES = 30;

interface Lien {
  cle: string;
  /** ce qui est sur la montre : combien de séances, depuis quand, et l'empreinte de leur contenu */
  nb: number;
  quand: string;
  empreinte: string;
  /** « attente » : pas de réseau, à renvoyer ; « perdue » : la montre a été reliée à un autre appareil, ou oubliée */
  souci?: "attente" | "perdue";
}
export interface FavoriComplet {
  /** « 105 », ou « 105:2000 » pour une version courte */
  id: string;
  seance: Seance;
}
interface Contexte {
  place: HTMLElement;
  favoris: () => FavoriComplet[];
  annoncer: (texte: string) => void;
  /** parler aussi des montres Garmin, encore à l'essai */
  garmin: boolean;
  /** la fenêtre qui explique comment mettre l'appli sur une Galaxy Watch */
  installer: () => void;
}

const ICONE_MONTRE = svg(`<circle cx="12" cy="12" r="5.5"/><path d="M9 7l.6-3.5h4.8L15 7M9 17l.6 3.5h4.8L15 17M12 9.8V12l1.5 1"/>`, 22);

let ctx: Contexte;
let formulaire = false;
let dessin = "";

function lireLien(): Lien | null {
  try {
    const l = JSON.parse(localStorage.getItem(LIEN) ?? "null");
    return typeof l?.cle === "string" ? l : null;
  } catch {
    return null;
  }
}
function garderLien(l: Lien | null) {
  if (l) localStorage.setItem(LIEN, JSON.stringify(l));
  else localStorage.removeItem(LIEN);
  rendre();
}

/** `parties` : en combien d'entraînements une montre Garmin la reçoit, selon le bassin (compté ici, trop long pour le serveur). */
const seancesMontre = () =>
  ctx.favoris().slice(0, MAX_SEANCES).map((f) => {
    const s = derouler(f.seance, f.id);
    return { ...s, parties: { 25: partiesDe(s, 25).length, 50: partiesDe(s, 50).length } };
  });
/** Assez pour voir qu'une séance a changé ; rien à protéger ici. */
function empreinte(texte: string) {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) h = (h * 33 + texte.charCodeAt(i)) >>> 0;
  return `${texte.length}-${h}`;
}

/** Appelle le serveur ; échoue s'il n'a pas répondu. */
async function appeler(methode: string, cle: string | null, corps?: unknown): Promise<{ statut: number; donnees: { cle?: string; erreur?: string } }> {
  const r = await fetch("/api/montre/lien", {
    method: methode,
    headers: { ...(corps ? { "content-type": "application/json" } : {}), ...(cle ? { authorization: `Bearer ${cle}` } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
    cache: "no-store",
  });
  return { statut: r.status, donnees: await r.json().catch(() => ({})) };
}

// ---------- Envoi ----------

let minuterie = 0;
let enCours: Promise<void> = Promise.resolve();

/** Renvoie les favoris à la montre reliée, s'ils ont changé. Plusieurs changements d'affilée font un seul envoi. */
export function envoyer(delai = 600) {
  clearTimeout(minuterie);
  minuterie = window.setTimeout(() => (enCours = enCours.then(envoyerMaintenant)), delai);
}

async function envoyerMaintenant() {
  const lien = lireLien();
  if (!lien || lien.souci === "perdue") return;
  const seances = seancesMontre(), marque = empreinte(JSON.stringify(seances));
  if (marque === lien.empreinte) return lien.souci && garderLien({ ...lien, souci: undefined });
  let statut = 0;
  try {
    statut = (await appeler("PUT", lien.cle, { seances })).statut;
  } catch {
    // sans réseau : le prochain passage, ou le retour du réseau, s'en chargera
  }
  if (lireLien()?.cle !== lien.cle) return; // détachée ou reliée à nouveau entre-temps
  if (statut === 204) garderLien({ cle: lien.cle, nb: seances.length, quand: new Date().toISOString(), empreinte: marque });
  else garderLien({ ...lien, souci: statut === 404 ? "perdue" : "attente" });
}

// ---------- Le bandeau ----------

const seancesTexte = (n: number) => (n > 1 ? `${n} ${bi("séances", "workouts")}` : n ? bi("1 séance", "1 workout") : bi("aucune séance", "no workouts"));

const INSTALLER = () => `<button type="button" class="link" data-montre="installer" aria-haspopup="dialog">${bi("Installer l'appli", "Install the app")}</button>`;

function html() {
  const lien = lireLien();
  if (formulaire)
    return `
      <form class="montre-form" novalidate>
        <span class="montre-icone">${ICONE_MONTRE}</span>
        <div class="montre-texte">
          <label class="montre-titre" for="montre-code">${bi("Tape le code de ta montre", "Type in the code from your watch")}</label>
          <p class="montre-infos" id="montre-aide">${
            ctx.garmin
              ? bi("Sur la montre, ouvre ESWIM : six chiffres s'affichent. Sur une Galaxy Watch, touche d'abord « Relier au téléphone ».", "On the watch, open ESWIM: six digits appear. On a Galaxy Watch, first tap “Relier au téléphone”.")
              : bi("Sur la montre, ouvre ESWIM et touche « Relier au téléphone » : six chiffres s'affichent.", "On the watch, open ESWIM and tap “Relier au téléphone”: six digits appear.")
          }</p>
        </div>
        <div class="montre-saisie">
          <input id="montre-code" name="code" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" aria-describedby="montre-aide montre-erreur" required>
          <button class="btn">${bi("Envoyer", "Send")}</button>
          <button type="button" class="link" data-montre="annuler">${bi("Annuler", "Cancel")}</button>
          ${INSTALLER()}
        </div>
        <p class="montre-erreur" id="montre-erreur" role="alert"></p>
      </form>`;
  const bandeau = (titre: string, infos: string, action: string) => `
      <span class="montre-icone">${ICONE_MONTRE}</span>
      <div class="montre-texte"><p class="montre-titre">${titre}</p><p class="montre-infos">${infos}</p></div>
      ${action}`;
  if (!lien)
    return bandeau(
      bi("Tes favoris au poignet", "Your favorites on your wrist"),
      ctx.garmin
        ? bi("Avec l'appli ESWIM, sur une Galaxy Watch 4 ou plus récente et sur certaines Garmin.", "With the ESWIM app, on a Galaxy Watch 4 or newer and on some Garmin watches. The app is in French for now.")
        : bi("Avec l'appli ESWIM, sur une Galaxy Watch 4 ou plus récente.", "With the ESWIM app, on a Galaxy Watch 4 or newer. The app is in French for now."),
      `<div class="montre-actions"><button type="button" class="btn btn-ghost" data-montre="relier">${bi("Envoyer sur ma montre", "Send to my watch")}</button>${INSTALLER()}</div>`,
    );
  if (lien.souci === "perdue")
    return bandeau(
      bi("Ta montre n'est plus reliée à cet appareil", "Your watch is no longer linked to this device"),
      bi("Elle garde les séances qu'elle a déjà. Relie-la à nouveau pour lui envoyer tes favoris.", "It keeps the workouts it already has. Link it again to send it your favorites."),
      `<button type="button" class="btn" data-montre="relier">${bi("Relier ma montre", "Link my watch")}</button>`,
    );
  const total = ctx.favoris().length;
  const infos =
    lien.souci === "attente"
      ? bi("Tes derniers changements partiront dès que le réseau revient.", "Your latest changes will be sent as soon as you're back online.")
      : `${seancesTexte(lien.nb)}, ${bi("à jour", "updated")} ${quand(lien.quand)}. ${
          total > MAX_SEANCES ? bi(`La montre garde tes ${MAX_SEANCES} derniers favoris.`, `The watch keeps your ${MAX_SEANCES} latest favorites.`) : bi("Les prochains suivront tout seuls.", "The next ones will follow on their own.")
        }`;
  return bandeau(bi("Tes favoris vont sur ta montre", "Your favorites go to your watch"), infos.charAt(0).toUpperCase() + infos.slice(1), `<button type="button" class="link" data-montre="detacher">${bi("Détacher la montre", "Unlink the watch")}</button>`);
}

/** Redessine le bandeau seulement s'il change : une saisie en cours n'est pas effacée. */
function rendre() {
  const neuf = html();
  if (neuf === dessin) return;
  dessin = neuf;
  ctx.place.innerHTML = neuf;
}

/** Le serveur (functions/_lib/montres.ts) explique ses refus en français ; sur la page anglaise, on les dit d'après leur statut. */
const REFUS: Record<number, string> = {
  400: "These workouts can't go on the watch.",
  404: "That code isn't right, or it has changed. Check the one on the watch.",
  429: "Too many tries. Try again in a few minutes.",
};

async function relier(form: HTMLFormElement) {
  const champ = form.querySelector("input")!, erreur = form.querySelector(".montre-erreur")!, bouton = form.querySelector<HTMLButtonElement>(".btn")!;
  const code = champ.value.replace(/\D/g, "");
  const refuser = (texte: string) => {
    erreur.textContent = texte;
    champ.setAttribute("aria-invalid", "true");
    champ.focus();
    champ.select();
  };
  if (code.length !== 6) return refuser(bi("Il faut les six chiffres affichés sur la montre.", "Enter the six digits shown on the watch."));
  erreur.textContent = "";
  champ.removeAttribute("aria-invalid");
  bouton.disabled = true;
  bouton.textContent = bi("Envoi…", "Sending…");
  const seances = seancesMontre();
  try {
    const r = await appeler("POST", null, { code, seances });
    if (!r.donnees.cle) return refuser((ANGLAIS ? REFUS[r.statut] : r.donnees.erreur) ?? bi("Le site n'a pas pu répondre. Réessaie dans un instant.", "The site couldn't answer. Try again in a moment."));
    formulaire = false;
    garderLien({ cle: r.donnees.cle, nb: seances.length, quand: new Date().toISOString(), empreinte: empreinte(JSON.stringify(seances)) });
    ctx.annoncer(
      seances.length > 1
        ? bi(`C'est fait : ${seances.length} séances sont sur ta montre.`, `Done: ${seances.length} workouts are on your watch.`)
        : bi("C'est fait : ta séance est sur ta montre.", "Done: your workout is on your watch."),
    );
    ctx.place.focus({ preventScroll: true });
  } catch {
    refuser(bi("Pas de connexion à Internet. Réessaie dans un instant.", "No internet connection. Try again in a moment."));
  } finally {
    bouton.disabled = false;
    bouton.textContent = bi("Envoyer", "Send");
  }
}

async function detacher() {
  const lien = lireLien();
  clearTimeout(minuterie);
  garderLien(null);
  ctx.annoncer(bi("Montre détachée. Elle garde les séances qu'elle a déjà.", "Watch unlinked. It keeps the workouts it already has."));
  ctx.place.focus({ preventScroll: true });
  // sans réseau, la montre garde simplement ce qu'elle a : cet appareil ne lui enverra plus rien
  if (lien) await appeler("DELETE", lien.cle).catch(() => {});
}

/** Branche le bandeau (une seule fois), puis le montre ou le cache. */
export function montrer(contexte: Contexte, visible: boolean) {
  if (!ctx) {
    ctx = contexte;
    ctx.place.tabIndex = -1;
    ctx.place.addEventListener("click", (e) => {
      const quoi = (e.target as HTMLElement).closest<HTMLElement>("[data-montre]")?.dataset.montre;
      if (quoi === "detacher") return void detacher();
      if (quoi === "installer") return ctx.installer();
      if (quoi !== "relier" && quoi !== "annuler") return;
      formulaire = quoi === "relier";
      rendre();
      ctx.place.querySelector<HTMLElement>(formulaire ? "input" : "button")?.focus();
    });
    ctx.place.addEventListener("submit", (e) => {
      e.preventDefault();
      void relier(e.target as HTMLFormElement);
    });
    // « 482913 » s'écrit « 482 913 », comme sur la montre
    ctx.place.addEventListener("input", (e) => {
      const champ = e.target as HTMLInputElement;
      const fin = champ.selectionStart === champ.value.length;
      const chiffres = champ.value.replace(/\D/g, "").slice(0, 6);
      if (fin) champ.value = chiffres.length > 3 ? `${chiffres.slice(0, 3)} ${chiffres.slice(3)}` : chiffres;
    });
    addEventListener("online", () => envoyer(0));
    // détachée ou reliée dans un autre onglet
    addEventListener("storage", (e) => e.key === LIEN && rendre());
  }
  rendre();
  // rien à envoyer et rien de relié : la liste vide dit déjà quoi faire
  ctx.place.hidden = !visible || (!lireLien() && !ctx.favoris().length);
}
