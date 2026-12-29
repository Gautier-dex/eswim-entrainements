/**
 * « Envoyer sur ma montre » : la montre affiche un code, on le tape une fois dans la vue « Favoris », et les favoris de
 * cet appareil y arrivent. Ensuite ils la suivent tout seuls : chaque changement est renvoyé, tout de suite ou au
 * retour du réseau. On peut n'en envoyer que certains, et choisir leurs versions : c'est retenu avec les favoris (main.ts). L'autre bout est dans functions/_lib/montres.ts, montre-essai/ (Samsung) et montre-garmin/.
 * Chargé à part, seulement dans la vue « Favoris » ou quand une montre est déjà reliée.
 */
import { esc, quand, svg, typo } from "./commun";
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
type Version = "originale" | "2000" | "1000";
interface Choix {
  version: Version;
  /** « 105 », ou « 105:2000 » pour une version courte */
  id: string;
  seance: Seance;
  titre: string;
  distance: string;
  duree: string;
}
export interface FavoriComplet {
  cle: string;
  /** la version du favori */
  sienne: Choix;
  /** toutes celles qui existent, l'originale d'abord */
  choix: Choix[];
  /** celles que le nageur veut sur sa montre */
  montre: Choix[];
}
interface Contexte {
  place: HTMLElement;
  favoris: () => FavoriComplet[];
  /** retient les versions de chaque favori (sa `cle`) qui vont sur la montre ; faux si l'appareil refuse */
  choisir: (versions: Map<string, Version[]>) => boolean;
  annoncer: (texte: string) => void;
  /** parler aussi des montres Garmin, encore à l'essai */
  garmin: boolean;
  /** la fenêtre qui explique comment mettre l'appli sur une Galaxy Watch */
  installer: () => void;
}

const ICONE_MONTRE = svg(`<circle cx="12" cy="12" r="5.5"/><path d="M9 7l.6-3.5h4.8L15 7M9 17l.6 3.5h4.8L15 17M12 9.8V12l1.5 1"/>`, 22);

let ctx: Contexte;
/** « choix » : la liste à cocher ; « code » : la case du code ; sinon, le bandeau. */
let etape: "choix" | "code" | "" = "";
/** Ce qui est coché pendant l'étape « choix » : les `id`, donc une version chacun. */
let coches = new Set<string>();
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

/** Ce qui va sur la montre : les versions que le nageur a gardées, celles des favoris les plus récents s'il y en a trop. */
const pourMontre = () => ctx.favoris().flatMap((f) => f.montre).slice(0, MAX_SEANCES);
/** Avec un seul favori, sans version courte, il n'y a rien à choisir (sauf s'il a été décoché : il faut pouvoir le remettre). */
const aChoisir = () => ctx.favoris().length > 1 || ctx.favoris().some((f) => !f.montre.length || f.choix.length > 1);
const cochees = (f: FavoriComplet) => f.choix.filter((c) => coches.has(c.id));

