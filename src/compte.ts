/**
 * Espace entraîneurs : connexion, « Mon profil » (nom affiché, mot de passe, déconnexion),
 * et la gestion des comptes par l'administrateur. Trois fenêtres ajoutées à la page /admin/.
 */
import { ICONE_CROIX, esc, quand, svg } from "./commun";

export interface Compte {
  identifiant: string;
  nom: string;
  admin: boolean;
  cree?: string;
  /** photo de profil facultative (petite image carrée, en data URL) */
  photo?: string;
}

const ICONE_PHOTO = svg(
  `<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.2"/>`,
  16,
);

/** Recadre la photo choisie en carré (centré) et la réduit à 256 × 256 : quelques dizaines de Ko. */
async function reduirePhoto(fichier: File): Promise<string> {
  if (!fichier.type.startsWith("image/")) throw new Error("Choisis une image (JPEG, PNG ou WebP).");
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(fichier);
  } catch {
    throw new Error("Cette image ne peut pas être lue. Essaie une photo JPEG ou PNG.");
  }
  const T = 256;
  const cote = Math.min(img.width, img.height);
  const toile = document.createElement("canvas");
  toile.width = toile.height = T;
  const ctx = toile.getContext("2d")!;
  ctx.fillStyle = "#fff"; // une image transparente reste lisible
  ctx.fillRect(0, 0, T, T);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.width - cote) / 2, (img.height - cote) / 2, cote, cote, 0, 0, T, T);
  img.close();
  const webp = toile.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : toile.toDataURL("image/jpeg", 0.85);
}

const ICONE_CLE = svg(`<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2"/>`, 18);
const ICONE_CHEVRON = svg(`<path d="M6 9l6 6 6-6"/>`, 16);
const ICONE_SUIVANT = svg(`<path d="M9 6l6 6-6 6"/>`, 16);
const ICONE_GROUPE = svg(
  `<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.9-3 3-4.6 5.5-4.6s4.6 1.6 5.5 4.6"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.4.6 2.4 2 3 4.4"/>`,
  18,
);
const ICONE_SORTIE = svg(`<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>`, 18);

/** Les initiales d'un nom (« Léa Martin » → « LM »). */
const initiales = (nom: string) =>
  nom
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]!.toUpperCase())
    .join("") || "?";

/** Une couleur stable par personne, prise dans les couleurs des nages. */
const teinte = (id: string) => {
  const couleurs = ["--n-crawl", "--n-dos", "--n-brasse", "--n-pap", "--n-4n"];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `var(${couleurs[h % couleurs.length]})`;
};

/** Le contenu d'un avatar : la photo si la personne en a mis une, sinon ses initiales. */
const dansAvatar = (c: Compte) => (c.photo ? `<img src="${esc(c.photo)}" alt="">` : esc(initiales(c.nom)));

