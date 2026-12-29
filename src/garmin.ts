/**
 * « Montre Garmin », au bas d'une fiche : la fenêtre qui donne le fichier de la séance (fit.ts) et explique comment le
 * copier sur la montre (câble USB, dossier GARMIN/NewFiles). Chargée seulement au clic.
 */
import { ICONE_CROIX, esc, metres, svg, typo } from "./commun.ts";
import { derouler } from "./derouler.ts";
import { fichiersDe, partiesDe, type Bassin, type Fichier } from "./fit.ts";
import { bi } from "./langue.ts";
import type { Seance } from "./types.ts";

const ICONE_TELECHARGER = svg(`<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>`, 18);
const CLE_BASSIN = "eswim-garmin-bassin";
/** La liste officielle des montres qui suivent un entraînement de natation en piscine. */
const LISTE_GARMIN = bi("https://support.garmin.com/fr-FR/", "https://support.garmin.com/en-US/") + "?faq=lLvhWrmlMv0vGmyGpWjOX6";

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
      <button type="button" class="fenetre-fermer" data-g="fermer" aria-label="${bi("Fermer", "Close")}">${ICONE_CROIX}</button>
      <h2 id="garmin-titre" tabindex="-1">${bi(`Sur ta montre Garmin`, `On your Garmin watch`)}</h2>
      <p>${bi(`Télécharge la séance, copie-la sur la montre avec son câble, et la montre te guide : les mètres, la nage et les repos.`, `Download the workout, copy it to the watch with its cable, and the watch guides you: the meters, the stroke and the rests. The names of the sets are in French for now.`)}</p>
      ${
        doigt
          ? `<p class="garmin-info">${bi(`<b>Il te faut un ordinateur.</b> Garmin ne laisse pas ajouter ce fichier depuis un téléphone ou une tablette. Envoie-toi le lien de la séance et ouvre-le sur un ordinateur.`, `<b>You need a computer.</b> Garmin doesn't allow adding this file from a phone or a tablet. Send yourself the link to the workout and open it on a computer.`)}</p>`
          : ""
      }
      <details>
        <summary>${bi(`Est-ce que ma montre peut le faire ?`, `Can my watch do it?`)}</summary>
        <p>${bi(`Il faut une montre qui suit les <b>entraînements de natation en piscine</b>. C'est le cas des Swim 2, Forerunner 245, 255, 265, 570, 745, 945, 955, 965 et 970, fēnix 5 à 8, epix 2, Enduro, Instinct 1 et 2.`, `You need a watch that follows <b>pool swim workouts</b>: Swim 2, Forerunner 245, 255, 265, 570, 745, 945, 955, 965 and 970, fēnix 5 to 8, epix 2, Enduro, Instinct 1 and 2.`)}</p>
        <p>${bi("Ce n'est pas le cas des Forerunner 55, Venu 2 Plus et Venu Sq 2. Pour une autre montre, regarde", "The Forerunner 55, Venu 2 Plus and Venu Sq 2 can't. For any other watch, see")} <a href="${LISTE_GARMIN}" target="_blank" rel="noopener">${bi("la liste de Garmin", "Garmin's list")}</a>.</p>
      </details>

      <h3 id="garmin-bassin">${bi("Ton bassin", "Your pool")}</h3>
      <div class="garmin-choix" role="group" aria-labelledby="garmin-bassin">
        <button type="button" class="opt" data-bassin="25">${bi("25 mètres", "25 meters")}</button>
        <button type="button" class="opt" data-bassin="50">${bi("50 mètres", "50 meters")}</button>
      </div>
      <p class="garmin-alerte" id="garmin-alerte" role="status"></p>
      <div class="garmin-fichiers" id="garmin-fichiers"></div>
      <p class="compte-ok" id="garmin-ok" role="status"></p>

      <h3>${bi(`La mettre sur la montre`, `Put it on the watch`)}</h3>
      <ol>
        <li>${bi(`Branche la montre à l'ordinateur avec son câble de charge.`, `Plug the watch into the computer with its charging cable.`)}</li>
        <li>${bi(`Ouvre le dossier de la montre, puis <b>GARMIN</b>, puis <b>NewFiles</b>.`, `Open the watch's folder, then <b>GARMIN</b>, then <b>NewFiles</b>.`)}
          <small>${bi(`<b>Windows :</b> Explorateur de fichiers, « Ce PC », puis ta montre.`, `<b>Windows:</b> File Explorer, “This PC”, then your watch.`)}</small>
          <small>${bi("<b>Mac :</b> la plupart des montres n'apparaissent pas dans le Finder. Ouvre la tienne avec", "<b>Mac:</b> most watches don't show up in the Finder. Open yours with")} <a href="https://openmtp.ganeshrvel.com/" target="_blank" rel="noopener">OpenMTP</a>, ${bi("un logiciel gratuit", "a free app")}.</small></li>
        <li>${bi(`Copie le fichier dans ce dossier, puis débranche la montre.`, `Copy the file into this folder, then unplug the watch.`)}</li>
        <li>${bi(`Sur la montre : <b>START</b>, <b>Nat. piscine</b>, <b>Options</b>, <b>Entraînements</b>. La séance est dans la liste.`, `On the watch: <b>START</b>, <b>Pool Swim</b>, <b>Options</b>, <b>Workouts</b>. The workout is in the list.`)}
          <small>${bi(`Sur une fēnix, garde le bouton MENU enfoncé pour voir « Entraînement ». Si la séance n'y est pas, redémarre la montre.`, `On a fēnix, hold the MENU button to see “Training”. If the workout isn't there, restart the watch.`)}</small></li>
      </ol>

      <h3>${bi("Dans l'eau", "In the water")}</h3>
      <ul>
        <li>${bi(`Quand la séance donne un repos, la montre le compte. Sinon, elle passe toute seule à la suite.`, `When the workout gives a rest, the watch counts it down. Otherwise, it moves on by itself.`)}</li>
        <li>${bi(`<b>Jambes et godille :</b> la montre compte les longueurs avec les bras. Pour ces séries, appuie sur <b>LAP</b> à chaque arrivée.`, `<b>Kick and sculling:</b> the watch counts lengths from your arms. For these sets, press <b>LAP</b> at each finish.`)}</li>
        <li>${bi(`Si elle reste bloquée sur une série finie, appuie aussi sur <b>LAP</b>.`, `If it stays stuck on a finished set, press <b>LAP</b> too.`)}</li>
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
      horsMur ? bi(`Certaines distances ne finissent pas au mur dans un bassin de ${bassin} m : à la fin, appuie sur LAP.`, `Some distances don't finish at the wall in a ${bassin} m pool: press LAP when you finish.`) : "",
      plusieurs ? bi(`La séance est trop longue pour un seul entraînement : elle est en ${fichiers.length} parties, à lancer l'une après l'autre.`, `This workout is too long for a single file: it comes in ${fichiers.length} parts, to start one after the other.`) : "",
    ].filter(Boolean).join(" ");
    ici("fichiers").innerHTML = fichiers
      .map((f, i) => `<button type="button" class="btn${doigt ? " btn-ghost" : ""}" data-fichier="${i}">${ICONE_TELECHARGER}<span>${plusieurs ? `${bi("Partie", "Part")} ${i + 1} · ${esc(metres(f.m))}` : bi("Télécharger le fichier", "Download the file")}</span></button>`)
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
      ici("ok").textContent = bi(`${f.nom} est dans tes téléchargements.`, `${f.nom} is in your downloads.`);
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
