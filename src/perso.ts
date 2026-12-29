/**
 * Ce qu'on voit des séances personnelles : leur état sur les cartes et en haut de la fiche, le bandeau du code, et les petites
 * fenêtres pour soumettre (nageur) ou répondre (entraîneur). Les données sont dans carnet.ts, l'assemblage dans main.ts.
 */
import { codePerso, garde, nomPerso, type EtatPerso, type Perso } from "./carnet";
import { ICONE_CROIX, esc, escTexte, metres, nombre, quand, svg } from "./commun";
import { ANGLAIS, bi } from "./langue";
import type { Seance } from "./types";

/** Une séance soumise, telle que la reçoit l'entraîneur. */
export type Soumise = Pick<Perso, "id" | "version" | "seance" | "nom" | "coach" | "message" | "reponse"> & { soumise: string };

const ICONE_CADENAS = svg(`<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>`, 18);
const ICONE_ATTENTE = svg(`<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>`, 18);
const ICONE_REPONSE = svg(`<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/><path d="M8 11.2h8"/>`, 18);
const ICONE_OK = svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`, 18);
const ICONE_RETIREE = svg(`<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>`, 18);
export const ICONE_CARNET = svg(`<path d="M7 3.5h10A1.5 1.5 0 0 1 18.5 5v14a1.5 1.5 0 0 1-1.5 1.5H7z"/><path d="M7 3.5v17M4.5 8H7M4.5 12H7M4.5 16H7M10.5 8.5h4.5"/>`, 18);
export const ICONE_ENVOYER = svg(`<path d="M20 4L10.5 13.5M20 4l-6 16-3.5-6.5L4 10z"/>`, 18);
const ICONE_CODE = svg(`<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2.5 2.5M14 9l2 2"/>`, 22);

const ETATS: Record<EtatPerso, { icone: string; nom: string }> = {
  privee: { icone: ICONE_CADENAS, nom: bi("Privée", "Private") },
  soumise: { icone: ICONE_ATTENTE, nom: bi("En attente d'un coach", "Waiting for a coach") },
  refusee: { icone: ICONE_REPONSE, nom: bi("Refusée", "Turned down") },
  modifs: { icone: ICONE_REPONSE, nom: bi("Modifications proposées", "Changes suggested") },
  publique: { icone: ICONE_OK, nom: bi("Sur le site", "On the site") },
  retiree: { icone: ICONE_RETIREE, nom: bi("Retirée du site", "Removed from the site") },
};

/** L'état d'une séance personnelle, en tête de sa carte. */
export const pastilleEtat = (p: Perso) => `<span class="goal etat-carte" data-etat="${p.etat}">${ETATS[p.etat].icone}${ETATS[p.etat].nom}</span>`;
export const nomEtat = (p: Perso) => ETATS[p.etat].nom;

const motDuCoach = (m: string | null) => (m ? `<blockquote class="etat-mot">${escTexte(m)}</blockquote>` : "");
const panneau = (etat: EtatPerso, titre: string, contenu: string, actions = "") => `
  <section class="etat" data-etat="${etat}" aria-label="${bi("Où en est ta séance", "Where your workout stands")}">
    <h3 class="etat-titre">${ETATS[etat].icone}<span>${titre}</span></h3>
    ${contenu}
    ${actions ? `<div class="etat-actions">${actions}</div>` : ""}
  </section>`;
const bouton = (action: string, texte: string, second = false) => `<button type="button" class="btn${second ? " btn-ghost" : ""}" data-perso="${action}">${texte}</button>`;

