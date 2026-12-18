/**
 * Espace entraîneurs : connexion, « Mon mot de passe », et la gestion des comptes par l'administrateur.
 * Trois petites fenêtres ajoutées à la page /admin/.
 */
import { ICONE_CROIX, esc, quand } from "./commun";

export interface Compte {
  identifiant: string;
  nom: string;
  admin: boolean;
}

export class ErreurConnexion extends Error {}

/** Appel à l'API des entraîneurs ; une erreur porte un message lisible. Sans session, la fenêtre de connexion s'ouvre. */
export async function api<T>(methode: string, url: string, corps?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: methode,
      headers: corps === undefined ? undefined : { "content-type": "application/json" },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      credentials: "same-origin",
    });
  } catch {
    throw new Error("Pas de connexion à Internet. Réessaie dans un instant.");
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.endsWith("/connexion")) {
    ouvrirConnexion();
    throw new ErreurConnexion("Connecte-toi, puis clique à nouveau.");
  }
  if (!r.ok) throw new Error(d.erreur ?? `Le serveur a répondu ${r.status}.`);
  return d as T;
}

let compte: Compte | null = null;
let quandConnecte: (c: Compte) => void = () => {};

export const compteActuel = () => compte;

/** Même limite que côté serveur (functions/_lib/comptes.ts). */
const MAX_COMPTES = 10;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function htmlFenetres() {
  return `
    <dialog id="connexion" class="login-dialog" aria-labelledby="connexion-titre">
      <form class="login-box" id="connexion-form" novalidate>
        <h2 id="connexion-titre">Espace entraîneurs</h2>
        <p>Connecte-toi avec l'identifiant et le mot de passe que t'a donnés le responsable.</p>
        <label class="ed-champ"><span class="ed-etiquette">Identifiant</span>
          <input name="identifiant" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
        <label class="ed-champ"><span class="ed-etiquette">Mot de passe</span>
          <input name="motDePasse" type="password" autocomplete="current-password" required></label>
        <p class="ed-erreur" role="alert" id="connexion-erreur"></p>
        <button class="btn">Se connecter</button>
        <a class="link login-retour" href="/">Revenir au site public</a>
      </form>
    </dialog>

    <dialog id="mdp" class="login-dialog" aria-labelledby="mdp-titre">
      <form class="login-box" id="mdp-form" novalidate>
        <button type="button" class="fenetre-fermer" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
        <h2 id="mdp-titre">Mon mot de passe</h2>
        <label class="ed-champ"><span class="ed-etiquette">Mot de passe actuel</span>
          <input name="ancien" type="password" autocomplete="current-password" required></label>
        <label class="ed-champ"><span class="ed-etiquette">Nouveau mot de passe <small>(8 caractères au moins)</small></span>
          <input name="nouveau" type="password" autocomplete="new-password" minlength="8" required></label>
        <p class="ed-erreur" role="alert" id="mdp-erreur"></p>
        <button class="btn">Changer</button>
      </form>
    </dialog>

    <dialog id="comptes" class="login-dialog comptes-dialog" aria-labelledby="comptes-titre">
      <div class="login-box comptes-box">
        <button type="button" class="fenetre-fermer" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
        <h2 id="comptes-titre">Comptes des entraîneurs</h2>
        <p class="comptes-compte" id="comptes-compte"></p>
        <ul class="comptes-liste" id="comptes-liste"></ul>
        <p class="comptes-plein" id="comptes-plein" hidden>Limite de ${MAX_COMPTES} comptes atteinte : supprime un compte pour en ajouter un autre.</p>
        <form id="compte-form" class="compte-form" novalidate>
          <h3>Ajouter un entraîneur</h3>
          <label class="ed-champ"><span class="ed-etiquette">Nom</span><input name="nom" placeholder="Ex. : Léa Martin" autocomplete="off" required></label>
          <label class="ed-champ"><span class="ed-etiquette">Identifiant</span><input name="identifiant" placeholder="Ex. : lea" autocapitalize="none" spellcheck="false" autocomplete="off" required></label>
          <label class="ed-champ"><span class="ed-etiquette">Mot de passe <small>(8 caractères au moins)</small></span>
            <span class="mdp-ligne"><input name="motDePasse" autocomplete="off" spellcheck="false" required>
            <button type="button" class="btn btn-ghost" data-generer>Générer</button></span></label>
          <p class="ed-erreur" role="alert" id="compte-erreur"></p>
          <p class="compte-ok" role="status" id="compte-ok"></p>
          <button class="btn">Créer le compte</button>
        </form>
      </div>
    </dialog>`;
}

