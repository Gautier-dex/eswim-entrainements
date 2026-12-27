/**
 * « Envoyer sur ma montre » : la montre affiche un code, on le tape une fois dans la vue « Favoris », et les favoris de
 * cet appareil y arrivent. Ensuite ils la suivent tout seuls : chaque changement est renvoyé, tout de suite ou au
 * retour du réseau. L'autre bout est dans functions/_lib/montres.ts, montre-essai/ (Samsung) et montre-garmin/.
 * Chargé à part, seulement dans la vue « Favoris » ou quand une montre est déjà reliée.
 */
import { quand, svg } from "./commun";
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

const seancesTexte = (n: number) => (n > 1 ? `${n} séances` : n ? "1 séance" : "aucune séance");

function html() {
  const lien = lireLien();
  if (formulaire)
    return `
      <form class="montre-form" novalidate>
        <span class="montre-icone">${ICONE_MONTRE}</span>
        <div class="montre-texte">
          <label class="montre-titre" for="montre-code">Tape le code de ta montre</label>
          <p class="montre-infos" id="montre-aide">Sur la montre, ouvre ESWIM : six chiffres s'affichent. Sur une Galaxy Watch, touche d'abord « Relier au téléphone ».</p>
        </div>
        <div class="montre-saisie">
          <input id="montre-code" name="code" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="000 000" aria-describedby="montre-aide montre-erreur" required>
          <button class="btn">Envoyer</button>
          <button type="button" class="link" data-montre="annuler">Annuler</button>
        </div>
        <p class="montre-erreur" id="montre-erreur" role="alert"></p>
      </form>`;
  const bandeau = (titre: string, infos: string, action: string) => `
      <span class="montre-icone">${ICONE_MONTRE}</span>
      <div class="montre-texte"><p class="montre-titre">${titre}</p><p class="montre-infos">${infos}</p></div>
      ${action}`;
  if (!lien)
    return bandeau(
      "Tes favoris au poignet",
      "Avec l'appli ESWIM, sur une Galaxy Watch 4 ou plus récente et sur certaines Garmin.",
      `<button type="button" class="btn btn-ghost" data-montre="relier">Envoyer sur ma montre</button>`,
    );
  if (lien.souci === "perdue")
    return bandeau(
      "Ta montre n'est plus reliée à cet appareil",
      "Elle garde les séances qu'elle a déjà. Relie-la à nouveau pour lui envoyer tes favoris.",
      `<button type="button" class="btn" data-montre="relier">Relier ma montre</button>`,
    );
  const total = ctx.favoris().length;
  const infos =
    lien.souci === "attente"
      ? "Tes derniers changements partiront dès que le réseau revient."
      : `${seancesTexte(lien.nb)}, à jour ${quand(lien.quand)}.${total > MAX_SEANCES ? ` La montre garde tes ${MAX_SEANCES} derniers favoris.` : " Les prochains suivront tout seuls."}`;
  return bandeau("Tes favoris vont sur ta montre", infos.charAt(0).toUpperCase() + infos.slice(1), `<button type="button" class="link" data-montre="detacher">Détacher la montre</button>`);
}

/** Redessine le bandeau seulement s'il change : une saisie en cours n'est pas effacée. */
function rendre() {
  const neuf = html();
  if (neuf === dessin) return;
  dessin = neuf;
  ctx.place.innerHTML = neuf;
}

async function relier(form: HTMLFormElement) {
  const champ = form.querySelector("input")!, erreur = form.querySelector(".montre-erreur")!, bouton = form.querySelector<HTMLButtonElement>(".btn")!;
  const code = champ.value.replace(/\D/g, "");
  const refuser = (texte: string) => {
    erreur.textContent = texte;
    champ.setAttribute("aria-invalid", "true");
    champ.focus();
    champ.select();
  };
  if (code.length !== 6) return refuser("Il faut les six chiffres affichés sur la montre.");
  erreur.textContent = "";
  champ.removeAttribute("aria-invalid");
  bouton.disabled = true;
  bouton.textContent = "Envoi…";
  const seances = seancesMontre();
  try {
    const r = await appeler("POST", null, { code, seances });
    if (!r.donnees.cle) return refuser(r.donnees.erreur ?? "Le site n'a pas pu répondre. Réessaie dans un instant.");
    formulaire = false;
    garderLien({ cle: r.donnees.cle, nb: seances.length, quand: new Date().toISOString(), empreinte: empreinte(JSON.stringify(seances)) });
    ctx.annoncer(seances.length > 1 ? `C'est fait : ${seances.length} séances sont sur ta montre.` : "C'est fait : ta séance est sur ta montre.");
    ctx.place.focus({ preventScroll: true });
  } catch {
    refuser("Pas de connexion à Internet. Réessaie dans un instant.");
  } finally {
    bouton.disabled = false;
    bouton.textContent = "Envoyer";
  }
}

async function detacher() {
  const lien = lireLien();
  clearTimeout(minuterie);
  garderLien(null);
  ctx.annoncer("Montre détachée. Elle garde les séances qu'elle a déjà.");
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