/** En haut de sa fiche, pour l'auteur : où en est la séance, ce qu'a dit le coach, et ce qu'il peut faire. */
export function panneauAuteur(p: Perso, versionCoach: boolean): string {
  const coach = esc(p.coach || bi("Un coach", "A coach")), le = p.reponse ? quand(p.reponse) : "";
  const a_nouveau = bouton("soumettre", bi("Soumettre à nouveau", "Submit again"));
  switch (p.etat) {
    case "privee":
      return panneau(
        p.etat,
        bi("Visible par toi seulement", "Only you can see it"),
        `<p>${bi("Tu peux la soumettre aux coachs du club. Si l'un d'eux l'accepte, elle rejoint les séances du site.", "You can submit it to the club's coaches. If one of them accepts it, it joins the workouts on the site.")}</p>`,
        bouton("soumettre", bi("Soumettre aux coachs", "Submit to the coaches")),
      );
    case "soumise":
      return panneau(
        p.etat,
        ETATS.soumise.nom,
        `<p>${bi("Soumise", "Submitted")} ${quand(p.soumise!)}${p.nom ? bi(`, au nom de ${esc(p.nom)}`, ` as ${esc(p.nom)}`) : ""}. ${bi("Pour l'instant, seuls les coachs et toi pouvez la voir. Pour la modifier, reprends-la.", "For now, only you and the coaches can see it. To edit it, take it back.")}</p>`,
        bouton("reprendre", bi("Reprendre ma séance", "Take it back"), true),
      );
    case "refusee":
      return panneau(
        p.etat,
        bi(`Refusée par ${coach}`, `Turned down by ${coach}`),
        `${p.message ? motDuCoach(p.message) : `<p>${bi("Sans raison donnée.", "No reason given.")}</p>`}
         <p>${bi(`Réponse reçue ${le}. Elle reste dans ton carnet, visible par toi seulement. Tu peux la modifier et la soumettre à nouveau.`, `Answer received ${le}. It stays in your notebook, where only you can see it. You can edit it and submit it again.`)}</p>`,
        a_nouveau,
      );
    case "modifs": {
      if (!p.proposition)
        return panneau(
          p.etat,
          bi(`${coach} te demande des modifications`, `${coach} asks for changes`),
          `${motDuCoach(p.message)}<p>${bi("Modifie ta séance, puis soumets-la à nouveau.", "Edit your workout, then submit it again.")}</p>`,
          a_nouveau,
        );
      const { neuves, retirees } = changements(p.seance, p.proposition);
      const detail = versionCoach
        ? `<p>${neuves.size ? bi("Ce qui change est surligné.", "What changes is highlighted.") : ""} ${
            retirees.length ? `${bi("Retiré :", "Removed:")} ${retirees.slice(0, 8).map((t) => `<s>${escTexte(t)}</s>`).join(", ")}${retirees.length > 8 ? "…" : ""}.` : ""
          }</p>`
        : "";
      return panneau(
        p.etat,
        bi(`${coach} te propose une version corrigée`, `${coach} suggests a corrected version`),
        `${motDuCoach(p.message)}${detail}<p>${bi("Si tu prends sa version, elle est publiée tout de suite. Sinon, garde la tienne : tu peux la modifier et la soumettre à nouveau.", "If you take that version, it is published right away. Otherwise keep yours: you can edit it and submit it again.")}</p>`,
        versionCoach
          ? bouton("prendre", bi("Prendre cette version", "Take this version"))
          : `<a class="btn" href="#/ma-seance/${p.id}/coach" data-version>${bi("Voir sa version", "See that version")}</a>${bouton("soumettre", bi("Soumettre la mienne à nouveau", "Submit mine again"), true)}`,
      );
    }
    case "publique":
      return panneau(
        p.etat,
        bi("Sur le site, pour tout le monde", "On the site, for everyone"),
        `<p>${bi(`Validée par ${coach} ${le}.`, `Approved by ${coach} ${le}.`)}</p>`,
        `<a class="btn btn-ghost" href="#/seance/${p.publique}">${bi("La voir dans le catalogue", "See it in the catalog")}</a>`,
      );
    case "retiree":
      return panneau(
        p.etat,
        ETATS.retiree.nom,
        `<p>${bi(`${coach} l'a retirée du catalogue ${le}. Elle reste dans ton carnet, visible par toi seulement.`, `${coach} took it out of the catalog ${le}. It stays in your notebook, where only you can see it.`)}</p>`,
        a_nouveau,
      );
  }
}

// ---------- « À valider » : la file des séances soumises ----------

/** Depuis combien de jours elle attend, en jours du calendrier : « aujourd'hui », « hier », « il y a 9 jours ». */
function depuis(iso: string): string {
  const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const jours = Math.round((minuit(new Date()) - minuit(new Date(iso))) / 864e5);
  return jours <= 0 ? "aujourd'hui" : jours === 1 ? "hier" : `il y a ${jours} jours`;
}

/** En haut du catalogue des entraîneurs : des séances attendent, et par laquelle commencer. */
export function annonceSoumises(liste: Soumise[]): string {
  const [s] = liste;
  if (!s) return "";
  const n = liste.length, qui = esc(s.nom || "un nageur");
  return `<span class="annonce-icone">${ICONE_ENVOYER}</span>
    <span class="annonce-texte">
      <span class="annonce-titre">${n > 1 ? `${n} séances de nageurs attendent ta réponse` : `${s.nom ? qui : "Un nageur"} propose une séance`}</span>
      <span class="annonce-infos">${n > 1 ? "La plus ancienne : " : ""}« ${escTexte(s.seance.titre)} »${n > 1 ? `, de ${qui}` : `, ${metres(s.seance.distance)}`}, ${depuis(s.soumise)}</span>
    </span>
    <span class="btn annonce-bouton">Relire</span>`;
}

