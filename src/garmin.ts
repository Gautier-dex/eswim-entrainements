/**
 * « Montre Garmin », au bas d'une fiche : la fenêtre qui donne le fichier de la séance (fit.ts) et explique comment le
 * copier sur la montre (câble USB, dossier GARMIN/NewFiles). Chargée seulement au clic.
 */
import { ICONE_CROIX, esc, metres, svg, typo } from "./commun.ts";
import { derouler } from "./derouler.ts";
import { fichiersDe, partiesDe, type Bassin, type Fichier } from "./fit.ts";
import type { Seance } from "./types.ts";

const ICONE_TELECHARGER = svg(`<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>`, 18);
const CLE_BASSIN = "eswim-garmin-bassin";
/** La liste officielle des montres qui suivent un entraînement de natation en piscine. */
const LISTE_GARMIN = "https://support.garmin.com/fr-FR/?faq=lLvhWrmlMv0vGmyGpWjOX6";

/** « Montre Garmin » : la longueur du bassin, le fichier, et comment le mettre sur la montre. */
export function ouvrirGarmin(s: Seance, version: string) {
  document.getElementById("garmin")?.remove();
  const doigt = matchMedia("(pointer: coarse)").matches;
  let bassin: Bassin = 25;
  try {
    if (localStorage.getItem(CLE_BASSIN) === "50") bassin = 50;
  } catch {
    // stockage refusé : on repart de 25 m
  }
  const dlg = document.createElement("dialog");
  dlg.id = "garmin";
  dlg.className = "login-dialog garmin-dialog";
  dlg.setAttribute("aria-labelledby", "garmin-titre");
  dlg.innerHTML = typo(`
    <div class="login-box">
      <button type="button" class="fenetre-fermer" data-g="fermer" aria-label="Fermer">${ICONE_CROIX}</button>
      <h2 id="garmin-titre" tabindex="-1">Sur ta montre Garmin</h2>
      <p>Télécharge la séance, copie-la sur la montre avec son câble, et la montre te guide : les mètres, la nage et les repos.</p>
      ${
        doigt
          ? `<p class="garmin-info"><b>Il te faut un ordinateur.</b> Garmin ne laisse pas ajouter ce fichier depuis un téléphone ou une tablette. Envoie-toi le lien de la séance et ouvre-le sur un ordinateur.</p>`
          : ""
      }
      <details>
        <summary>Est-ce que ma montre peut le faire ?</summary>
        <p>Il faut une montre qui suit les <b>entraînements de natation en piscine</b>. C'est le cas des Swim 2, Forerunner 245, 255, 265, 570, 745, 945, 955, 965 et 970, fēnix 5 à 8, epix 2, Enduro, Instinct 1 et 2.</p>
        <p>Ce n'est pas le cas des Forerunner 55, Venu 2 Plus et Venu Sq 2. Pour une autre montre, regarde <a href="${LISTE_GARMIN}" target="_blank" rel="noopener">la liste de Garmin</a>.</p>
      </details>

      <h3 id="garmin-bassin">Ton bassin</h3>
      <div class="garmin-choix" role="group" aria-labelledby="garmin-bassin">
        <button type="button" class="opt" data-bassin="25">25 mètres</button>
        <button type="button" class="opt" data-bassin="50">50 mètres</button>
      </div>
      <p class="garmin-alerte" id="garmin-alerte" role="status"></p>
      <div class="garmin-fichiers" id="garmin-fichiers"></div>
      <p class="compte-ok" id="garmin-ok" role="status"></p>

      <h3>La mettre sur la montre</h3>
      <ol>
        <li>Branche la montre à l'ordinateur avec son câble de charge.</li>
        <li>Ouvre le dossier de la montre, puis <b>GARMIN</b>, puis <b>NewFiles</b>.
          <small><b>Windows :</b> Explorateur de fichiers, « Ce PC », puis ta montre.</small>
          <small><b>Mac :</b> la plupart des montres n'apparaissent pas dans le Finder. Ouvre la tienne avec <a href="https://openmtp.ganeshrvel.com/" target="_blank" rel="noopener">OpenMTP</a>, un logiciel gratuit.</small></li>
        <li>Copie le fichier dans ce dossier, puis débranche la montre.</li>
        <li>Sur la montre : <b>START</b>, <b>Nat. piscine</b>, <b>Options</b>, <b>Entraînements</b>. La séance est dans la liste.
          <small>Sur une fēnix, garde le bouton MENU enfoncé pour voir « Entraînement ». Si la séance n'y est pas, redémarre la montre.</small></li>
      </ol>

      <h3>Dans l'eau</h3>
      <ul>
        <li>Quand la séance donne un repos, la montre le compte. Sinon, elle passe toute seule à la suite.</li>
        <li><b>Jambes et godille :</b> la montre compte les longueurs avec les bras. Pour ces séries, appuie sur <b>LAP</b> à chaque arrivée.</li>
        <li>Si elle reste bloquée sur une série finie, appuie aussi sur <b>LAP</b>.</li>
      </ul>
    </div>`);
  const ici = <T extends HTMLElement>(id: string) => dlg.querySelector<T>(`#garmin-${id}`)!;

  let fichiers: Fichier[] = [];
  const afficher = () => {
    fichiers = fichiersDe(s, version, bassin);
    const plusieurs = fichiers.length > 1;
    dlg.querySelectorAll<HTMLElement>("[data-bassin]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.bassin) === bassin)));
    const horsMur = partiesDe(derouler(s), bassin).flat().some((n) => (n.type === "fois" ? n.etapes : [n]).some((e) => e.type === "nage" && e.m % bassin));
    ici("alerte").textContent = [
      horsMur ? `Certaines distances ne finissent pas au mur dans un bassin de ${bassin} m : à la fin, appuie sur LAP.` : "",
      plusieurs ? `La séance est trop longue pour un seul entraînement : elle est en ${fichiers.length} parties, à lancer l'une après l'autre.` : "",
    ].filter(Boolean).join(" ");
    ici("fichiers").innerHTML = fichiers
      .map((f, i) => `<button type="button" class="btn${doigt ? " btn-ghost" : ""}" data-fichier="${i}">${ICONE_TELECHARGER}<span>${plusieurs ? `Partie ${i + 1} · ${esc(metres(f.m))}` : "Télécharger le fichier"}</span></button>`)
      .join("");
  };
  afficher();

  dlg.addEventListener("click", (e) => {
    // le catalogue écoute les clics de toute la page : pour lui, un bouton « .opt » est un filtre
    e.stopPropagation();
    const el = e.target as HTMLElement;
    if (el === dlg || el.closest("[data-g=fermer]")) return dlg.close();
    const choix = el.closest<HTMLElement>("[data-bassin]"), bouton = el.closest<HTMLElement>("[data-fichier]");
    if (choix) {
      bassin = Number(choix.dataset.bassin) as Bassin;
      try {
        localStorage.setItem(CLE_BASSIN, String(bassin));
      } catch {
        // stockage refusé : le choix vaut pour cette fois
      }
      ici("ok").textContent = "";
      afficher();
    } else if (bouton) {
      const f = fichiers[Number(bouton.dataset.fichier)];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([f.octets], { type: "application/vnd.ant.fit" }));
      a.download = f.nom;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      ici("ok").textContent = `${f.nom} est dans tes téléchargements.`;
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