/** `parties` : en combien d'entraînements une montre Garmin la reçoit, selon le bassin (compté ici, trop long pour le serveur). */
const seancesMontre = () =>
  pourMontre().map((f) => {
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

/** Les mots de l'étape « choix », qui suivent les cases : ce qui est coché, « Tout cocher » et le bouton. */
function motsChoix() {
  const liste = ctx.favoris(), n = liste.flatMap(cochees).length, favoris = liste.filter((f) => cochees(f).length).length;
  const suite = liste.some((f) => f.choix.length > 1)
    ? bi("Tu peux prendre plusieurs versions de la même séance.", "You can take several versions of the same workout.")
    : bi("Tes prochains favoris iront aussi sur la montre.", "Your next favorites will go to the watch too.");
  const reste = n < MAX_SEANCES && favoris < liste.length;
  return {
    n,
    reste,
    compte: !n
      ? bi("Coche au moins une séance.", "Tick at least one workout.")
      : liste.length === 1
        ? suite
        : `${bi(`${seancesTexte(favoris)} sur ${liste.length}`, `${favoris} of ${liste.length} workouts`)}${n > favoris ? `, ${n} versions ${bi("en tout", "in all")}` : ""}. ${suite}`,
    tout: reste ? bi("Tout cocher", "Tick all") : bi("Tout décocher", "Untick all"),
    envoi: lireLien() && lireLien()!.souci !== "perdue" ? `${bi("Envoyer", "Send")} ${n > favoris ? `${n} versions` : seancesTexte(n)}` : bi("Continuer", "Continue"),
  };
}

const NOMS: Record<Version, string> = { originale: bi("Originale", "Original"), 2000: bi("2 000 m", "2,000 m"), 1000: bi("1 000 m", "1,000 m") };

/** Le titre et les mètres de ce qui est coché ; rien de coché : la version du favori. */
function motsLigne(f: FavoriComplet) {
  const c = cochees(f), une = c[0] ?? f.sienne;
  return { titre: une.titre, infos: c.length > 1 ? c.map((x) => x.distance).join(" + ") : `${une.distance} · ${une.duree}` };
}

/** Une ligne : la case, le titre, et les versions quand il y en a plusieurs. */
function ligneChoix(f: FavoriComplet) {
  const { titre, infos } = motsLigne(f);
  const versions = f.choix.map((c) => `<label><input type="checkbox" value="${esc(c.id)}"${coches.has(c.id) ? " checked" : ""}><span>${NOMS[c.version]}</span></label>`);
  return `<li data-ligne="${esc(f.cle)}">
            <label class="montre-ligne"><input type="checkbox"${cochees(f).length ? " checked" : ""}><span class="montre-nom">${esc(titre)}</span><span class="montre-infos">${infos}</span></label>
            ${versions.length > 1 ? `<div class="montre-versions" role="group" aria-label="${bi("Versions de", "Versions of")} ${esc(f.sienne.titre)}">${versions.join("")}</div>` : ""}
          </li>`;
}

function htmlChoix() {
  const { n, compte, tout, envoi } = motsChoix(), seule = ctx.favoris().length === 1;
  return `
      <form class="montre-form" data-etape="choix" novalidate>
        <span class="montre-icone">${ICONE_MONTRE}</span>
        <div class="montre-texte">
          <p class="montre-titre" id="montre-choix">${seule ? bi("Quelles versions sur ta montre ?", "Which versions on your watch?") : bi("Quelles séances sur ta montre ?", "Which workouts on your watch?")}</p>
          <p class="montre-infos" id="montre-compte" role="status">${compte}</p>
        </div>
        <button type="button" class="link" data-montre="tout"${seule ? " hidden" : ""}>${tout}</button>
        <ul class="montre-liste" aria-labelledby="montre-choix">
          ${ctx.favoris().map(ligneChoix).join("")}
        </ul>
        <div class="montre-saisie">
          <button class="btn"${n ? "" : " disabled"}>${envoi}</button>
          <button type="button" class="link" data-montre="annuler">${bi("Annuler", "Cancel")}</button>
        </div>
        <p class="montre-erreur" id="montre-erreur" role="alert"></p>
      </form>`;
}

/** Une case ou une version a changé : on met à jour les mots, sans redessiner la liste (le focus et le défilement restent). */
function majChoix() {
  const { n, compte, tout, envoi } = motsChoix(), bouton = ctx.place.querySelector<HTMLButtonElement>(".btn")!;
  for (const f of ctx.favoris()) {
    const ligne = ctx.place.querySelector(`[data-ligne="${CSS.escape(f.cle)}"]`), mots = motsLigne(f);
    if (!ligne) continue;
    ligne.querySelector<HTMLInputElement>(".montre-ligne input")!.checked = !!cochees(f).length;
    for (const c of ligne.querySelectorAll<HTMLInputElement>(".montre-versions input")) c.checked = coches.has(c.value);
    ligne.querySelector(".montre-nom")!.textContent = typo(mots.titre);
    ligne.querySelector(".montre-infos")!.textContent = typo(mots.infos);
  }
  ctx.place.querySelector("#montre-compte")!.textContent = compte;
  ctx.place.querySelector("[data-montre=tout]")!.textContent = tout;
  ctx.place.querySelector("#montre-erreur")!.textContent = "";
  bouton.textContent = envoi;
  bouton.disabled = !n;
  dessin = html();
}

/** Une version se coche seule ; la case de la ligne coche la version du favori, ou décoche toutes les siennes. */
function cocher(champ: HTMLInputElement) {
  const cle = champ.closest<HTMLElement>("[data-ligne]")!.dataset.ligne, f = ctx.favoris().find((x) => x.cle === cle);
  if (!f) return;
  const avant = new Set(coches);
  if (!champ.closest(".montre-ligne")) champ.checked ? coches.add(champ.value) : coches.delete(champ.value);
  else if (champ.checked) coches.add(f.sienne.id);
  else for (const c of f.choix) coches.delete(c.id);
  const trop = champ.checked && motsChoix().n > MAX_SEANCES;
  if (trop) coches = avant;
  majChoix();
  if (trop) ctx.place.querySelector("#montre-erreur")!.textContent = bi(`La montre garde ${MAX_SEANCES} séances au plus, chaque version compte pour une : décoches-en une d'abord.`, `The watch keeps ${MAX_SEANCES} workouts at most, and each version counts as one: untick one first.`);
}

/** Le choix est fait : la montre reliée le reçoit tout de suite, sinon il reste à taper son code. */
function validerChoix() {
  if (!ctx.choisir(new Map(ctx.favoris().map((f) => [f.cle, cochees(f).map((c) => c.version)])))) return ctx.annoncer(bi("Cet appareil refuse de garder ton choix.", "This device won't let us keep your choice."));
  const lien = lireLien(), reliee = !!lien && lien.souci !== "perdue";
  etape = reliee ? "" : "code";
  rendre();
  if (!reliee) return ctx.place.querySelector("input")?.focus();
  envoyer(0);
  ctx.annoncer(bi("C'est noté. Ouvre ESWIM sur la montre pour la mettre à jour.", "Got it. Open ESWIM on the watch to update it."));
  ctx.place.focus({ preventScroll: true });
}

function html() {
  const lien = lireLien();
  if (etape === "choix") return htmlChoix();
  if (etape === "code")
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
  const total = ctx.favoris().length, gardes = ctx.favoris().filter((f) => f.montre.length).length, voulues = ctx.favoris().flatMap((f) => f.montre).length;
  const infos =
    lien.souci === "attente"
      ? bi("Tes derniers changements partiront dès que le réseau revient.", "Your latest changes will be sent as soon as you're back online.")
      : `${lien.nb && gardes < total && voulues === gardes ? bi(`${seancesTexte(lien.nb)} sur ${total}`, `${lien.nb} of ${total} workouts`) : seancesTexte(lien.nb)}, ${bi("à jour", "updated")} ${quand(lien.quand)}. ${
          voulues > MAX_SEANCES ? bi(`La montre garde tes ${MAX_SEANCES} derniers favoris.`, `The watch keeps your ${MAX_SEANCES} latest favorites.`) : bi("Les prochains suivront tout seuls.", "The next ones will follow on their own.")
        }`;
  return bandeau(bi("Tes favoris vont sur ta montre", "Your favorites go to your watch"), infos.charAt(0).toUpperCase() + infos.slice(1), `<div class="montre-actions">${aChoisir() ? `<button type="button" class="btn btn-ghost" data-montre="choisir">${bi("Choisir les séances", "Choose the workouts")}</button>` : ""}<button type="button" class="link" data-montre="detacher">${bi("Détacher la montre", "Unlink the watch")}</button></div>`);
}

/** Redessine le bandeau seulement s'il change : une saisie en cours n'est pas effacée. */
function rendre() {
  const neuf = html();
  if (neuf === dessin) return;
  dessin = neuf;
  ctx.place.innerHTML = typo(neuf);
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
    etape = "";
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
      if (quoi === "tout") {
        if (!motsChoix().reste) coches.clear();
        else for (const f of ctx.favoris()) if (!cochees(f).length && motsChoix().n < MAX_SEANCES) coches.add(f.sienne.id);
        return majChoix();
      }
      if (quoi !== "relier" && quoi !== "choisir" && quoi !== "annuler") return;
      etape = quoi === "annuler" ? "" : aChoisir() ? "choix" : "code";
      coches = new Set(pourMontre().map((c) => c.id));
      rendre();
      ctx.place.querySelector<HTMLElement>(etape ? "input" : "button")?.focus();
    });
    ctx.place.addEventListener("change", (e) => {
      if (etape === "choix") cocher(e.target as HTMLInputElement);
    });
    ctx.place.addEventListener("submit", (e) => {
      e.preventDefault();
      if (etape === "choix") validerChoix();
      else void relier(e.target as HTMLFormElement);
    });
    // « 482913 » s'écrit « 482 913 », comme sur la montre
    ctx.place.addEventListener("input", (e) => {
      if (etape !== "code") return;
      const champ = e.target as HTMLInputElement;
      const fin = champ.selectionStart === champ.value.length;
      const chiffres = champ.value.replace(/\D/g, "").slice(0, 6);
      if (fin) champ.value = chiffres.length > 3 ? `${chiffres.slice(0, 3)} ${chiffres.slice(3)}` : chiffres;
    });
    addEventListener("online", () => envoyer(0));
    // détachée ou reliée dans un autre onglet
    addEventListener("storage", (e) => e.key === LIEN && rendre());
  }
  if (etape && !ctx.favoris().length) etape = ""; // le dernier favori vient d'être retiré
  rendre();
  // rien à envoyer et rien de relié : la liste vide dit déjà quoi faire
  ctx.place.hidden = !visible || (!lireLien() && !ctx.favoris().length);
}