/** À gauche de la page : une ligne par séance, la plus ancienne d'abord. Celle qu'on lit est marquée. */
export const fileSoumises = (liste: Soumise[], lue: string) =>
  `<ul>${liste
    .map(
      (s) => `<li><a class="rel-lien" href="#/soumise/${s.id}"${s.id === lue ? ' aria-current="true"' : ""}>
        <span class="rel-nom">${escTexte(s.seance.titre)}</span>
        <span class="rel-qui"><span>${esc(s.nom || "Sans nom")}, ${depuis(s.soumise)}</span><span class="rel-metres">${metres(s.seance.distance)}</span></span>
        ${s.reponse ? `<span class="rel-revue">${ICONE_REPONSE}Déjà relue</span>` : ""}
      </a></li>`,
    )
    .join("")}</ul>`;

/** Elle avait déjà reçu une réponse, puis son auteur l'a soumise à nouveau : ce qui lui avait été dit. */
export const reponseAvant = (s: Soumise) =>
  s.reponse
    ? `<section class="etat">
        <h3 class="etat-titre">${ICONE_REPONSE}<span>Déjà relue par ${esc(s.coach || "un coach")} ${quand(s.reponse)}</span></h3>
        ${s.message ? motDuCoach(s.message) : "<p>Il n'avait pas laissé de commentaire.</p>"}
      </section>`
    : "";

/** Les lignes que la version du coach a en plus (« bloc:ligne »), et celles de l'auteur qu'elle n'a plus. */
export function changements(avant: Seance, apres: Seance): { neuves: Set<string>; retirees: string[] } {
  const restantes = avant.blocs.flatMap((b) => b.lignes.map((l) => l.texte)), neuves = new Set<string>();
  apres.blocs.forEach((b, i) =>
    b.lignes.forEach((l, j) => {
      const k = restantes.indexOf(l.texte);
      if (k < 0) neuves.add(`${i}:${j}`);
      else restantes.splice(k, 1);
    }),
  );
  return { neuves, retirees: restantes };
}