const avatar = (c: Compte, classe = "avatar") =>
  `<span class="${classe}" style="--avatar:${teinte(c.identifiant)}" aria-hidden="true">${dansAvatar(c)}</span>`;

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
let quandDeconnecte = () => {};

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

    <dialog id="profil" class="login-dialog profil-dialog" aria-labelledby="profil-titre">
      <div class="login-box profil-box">
        <button type="button" class="fenetre-fermer" data-fermer aria-label="Fermer">${ICONE_CROIX}</button>
        <div class="profil-tete">
          <button type="button" class="profil-photo" data-photo="choisir" aria-label="Choisir une photo de profil">
            <span class="avatar avatar-l" id="profil-avatar"></span>
            <span class="profil-photo-badge" aria-hidden="true">${ICONE_PHOTO}</span>
          </button>
          <div class="profil-qui">
            <h2 id="profil-titre"></h2>
            <p id="profil-sous"></p>
            <p class="profil-photo-actions">
              <button type="button" class="link" data-photo="choisir" id="profil-photo-choisir">Ajouter une photo</button>
              <button type="button" class="link profil-photo-retirer" data-photo="retirer" id="profil-photo-retirer" hidden>Retirer</button>
            </p>
          </div>
          <input type="file" id="profil-photo-fichier" accept="image/*" hidden>
        </div>
        <p class="ed-erreur profil-photo-erreur" role="alert" id="profil-photo-erreur"></p>

        <form class="profil-section" id="profil-nom-form" novalidate>
          <h3>Nom affiché</h3>
          <p class="profil-aide">Il apparaît sous les séances que tu modifies ou ajoutes.</p>
          <div class="profil-ligne">
            <input name="nom" maxlength="60" autocomplete="name" aria-label="Nom affiché" required>
            <button class="btn" disabled>Enregistrer</button>
          </div>
          <p class="ed-erreur" role="alert" id="profil-nom-erreur"></p>
        </form>

        <section class="profil-section" aria-labelledby="profil-mdp-titre">
          <h3 id="profil-mdp-titre">Mot de passe</h3>
          <p class="profil-aide" id="profil-mdp-admin" hidden>Le mot de passe administrateur se change dans les réglages Cloudflare
            (variable <code>ADMIN_MOT_DE_PASSE</code>).</p>
          <details class="profil-details" id="profil-mdp">
            <summary>${ICONE_CLE}<span>Changer mon mot de passe</span>${ICONE_CHEVRON}</summary>
            <form id="mdp-form" novalidate>
              <label class="ed-champ"><span class="ed-etiquette">Mot de passe actuel</span>
                <input name="ancien" type="password" autocomplete="current-password" required></label>
              <label class="ed-champ"><span class="ed-etiquette">Nouveau mot de passe <small>(8 caractères au moins)</small></span>
                <input name="nouveau" type="password" autocomplete="new-password" minlength="8" required></label>
              <p class="ed-erreur" role="alert" id="mdp-erreur"></p>
              <button class="btn">Changer le mot de passe</button>
            </form>
          </details>
        </section>

        <button type="button" class="profil-lien" id="profil-comptes" data-ouvrir="comptes" hidden>
          ${ICONE_GROUPE}<span>Comptes des entraîneurs</span>${ICONE_SUIVANT}
        </button>

        <p class="compte-ok profil-ok" role="status" id="profil-ok"></p>

        <button type="button" class="btn btn-ghost profil-deco" data-ouvrir="deconnexion">${ICONE_SORTIE}Se déconnecter</button>
      </div>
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
    const comptes = await api<(Compte & { cree: string })[]>("GET", "/admin/api/comptes");
    liste.innerHTML = comptes.length
      ? comptes
          .map(
            (c) => `<li data-id="${esc(c.identifiant)}">
              ${avatar(c)}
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

/** Met à jour tout ce qui montre le compte : le bouton de la barre du haut, la fenêtre « Mon profil », le bandeau. */
function majBandeau() {
  const bouton = document.getElementById("profil-bouton");
  if (bouton) {
    bouton.hidden = !compte;
    if (compte) {
      bouton.innerHTML = `${avatar(compte)}<span class="login-text">${esc(compte.nom.split(" ")[0]!)}</span>`;
      bouton.setAttribute("aria-label", `Mon profil : ${compte.nom}`);
    }
  }
  const zone = document.getElementById("moi");
  if (zone) zone.innerHTML = compte ? "" : `<button type="button" class="link" data-ouvrir="connexion">Se connecter</button> ·`;
  if (!compte) return;

  const grand = $("profil-avatar");
  grand.innerHTML = dansAvatar(compte);
  grand.style.setProperty("--avatar", teinte(compte.identifiant));
  $("profil-photo-choisir").textContent = compte.photo ? "Changer la photo" : "Ajouter une photo";
  $("profil-photo-retirer").hidden = !compte.photo;
  $("profil-titre").textContent = compte.nom;
  const depuis = compte.cree
    ? ` · <span class="profil-date">depuis ${esc(new Date(compte.cree).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }))}</span>`
    : "";
  $("profil-sous").innerHTML =
    `<span class="profil-id">@${esc(compte.identifiant)}</span> · ${compte.admin ? "Administrateur" : "Entraîneur"}${depuis}`;
  $("profil-mdp").hidden = compte.admin;
  $("profil-mdp-admin").hidden = !compte.admin;
  $("profil-comptes").hidden = !compte.admin;
}

function ouvrirProfil() {
  const f = $<HTMLFormElement>("profil-nom-form");
  f.nom.value = compte?.nom ?? "";
  f.querySelector<HTMLButtonElement>(".btn")!.disabled = true;
  $("profil-nom-erreur").textContent = $("mdp-erreur").textContent = $("profil-ok").textContent = "";
  $("profil-photo-erreur").textContent = "";
  $<HTMLFormElement>("mdp-form").reset();
  $<HTMLDetailsElement>("profil-mdp").open = false;
  $<HTMLDialogElement>("profil").showModal();
}

/** Branche les fenêtres et vérifie la session ; `connecte` est appelé à chaque connexion réussie, `deconnecte` quand on s'en va. */
export async function brancherCompte(connecte: (c: Compte) => void, deconnecte: () => void) {
  quandConnecte = connecte;
  quandDeconnecte = deconnecte;

  // la fenêtre de connexion ne se ferme pas tant qu'on n'est pas connecté
  $("connexion").addEventListener("cancel", (e) => {
    if (!compte) e.preventDefault();
  });
  for (const id of ["profil", "comptes"]) {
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

  // « Mon profil » : le nom affiché
  const formNom = $<HTMLFormElement>("profil-nom-form");
  const boutonNom = formNom.querySelector<HTMLButtonElement>(".btn")!;
  formNom.nom.addEventListener("input", () => {
    boutonNom.disabled = !formNom.nom.value.trim() || formNom.nom.value.trim() === compte?.nom;
  });
  formNom.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (boutonNom.disabled) return;
    const erreur = $("profil-nom-erreur");
    erreur.textContent = $("profil-ok").textContent = "";
    boutonNom.disabled = true;
    try {
      compte = await api<Compte>("PUT", "/admin/api/profil", { nom: formNom.nom.value });
      formNom.nom.value = compte.nom;
      majBandeau();
      $("profil-ok").textContent = "Nom enregistré. Les séances que tu modifieras désormais porteront ce nom.";
    } catch (err) {
      erreur.textContent = (err as Error).message;
      boutonNom.disabled = false;
    }
  });

  // « Mon profil » : la photo (facultative)
  const fichierPhoto = $<HTMLInputElement>("profil-photo-fichier");
  const envoyerPhoto = async (image: string | null) => {
    const erreur = $("profil-photo-erreur");
    erreur.textContent = $("profil-ok").textContent = "";
    $("profil").classList.add("photo-en-cours");
    try {
      compte = image
        ? await api<Compte>("PUT", "/admin/api/photo", { image })
        : await api<Compte>("DELETE", "/admin/api/photo");
      majBandeau();
      $("profil-ok").textContent = image ? "Photo enregistrée." : "Photo retirée : tes initiales la remplacent.";
    } catch (err) {
      erreur.textContent = (err as Error).message;
    } finally {
      $("profil").classList.remove("photo-en-cours");
    }
  };
  $("profil").addEventListener("click", (e) => {
    const action = (e.target as HTMLElement).closest<HTMLElement>("[data-photo]")?.dataset.photo;
    if (action === "choisir") fichierPhoto.click();
    else if (action === "retirer") envoyerPhoto(null);
  });
  fichierPhoto.addEventListener("change", async () => {
    const f = fichierPhoto.files?.[0];
    fichierPhoto.value = ""; // pour pouvoir rechoisir la même photo
    if (!f) return;
    try {
      await envoyerPhoto(await reduirePhoto(f));
    } catch (err) {
      $("profil-photo-erreur").textContent = (err as Error).message;
    }
  });

  // « Mon profil » : le mot de passe
  $("mdp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    const erreur = $("mdp-erreur");
    const bouton = f.querySelector<HTMLButtonElement>(".btn")!;
    erreur.textContent = $("profil-ok").textContent = "";
    bouton.disabled = true;
    try {
      await api("PUT", "/admin/api/mot-de-passe", { ancien: f.ancien.value, nouveau: f.nouveau.value });
      f.reset();
      $<HTMLDetailsElement>("profil-mdp").open = false;
      $("profil-ok").textContent = "Mot de passe changé. Tes autres appareils devront se reconnecter.";
    } catch (err) {
      erreur.textContent = (err as Error).message;
    } finally {
      bouton.disabled = false;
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
    else if (action === "profil") ouvrirProfil();
    else if (action === "comptes") {
      $<HTMLDialogElement>("profil").close();
      $<HTMLDialogElement>("comptes").showModal();
      rendreComptes();
    } else if (action === "deconnexion") {
      await api("POST", "/admin/api/deconnexion").catch(() => {});
      $<HTMLDialogElement>("profil").close();
      compte = null;
      majBandeau();
      quandDeconnecte();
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
