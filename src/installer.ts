/**
 * « Installer l'appli » pour Galaxy Watch : le fichier à télécharger et comment l'envoyer à la montre. L'appli (montre-essai/)
 * n'est pas sur le Play Store, et une montre Samsung n'installe pas un fichier téléchargé depuis son navigateur : il faut
 * passer par le téléphone ou un ordinateur. S'ouvre depuis les favoris, le bas de page, ou /?montre-samsung. Chargée au clic.
 */
import { ICONE_CROIX, svg, typo } from "./commun";
import { ANGLAIS, bi } from "./langue";

const APPLI = "/eswim-montre.apk";
const WEAR_INSTALLER = `https://play.google.com/store/apps/details?id=org.freepoc.wearinstaller2&hl=${bi("fr", "en")}`;
const AIDE = "https://freepoc.org/wear-installer-2-help-page/";
const OUTILS = "https://developer.android.com/tools/releases/platform-tools";
const ICONE_TELECHARGER = svg(`<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>`, 18);

export function ouvrirInstaller() {
  document.getElementById("installer")?.remove();
  const android = /Android/i.test(navigator.userAgent);
  const adresse = `${location.host}${ANGLAIS ? "/en" : ""}/?montre-samsung`;
  const dlg = document.createElement("dialog");
  dlg.id = "installer";
  dlg.className = "login-dialog garmin-dialog";
  dlg.setAttribute("aria-labelledby", "installer-titre");
  dlg.innerHTML = typo(`
    <div class="login-box">
      <button type="button" class="fenetre-fermer" data-i="fermer" aria-label="${bi("Fermer", "Close")}">${ICONE_CROIX}</button>
      <h2 id="installer-titre" tabindex="-1">${bi("ESWIM sur ta Galaxy Watch", "ESWIM on your Galaxy Watch")}</h2>
      <p>${bi("Tes favoris au poignet : la montre te guide série par série, même sans Internet. Il faut une Galaxy Watch 4 ou plus récente.", "Your favorites on your wrist: the watch guides you set by set, even without internet. You need a Galaxy Watch 4 or newer. The app is in French for now.")}</p>
      ${
        android
          ? ""
          : `<p class="garmin-info">${bi(`<b>Ouvre cette page sur ton téléphone Android</b>, celui de ta montre : <b class="installer-adresse">${adresse}</b>`, `<b>Open this page on your Android phone</b>, the one your watch is paired with: <b class="installer-adresse">${adresse}</b>`)}</p>`
      }

      <h3>${bi("Sur le téléphone", "On the phone")}</h3>
      <p class="installer-note">${bi("L'appli n'est pas sur le Play Store. Il faut donc une deuxième appli, Wear Installer 2, pour l'envoyer à la montre. Elle est gratuite, en anglais, et n'a pas de lien avec ESWIM.", "The app isn't on the Play Store, so you need a second app, Wear Installer 2, to send it to the watch. It's free and not related to ESWIM.")}</p>
      <div class="garmin-fichiers">
        <a class="btn${android ? "" : " btn-ghost"}" href="${APPLI}" download="eswim-montre.apk">${ICONE_TELECHARGER}<span>${bi("Télécharger ESWIM", "Download ESWIM")}</span></a>
        <a class="btn btn-ghost" href="${WEAR_INSTALLER}" target="_blank" rel="noopener"><span>Wear Installer 2</span></a>
      </div>

      <h3>${bi("Sur la montre", "On the watch")}</h3>
      <ol>
        <li>${bi("Connecte la montre au même Wi-Fi que le téléphone.", "Connect the watch to the same Wi-Fi as the phone.")}</li>
        <li>${bi("Ouvre <b>Paramètres</b>, <b>À propos de la montre</b>, <b>Informations sur le logiciel</b>. Touche plusieurs fois la version du logiciel, jusqu'au message sur le mode développeur.", "Open <b>Settings</b>, <b>About watch</b>, <b>Software information</b>. Tap <b>Software version</b> several times, until the message about developer mode.")}</li>
        <li>${bi("Dans <b>Paramètres</b>, <b>Options de développement</b>, active <b>Débogage ADB</b>, puis <b>Débogage sans fil</b>. Une adresse s'affiche, comme 192.168.1.7.", "In <b>Settings</b>, <b>Developer options</b>, turn on <b>ADB debugging</b>, then <b>Wireless debugging</b>. An address appears, like 192.168.1.7.")}</li>
      </ol>

      <h3>${bi("Dans Wear Installer 2", "In Wear Installer 2")}</h3>
      <ol>
        <li>${bi("Tape l'adresse de la montre, puis <b>Done</b>.", "Type in the watch's address, then <b>Done</b>.")}</li>
        <li>${bi("Dans le menu, choisis <b>Pair with watch</b>, puis <b>Enable</b>. Sur la montre, touche <b>Associer un nouvel appareil</b>.", "In the menu, choose <b>Pair with watch</b>, then <b>Enable</b>. On the watch, tap <b>Pair new device</b>.")}</li>
        <li>${bi("Tape le code à 6 chiffres de la montre, un espace, le port à 5 chiffres, puis <b>Done</b>.", "Type in the watch's 6-digit code, a space, the 5-digit port, then <b>Done</b>.")}
          <small>${bi("Le port, ce sont les chiffres après les deux-points.", "The port is the digits after the colon.")}</small></li>
        <li>${bi("La montre affiche maintenant un autre port, à côté de son adresse. Tape-le dans la case prévue, à côté de l'adresse.", "The watch now shows another port, next to its address. Type it in the box next to the address.")}</li>
        <li>${bi("Choisis <b>Custom APK</b>, le fichier <b>eswim-montre.apk</b>, puis <b>Install</b>.", "Choose <b>Custom APK</b>, the file <b>eswim-montre.apk</b>, then <b>Install</b>.")}</li>
      </ol>

      <h3>${bi("Pour finir", "To finish")}</h3>
      <ol>
        <li>${bi("Sur la montre, ouvre ESWIM et touche <b>Relier au téléphone</b> : six chiffres s'affichent.", "On the watch, open ESWIM and tap <b>Relier au téléphone</b>: six digits appear.")}</li>
        <li>${bi("Ici, dans tes <b>Favoris</b>, touche <b>Envoyer sur ma montre</b>, choisis tes séances et tape les six chiffres.", "Here, in your <b>Favorites</b>, tap <b>Send to my watch</b>, choose your workouts and type in the six digits.")}</li>
        <li>${bi("Coupe <b>Débogage sans fil</b> et <b>Débogage ADB</b> sur la montre : ils ne servent qu'à installer.", "Turn off <b>Wireless debugging</b> and <b>ADB debugging</b> on the watch: they are only for installing.")}</li>
      </ol>

      <details>
        <summary>${bi("Le téléphone ne trouve pas la montre ?", "The phone can't find the watch?")}</summary>
        <p>${bi("Certains Wi-Fi, comme ceux des écoles, séparent les appareils : utilise plutôt celui de la maison. Coupe le VPN du téléphone, garde l'écran de la montre allumé, puis redémarre les deux si besoin.", "Some Wi-Fi networks, like those in schools, keep devices apart: use the one at home instead. Turn off any VPN on the phone, keep the watch's screen on, and restart both if needed.")} <a href="${AIDE}" target="_blank" rel="noopener">${bi("L'aide de Wear Installer 2, en anglais", "Wear Installer 2's help page")}</a></p>
      </details>
      <details>
        <summary>${bi("Installer depuis un ordinateur", "Install from a computer")}</summary>
        <p>${bi("Prépare la montre comme plus haut, puis utilise", "Get the watch ready as above, then use")} <a href="${OUTILS}" target="_blank" rel="noopener">${bi("les outils Android de Google", "Google's Android tools")}</a> ${bi("dans le dossier du fichier téléchargé. Les deux ports sont différents, comme plus haut.", "in the folder of the downloaded file. The two ports are different, as above.")}</p>
        <pre><code>adb pair ${bi("ADRESSE:PORT", "ADDRESS:PORT")}
adb connect ${bi("ADRESSE:PORT", "ADDRESS:PORT")}
adb install -r eswim-montre.apk</code></pre>
      </details>
    </div>`);
  dlg.addEventListener("click", (e) => {
    // le catalogue écoute les clics de toute la page
    e.stopPropagation();
    if (e.target === dlg || (e.target as HTMLElement).closest("[data-i=fermer]")) dlg.close();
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
  dlg.querySelector<HTMLElement>("#installer-titre")!.focus({ preventScroll: true });
}