/** Un mot de passe facile à dicter : trois syllabes, deux chiffres (ex. « bavoki-47 »), sans lettres ambiguës. */
function genererMotDePasse() {
  const c = "bcdfghjkmnprstvz";
  const v = "aeiou";
  const h = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  let m = "";
  for (let i = 0; i < 4; i++) m += h(c) + h(v);
  return `${m}-${String(crypto.getRandomValues(new Uint32Array(1))[0] % 90 + 10)}`;
}

export function ouvrirConnexion() {
  const d = $<HTMLDialogElement>("connexion");
  if (!d.open) d.showModal();
  d.querySelector<HTMLInputElement>("[name=identifiant]")!.focus();
}

async function rendreComptes() {
  const liste = $("comptes-liste");
  try {
    const comptes = await api<{ identifiant: string; nom: string; cree: string }[]>("GET", "/admin/api/comptes");
    liste.innerHTML = comptes.length
      ? comptes
          .map(
            (c) => `<li data-id="${esc(c.identifiant)}">
              <span class="compte-qui"><b>${esc(c.nom)}</b><small>${esc(c.identifiant)} · créé ${quand(c.cree)}</small></span>
              <button type="button" class="link" data-mdp>Nouveau mot de passe</button>
              <button type="button" class="link compte-suppr" data-suppr>Supprimer</button>
            </li>`,
          )
          .join("")
      : `<li class="comptes-vide">Aucun entraîneur pour l'instant : ajoute le premier ci-dessous.</li>`;
    const plein = comptes.length >= MAX_COMPTES;
    $("comptes-compte").textContent = `${comptes.length} / ${MAX_COMPTES} comptes`;
    $("compte-form").hidden = plein;
    $("comptes-plein").hidden = !plein;
  } catch (e) {
    liste.innerHTML = `<li class="ed-erreur">${esc((e as Error).message)}</li>`;
  }
}

function majBandeau() {
  const zone = document.getElementById("moi");
  if (!zone) return;
  zone.innerHTML = compte
    ? `Connecté : <b>${esc(compte.nom)}</b>${compte.admin ? " (administrateur)" : ""}.
       ${compte.admin ? `<button type="button" class="link" data-ouvrir="comptes">Comptes des entraîneurs</button> ·` : `<button type="button" class="link" data-ouvrir="mdp">Mon mot de passe</button> ·`}
       <button type="button" class="link" data-ouvrir="deconnexion">Se déconnecter</button> ·`
    : `<button type="button" class="link" data-ouvrir="connexion">Se connecter</button> ·`;
}