/** « Ma version » et « Version du coach », à la place des trois longueurs d'une séance du catalogue. */
export function deuxVersions(p: Perso, versionCoach: boolean): string {
  if (!p.proposition) return "";
  const carte = (href: string, nom: string, s: Seance, active: boolean) =>
    `<li><a class="version" href="${href}" data-version${active ? ` aria-current="page"` : ""}><span class="version-nom">${nom}</span><span class="version-dist">${nombre(s.distance)}<small>m</small></span></a></li>`;
  return `<ul class="versions versions-deux" aria-label="${bi("Versions de la séance", "Workout versions")}">
    ${carte(`#/ma-seance/${p.id}`, bi("Ma version", "My version"), p.seance, !versionCoach)}
    ${carte(`#/ma-seance/${p.id}/coach`, bi("Version du coach", "The coach's version"), p.proposition, versionCoach)}
  </ul>`;
}

// ---------- Le bandeau du code ----------

let saisie = false;

/** Sous les pastilles de « Mes séances » : le code qui ouvre le carnet ailleurs, ou la case pour en taper un. */
export function bandeauCode(): string {
  const code = codePerso();
  if (saisie || !code)
    return `<form class="montre-form" data-code="form" novalidate>
        <span class="montre-icone">${ICONE_CODE}</span>
        <div class="montre-texte">
          <label class="montre-titre" for="code-perso">${bi("Tes séances sont sur un autre appareil ?", "Are your workouts on another device?")}</label>
          <p class="montre-infos">${bi("Ouvre « Mes séances » là-bas : ton code personnel y est affiché. Tape-le ici.", "Open “My workouts” there: it shows your personal code. Type it in here.")}</p>
        </div>
        <div class="montre-saisie">
          <input id="code-perso" class="code-saisie" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="K7PM-2XQA-9FTR">
          <button class="btn btn-ghost">${bi("Ouvrir", "Open")}</button>
          ${saisie ? `<button type="button" class="link" data-code="annuler">${bi("Annuler", "Cancel")}</button>` : ""}
        </div>
        <p class="montre-erreur" role="alert"></p>
      </form>`;
  return `<span class="montre-icone">${ICONE_CODE}</span>
      <div class="montre-texte">
        <p class="montre-titre">${bi("Ton code personnel :", "Your personal code:")} <b class="code-perso">${esc(code)}</b></p>
        <p class="montre-infos">${
          garde
            ? bi("Il ouvre tes séances sur un autre appareil. Note-le et garde-le pour toi : personne ne peut le retrouver à ta place.", "It opens your workouts on another device. Write it down and keep it to yourself: nobody can find it for you.")
            : bi("<b>Note-le maintenant.</b> Cet appareil refuse de garder tes séances : sans ce code, tu ne les retrouveras pas.", "<b>Write it down now.</b> This device won't keep your workouts: without this code, you won't find them again.")
        }</p>
      </div>
      <div class="montre-actions">
        <button type="button" class="btn btn-ghost" data-code="copier">${bi("Copier le code", "Copy the code")}</button>
        <button type="button" class="link" data-code="autre">${bi("Utiliser un autre code", "Use another code")}</button>
        <button type="button" class="link" data-code="oublier">${bi("Retirer de cet appareil", "Remove from this device")}</button>
      </div>`;
}
export const saisirCode = (oui: boolean) => void (saisie = oui);

// ---------- Les petites fenêtres ----------

/** Une question avec un champ et un bouton. Elle se ferme quand `envoyer` a réussi ; sinon elle dit pourquoi, sans rien perdre. */
function demander(o: { titre: string; texte: string; champ: string; bouton: string; envoyer: (valeur: string) => Promise<void> }) {
  const dlg = document.createElement("dialog");
  dlg.className = "login-dialog";
  dlg.setAttribute("aria-labelledby", "demande-titre");
  dlg.innerHTML = `
    <form class="login-box" novalidate>
      <button type="button" class="fenetre-fermer" aria-label="${bi("Fermer", "Close")}">${ICONE_CROIX}</button>
      <h2 id="demande-titre" class="demande-titre">${o.titre}</h2>
      ${o.texte}
      ${o.champ}
      <p class="ed-erreur" role="alert"></p>
      <button class="btn">${o.bouton}</button>
    </form>`;
  const erreur = dlg.querySelector(".ed-erreur")!, valider = dlg.querySelector<HTMLButtonElement>(".btn")!;
  // le catalogue écoute les clics de toute la page
  dlg.addEventListener("click", (e) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest(".fenetre-fermer")) dlg.close();
  });
  dlg.querySelector("form")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    erreur.textContent = "";
    valider.disabled = true;
    try {
      await o.envoyer(dlg.querySelector<HTMLInputElement | HTMLTextAreaElement>("[name=valeur]")!.value);
      dlg.close();
    } catch (err) {
      erreur.textContent = (err as Error).message;
      valider.disabled = false;
    }
  });
  // « Retour » change la page derrière : la fenêtre ne reste pas dessus
  const partir = () => dlg.close();
  window.addEventListener("popstate", partir);
  dlg.addEventListener("close", () => {
    window.removeEventListener("popstate", partir);
    dlg.remove();
  });
  document.body.append(dlg);
  dlg.showModal();
  dlg.querySelector<HTMLElement>("[name=valeur]")!.focus();
}

export const demanderNom = (p: Perso, envoyer: (nom: string) => Promise<void>) =>
  demander({
    titre: bi("Soumettre aux coachs", "Submit to the coaches"),
    texte: `<p>${bi("Un coach va la lire. S'il l'accepte, elle rejoint les séances du site et tout le monde la voit. Sa réponse s'affichera ici, dans « Mes séances ».", "A coach will read it. If they accept it, it joins the workouts on the site and everyone can see it. The answer will show up here, in “My workouts”.")}</p>${
      p.proposition ? `<p>${bi("La version que t'a proposée le coach sera abandonnée.", "The version the coach suggested will be dropped.")}</p>` : ""
    }${ANGLAIS ? "<p>Workouts on the site are in French.</p>" : ""}`,
    champ: `<label class="ed-champ"><span class="ed-etiquette">${bi("Prénom ou pseudo <small>(facultatif, affiché sur la séance)</small>", "First name or nickname <small>(optional, shown on the workout)</small>")}</span>
      <input name="valeur" maxlength="40" autocomplete="nickname" value="${esc(p.nom || nomPerso())}"></label>`,
    bouton: bi("Soumettre", "Submit"),
    envoyer,
  });

export const demanderRaison = (s: Soumise, envoyer: (message: string) => Promise<void>) =>
  demander({
    titre: "Refuser cette séance",
    texte: `<p>Elle ne sera pas publiée. ${s.nom ? esc(s.nom) : "La personne qui l'a écrite"} la garde dans son carnet et pourra la soumettre à nouveau.</p>`,
    champ: `<label class="ed-champ"><span class="ed-etiquette">Pourquoi ? <small>(facultatif, l'auteur le lira)</small></span>
      <textarea name="valeur" rows="4" maxlength="1000"></textarea></label>`,
    bouton: "Refuser la séance",
    envoyer,
  });
