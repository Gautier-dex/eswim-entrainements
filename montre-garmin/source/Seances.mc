import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.WatchUi;

//! Ce que la montre garde : les favoris, la longueur du bassin, et les derniers entraînements téléchargés.
module Seances {
    //! Au-delà, le plus ancien s'efface : la mémoire d'une montre tient peu d'entraînements.
    const GARDES = 5;

    function reliee() as Boolean {
        return Storage.getValue("seances") != null;
    }

    function toutes() as Array<Dictionary> {
        var s = Storage.getValue("seances");
        return s instanceof Array ? s as Array<Dictionary> : [];
    }

    function bassin() as Number {
        return Storage.getValue("bassin") == 50 ? 50 : 25;
    }

    function changerBassin() as Number {
        var b = bassin() == 25 ? 50 : 25;
        Storage.setValue("bassin", b);
        return b;
    }

    //! Prend la réponse du site ; vrai si la montre est bien reliée.
    function garder(recu as Dictionary or String or Null) as Boolean {
        if (!(recu instanceof Dictionary) || recu["reliee"] != true || recu["attend"] == true) {
            return false;
        }
        if (recu["seances"] instanceof Array) {
            Storage.setValue("seances", recu["seances"] as Array<Dictionary>);
            Storage.setValue("version", recu["version"].toString());
        }
        return true;
    }

    function actualiser() as Void {
        Site.demanderListe(new Lang.Method(Seances, :surListe));
    }

    //! À l'ouverture, sans rien dire : si les favoris ont changé et que la liste est à l'écran, elle se refait.
    function surListe(code as Number, recu as Dictionary or String or Null) as Void {
        if (code != 200 || !garder(recu) || !((recu as Dictionary)["seances"] instanceof Array)) {
            return;
        }
        if (WatchUi has :getCurrentView && WatchUi.getCurrentView()[0] instanceof ListeMenu) {
            WatchUi.switchToView(new ListeMenu(), new ListeDelegate(), WatchUi.SLIDE_IMMEDIATE);
        }
    }

    // ---------- Les entraînements déjà sur la montre ----------

    function gardes() as Array<Array> {
        var g = Storage.getValue("gardes");
        return g instanceof Array ? g as Array<Array> : [];
    }

    function chercher(numero as Number) as Workout? {
        var tous = PersistedContent.getAppWorkouts();
        for (var w = tous.next(); w != null; w = tous.next()) {
            if (w.getId() == numero) {
                return w as Workout;
            }
        }
        return null;
    }

    //! L'entraînement déjà téléchargé pour cette séance : il sert quand le téléphone est loin.
    function dejaLa(cle as String) as Workout? {
        var g = gardes();
        for (var i = 0; i < g.size(); i++) {
            if (cle.equals(g[i][0])) {
                return chercher(g[i][1] as Number);
            }
        }
        return null;
    }

    //! Retient celui qui vient d'arriver, et efface celui qu'il remplace ou le plus ancien.
    function retenir(cle as String, w as Workout) as Void {
        var numero = w.getId(), avant = gardes(), apres = [] as Array<Array>;
        for (var i = 0; i < avant.size(); i++) {
            if (!cle.equals(avant[i][0]) && avant[i][1] != numero) {
                apres.add(avant[i]);
            } else if (avant[i][1] != numero) {
                effacer(avant[i][1] as Number);
            }
        }
        apres.add([cle, numero]);
        while (apres.size() > GARDES) {
            effacer(apres[0][1] as Number);
            apres = apres.slice(1, null);
        }
        Storage.setValue("gardes", apres as Array<Array<String or Number>>);
    }

    function effacer(numero as Number) as Void {
        var w = chercher(numero);
        if (w != null) {
            w.remove();
        }
    }
}