/** Branche les fenêtres et vérifie la session ; `connecte` est appelé à chaque connexion réussie. */
export async function brancherCompte(connecte: (c: Compte) => void) {
  quandConnecte = connecte;

  // la fenêtre de connexion ne se ferme pas tant qu'on n'est pas connecté
  $("connexion").addEventListener("cancel", (e) => {
    if (!compte) e.preventDefault();
  });
  for (const id of ["mdp", "comptes"]) {
    const d = $<HTMLDialogElement>(id);
    d.addEventListener("click", (e) => {
      if (e.target === d || (e.target as HTMLElement).closest("[data-fermer]")) d.close();
    });
  }

  $("connexion-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const erreur = $("connexion-erreur");
    const bouton = f.querySelector<HTMLButtonElement>(".btn")!;
    erreur.textContent = "";
    bouton.disabled = true;
    try {
      compte = await api<Compte>("POST", "/admin/api/connexion", {
        identifiant: f.identifiant.value,
        motDePasse: f.motDePasse.value,
      });
      f.reset();
      $<HTMLDialogElement>("connexion").close();
      majBandeau();
      quandConnecte(compte);
    } catch (err) {
      erreur.textContent = (err as Error).message;
    } finally {
      bouton.disabled = false;
    }
  });

  $("mdp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const erreur = $("mdp-erreur");
    erreur.textContent = "";
    try {
      await api("PUT", "/admin/api/mot-de-passe", { ancien: f.ancien.value, nouveau: f.nouveau.value });
      f.reset();
      $<HTMLDialogElement>("mdp").close();
      alert("Mot de passe changé.");
    } catch (err) {
      erreur.textContent = (err as Error).message;
    }
  });

  const formCompte = $<HTMLFormElement>("compte-form");
  formCompte.querySelector("[data-generer]")!.addEventListener("click", () => {
    formCompte.motDePasse.value = genererMotDePasse();
  });
  formCompte.addEventListener("submit", async (e) => {
    e.preventDefault();
    const erreur = $("compte-erreur");
    const ok = $("compte-ok");
    erreur.textContent = ok.textContent = "";
    const donnees = { nom: formCompte.nom.value, identifiant: formCompte.identifiant.value, motDePasse: formCompte.motDePasse.value };
    try {
      await api("POST", "/admin/api/comptes", donnees);
      ok.textContent = `Compte créé. À donner à ${donnees.nom.trim()} : identifiant « ${donnees.identifiant.trim().toLowerCase()} », mot de passe « ${donnees.motDePasse} ».`;
      formCompte.reset();
      rendreComptes();
    } catch (err) {
      erreur.textContent = (err as Error).message;
    }
  });
  $("comptes-liste").addEventListener("click", async (e) => {
    const el = e.target as HTMLElement;
    const id = el.closest<HTMLElement>("[data-id]")?.dataset.id;
    if (!id) return;
    const ok = $("compte-ok");
    const erreur = $("compte-erreur");
    erreur.textContent = ok.textContent = "";
    try {
      if (el.closest("[data-suppr]")) {
        if (!confirm(`Supprimer le compte « ${id} » ? La personne ne pourra plus se connecter. Ses séances restent.`)) return;
        await api("DELETE", `/admin/api/comptes/${encodeURIComponent(id)}`);
        ok.textContent = `Compte « ${id} » supprimé.`;
      } else if (el.closest("[data-mdp]")) {
        const m = genererMotDePasse();
        if (!confirm(`Donner un nouveau mot de passe à « ${id} » ? L'ancien ne marchera plus.`)) return;
        await api("PUT", `/admin/api/comptes/${encodeURIComponent(id)}`, { motDePasse: m });
        ok.textContent = `Nouveau mot de passe de « ${id} » : « ${m} ». Note-le, il ne sera plus affiché.`;
      }
      rendreComptes();
    } catch (err) {
      erreur.textContent = (err as Error).message;
    }
  });

  document.addEventListener("click", async (e) => {
    const action = (e.target as HTMLElement).closest<HTMLElement>("[data-ouvrir]")?.dataset.ouvrir;
    if (action === "connexion") ouvrirConnexion();
    else if (action === "mdp") $<HTMLDialogElement>("mdp").showModal();
    else if (action === "comptes") {
      $<HTMLDialogElement>("comptes").showModal();
      rendreComptes();
    } else if (action === "deconnexion") {
      await api("POST", "/admin/api/deconnexion").catch(() => {});
      compte = null;
      majBandeau();
      ouvrirConnexion();
    }
  });

  try {
    compte = await api<Compte>("GET", "/admin/api/moi");
    majBandeau();
    quandConnecte(compte);
  } catch (e) {
    majBandeau();
    if (!(e instanceof ErreurConnexion)) $("moi").textContent = (e as Error).message;
  }
}
