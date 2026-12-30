/**
 * « Montre Garmin », au bas d'une fiche : la séance en fichier .json (garmin-connect.ts), et comment la faire arriver sur la
 * montre par le site Garmin Connect, avec une extension Chrome gratuite. Chargée seulement au clic.
 */
import { ICONE_CROIX, esc, metres, svg, typo } from "./commun.ts";
import type { Bassin } from "./fit.ts";
import { fichiersConnect, type FichierConnect } from "./garmin-connect.ts";
import { ANGLAIS, bi, titreEn } from "./langue.ts";
import type { Seance } from "./types.ts";

const ICONE_TELECHARGER = svg(`<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>`, 18);
const ICONE_DEHORS = svg(`<path d="M14 5h5v5M19 5l-8 8"/><path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/>`, 18);
const CLE_BASSIN = "eswim-garmin-bassin";
/** « Share your Garmin Connect workout », https://github.com/fulippo/share-your-garmin-workout */
const EXTENSION = `https://chromewebstore.google.com/detail/share-your-garmin-connect/kdpolhnlnkengkmfncjdbfdehglepmff?hl=${bi("fr", "en")}`;
const CONNECT = "https://connect.garmin.com/app/workouts";
/** La liste officielle des montres qui suivent un entraînement de natation en piscine. */
const LISTE_GARMIN = bi("https://support.garmin.com/fr-FR/", "https://support.garmin.com/en-US/") + "?faq=lLvhWrmlMv0vGmyGpWjOX6";

export interface VersionGarmin {
  version: string;
  seance: Seance;
}

