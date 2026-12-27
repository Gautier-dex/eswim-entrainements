import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

//! ESWIM au poignet : la liste des favoris du site. On en choisit un, la montre télécharge son fichier d'entraînement,
//! et l'ouvre dans sa propre natation en piscine : c'est Garmin qui guide, compte les longueurs et garde les temps.
class EswimApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        if (Seances.reliee()) {
            Seances.actualiser();
            return [new ListeMenu(), new ListeDelegate()];
        }
        var vue = new LiaisonView(false);
        return [vue, new LiaisonDelegate(vue)];
    }
}