/** La fenêtre. `versions` : toutes celles de la séance, l'originale d'abord ; `active` : celle de la fiche. */
export function ouvrirGarmin(versions: VersionGarmin[], active: string) {
  document.getElementById("garmin")?.remove();
  const doigt = matchMedia("(pointer: coarse)").matches, partage = doigt && typeof navigator.share === "function";
  let choix = versions.find((v) => v.version === active) ?? versions[0];
  let bassin: Bassin = 25;
  try {
    if (localStorage.getItem(CLE_BASSIN) === "50") bassin = 50;
  } catch {
    // stockage refusé : on repart de 25 m
  }
  const lien = (adresse: string, texte: string) => `<a class="btn btn-ghost" href="${adresse}" target="_blank" rel="noopener">${ICONE_DEHORS}<span>${texte}</span></a>`;
  const dlg = document.createElement("dialog");
  dlg.id = "garmin";
  dlg.className = "login-dialog garmin-dialog";
  dlg.setAttribute("aria-labelledby", "garmin-titre");
  dlg.innerHTML = typo(`
    <div class="login-box">
      <button type="button" class="fenetre-fermer" data-g="fermer" aria-label="${bi("Fermer", "Close")}">${ICONE_CROIX}</button>
      <h2 id="garmin-titre" tabindex="-1">${bi("Sur ta montre Garmin", "On your Garmin watch")}</h2>
      <p>${bi("La montre te guide dans l'eau : les mètres, la nage et les repos.", "The watch guides you in the water: the meters, the stroke and the rests. The notes are in French for now.")}</p>
      ${
        doigt
          ? `<div class="garmin-info"><p><b>${bi("Il te faut un ordinateur", "You need a computer")}</b> ${bi("avec Chrome ou Edge. Envoie-toi le lien de la séance et ouvre-le dessus.", "with Chrome or Edge. Send yourself the link to the workout and open it there.")}</p>${partage ? `<button type="button" class="btn" data-g="partager">${bi("M'envoyer le lien", "Send me the link")}</button>` : ""}</div>`
          : ""
      }

      <ol class="garmin-etapes">
        <li>
          <h3>${bi("Ajoute l'extension", "Add the extension")} <small>${bi("une seule fois", "only once")}</small></h3>
          <p>${bi("Garmin n'a pas de bouton pour importer une séance. Cette extension gratuite, pour Chrome et Edge, en ajoute un. Elle n'est faite ni par Garmin, ni par ESWIM.", "Garmin has no button to import a workout. This free extension, for Chrome and Edge, adds one. It's made neither by Garmin nor by ESWIM.")}</p>
          ${lien(EXTENSION, bi("Voir l'extension", "See the extension"))}
        </li>
        <li>
          <h3>${bi("Télécharge la séance", "Download the workout")}</h3>
          <p class="garmin-seance" id="garmin-seance"></p>
          ${
            versions.length > 1
              ? `<div class="garmin-choix" role="group" aria-label="Version">
            ${versions.map((v) => `<button type="button" class="opt" data-version="${v.version}">${v.version === "originale" ? `${bi("Originale", "Original")} <span class="opt-n">${metres(v.seance.distance)}</span>` : metres(v.seance.distance)}</button>`).join("")}
          </div>`
              : ""
          }
          <div class="garmin-choix" role="group" aria-label="${bi("Ton bassin", "Your pool")}">
            <button type="button" class="opt" data-bassin="25">${bi("Bassin de 25 m", "25 m pool")}</button>
            <button type="button" class="opt" data-bassin="50">${bi("Bassin de 50 m", "50 m pool")}</button>
          </div>
          <p class="garmin-alerte" id="garmin-alerte" role="status"></p>
          <div class="garmin-fichiers" id="garmin-fichiers"></div>
          <p class="compte-ok" id="garmin-ok" role="status"></p>
        </li>
        <li>
          <h3>${bi("Importe-la dans Garmin Connect", "Import it into Garmin Connect")}</h3>
          <p>${bi("Connecte-toi, clique sur <b>Importer un entraînement</b> et choisis le fichier. La séance s'ouvre : clique sur <b>Envoyer vers l'appareil</b> et choisis ta montre.", "Sign in, click <b>Import Workout</b> and choose the file. The workout opens: click <b>Send to Device</b> and choose your watch.")}</p>
          ${lien(CONNECT, bi("Ouvrir Garmin Connect", "Open Garmin Connect"))}
        </li>
        <li>
          <h3>${bi("Ouvre-la sur la montre", "Open it on the watch")}</h3>
          <p>${bi("Synchronise la montre avec l'appli Garmin Connect de ton téléphone. Puis, sur la montre : <b>START</b>, <b>Nat. piscine</b>, <b>Options</b>, <b>Entraînements</b>.", "Sync the watch with the Garmin Connect app on your phone. Then, on the watch: <b>START</b>, <b>Pool Swim</b>, <b>Options</b>, <b>Workouts</b>.")}</p>
          <p>${bi("Sur une fēnix, maintiens <b>MENU</b> à la place d'Options, puis <b>Entraînement</b>.", "On a fēnix, hold <b>MENU</b> instead of Options, then <b>Training</b>.")}</p>
        </li>
      </ol>

      <details>
        <summary>${bi("Dans l'eau : quand appuyer sur LAP", "In the water: when to press LAP")}</summary>
        <p>${bi("La montre compte les longueurs avec les bras. Pour les <b>jambes</b> et la <b>godille</b>, appuie sur <b>LAP</b> à la fin de la distance. Fais pareil si elle reste bloquée sur une série finie.", "The watch counts lengths from your arms. For <b>kick</b> and <b>sculling</b>, press <b>LAP</b> at the end of the distance. Do the same if it stays stuck on a finished set.")}</p>
        <p>${bi("Quand la séance donne un repos, la montre le compte. Sinon, elle passe toute seule à la suite.", "When the workout gives a rest, the watch counts it down. Otherwise, it moves on by itself.")}</p>
      </details>
      <details>
        <summary>${bi("Le bouton « Importer un entraînement » n'apparaît pas", "The “Import Workout” button doesn't show up")}</summary>
        <p>${bi("Recharge la page de Garmin Connect et attends dix secondes. S'il n'y est toujours pas, mets le site de Garmin en anglais.", "Reload the Garmin Connect page and wait ten seconds. If it still isn't there, switch Garmin's site to English.")}</p>
      </details>
      <details>
        <summary>${bi("Est-ce que ma montre peut le faire ?", "Can my watch do it?")}</summary>
        <p>${bi("Il faut une montre qui suit les <b>entraînements de natation en piscine</b>. C'est le cas des Swim 2, Forerunner 245, 255, 265, 570, 745, 945, 955, 965 et 970, fēnix 5 à 8, epix 2, Enduro, Instinct 1 et 2.", "You need a watch that follows <b>pool swim workouts</b>: Swim 2, Forerunner 245, 255, 265, 570, 745, 945, 955, 965 and 970, fēnix 5 to 8, epix 2, Enduro, Instinct 1 and 2.")}</p>
        <p>${bi("Ce n'est pas le cas des Forerunner 55, Venu 2 Plus et Venu Sq 2. Pour une autre montre, regarde", "The Forerunner 55, Venu 2 Plus and Venu Sq 2 can't. For any other watch, see")} <a href="${LISTE_GARMIN}" target="_blank" rel="noopener">${bi("la liste de Garmin", "Garmin's list")}</a>.</p>
      </details>
    </div>`);
  const ici = <T extends HTMLElement>(id: string) => dlg.querySelector<T>(`#garmin-${id}`)!;

  let fichiers: FichierConnect[] = [];
  const afficher = () => {
    // sur la page anglaise, le titre au moins est en anglais
    fichiers = fichiersConnect({ ...choix.seance, titre: titreEn(choix.seance.titre) }, choix.version, bassin);
    const plusieurs = fichiers.length > 1;
    for (const b of dlg.querySelectorAll<HTMLElement>("[data-bassin]")) b.setAttribute("aria-pressed", String(Number(b.dataset.bassin) === bassin));
    for (const b of dlg.querySelectorAll<HTMLElement>("[data-version]")) b.setAttribute("aria-pressed", String(b.dataset.version === choix.version));
    ici("seance").innerHTML = typo(`<b>${esc(titreEn(choix.seance.titre))}</b>${versions.length > 1 ? "" : `, ${metres(choix.seance.distance)}`}`);
    ici("alerte").textContent = typo([
      fichiers.some((f) => f.horsMur) ? bi(`Certaines distances ne finissent pas au mur dans un bassin de ${bassin} m : à la fin, appuie sur LAP.`, `Some distances don't finish at the wall in a ${bassin} m pool: press LAP at the end.`) : "",
      plusieurs ? bi(`La séance est trop longue pour un seul entraînement : importe les ${fichiers.length} parties, et lance-les l'une après l'autre.`, `The workout is too long for a single one: import the ${fichiers.length} parts, and start them one after the other.`) : "",
    ].filter(Boolean).join(" "));
    ici("fichiers").innerHTML = fichiers
      .map((f, i) => `<button type="button" class="btn${doigt ? " btn-ghost" : ""}" data-fichier="${i}">${ICONE_TELECHARGER}<span>${plusieurs ? `${bi("Partie", "Part")} ${i + 1} · ${typo(esc(metres(f.m)))}` : bi("Télécharger la séance", "Download the workout")}</span></button>`)
      .join("");
    ici("ok").textContent = "";
  };
  afficher();

  dlg.addEventListener("click", (e) => {
    // le catalogue écoute les clics de toute la page : pour lui, un bouton « .opt » est un filtre
    e.stopPropagation();
    const el = e.target as HTMLElement;
    if (el === dlg || el.closest("[data-g=fermer]")) return dlg.close();
    const autre = el.closest<HTMLElement>("[data-version]"), longueur = el.closest<HTMLElement>("[data-bassin]"), bouton = el.closest<HTMLElement>("[data-fichier]");
    if (autre) {
      choix = versions.find((v) => v.version === autre.dataset.version)!;
      afficher();
    } else if (longueur) {
      bassin = Number(longueur.dataset.bassin) as Bassin;
      try {
        localStorage.setItem(CLE_BASSIN, String(bassin));
      } catch {
        // stockage refusé : le choix vaut pour cette fois
      }
      afficher();
    } else if (bouton) {
      const f = fichiers[Number(bouton.dataset.fichier)];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([f.texte], { type: "application/json" }));
      a.download = f.nom;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      ici("ok").textContent = bi(`${f.nom} est dans tes téléchargements.`, `${f.nom} is in your downloads.`);
    } else if (el.closest("[data-g=partager]")) {
      // `?montre` : le bouton « Montre Garmin » se verra aussi sur l'ordinateur
      const url = `${location.origin}${ANGLAIS ? "/en" : ""}/?montre#/seance/${choix.seance.id}${choix.version === "originale" ? "" : `/${choix.version}`}`;
      navigator.share({ title: titreEn(choix.seance.titre), url }).catch(() => {});
    }
  });
  // le bouton « Retour » du navigateur change la page derrière : la fenêtre ne doit pas rester dessus
  const partir = () => dlg.close();
  window.addEventListener("popstate", partir);
  dlg.addEventListener("close", () => {
    window.removeEventListener("popstate", partir);
    dlg.remove();
  });
  document.body.append(dlg);
  dlg.showModal();
  ici("titre").focus({ preventScroll: true });
}
