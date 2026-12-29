import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.System;
import Toybox.WatchUi;

//! Télécharge l'entraînement d'une séance, puis le donne à la natation en piscine de la montre.
class OuvrirView extends MessageView {
    private var _id as String;
    private var _titre as String;
    private var _bassin as Number;
    private var _partie as Number;
    private var _demande as Boolean = false;
    private var _entrainement as Workout?;

    function initialize(seance as Dictionary, partie as Number) {
        MessageView.initialize();
        _id = seance["id"] as String;
        _titre = seance["titre"] as String;
        _bassin = Seances.bassin();
        _partie = partie;
    }

    function onShow() as Void {
        if (!_demande) {
            _demande = true;
            telecharger();
        }
    }

    private function cle() as String {
        return _id + "/" + _bassin + "/" + _partie;
    }

    private function telecharger() as Void {
        dire("Je charge", _titre, "");
        Site.telecharger(_id, _bassin, _partie, method(:surFichier));
    }

    function surFichier(code as Number, recu as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        var w = null;
        if (code == 200) {
            if (recu instanceof PersistedContent.Iterator) {
                w = recu.next();
            }
            if (!(w instanceof Workout)) {
                dire("Pas possible", "Cette montre ne prend pas les séances de piscine.", "");
                return;
            }
            Seances.retenir(cle(), w);
        } else {
            // le téléphone est loin : la séance est peut-être déjà là
            w = Seances.dejaLa(cle());
            if (w == null) {
                dire("Raté", Site.raison(code), "");
                return;
            }
        }
        _entrainement = w as Workout;
        dire("C'est prêt", "Appuie pour l'ouvrir dans Natation en piscine.", "");
        ouvrir();
    }

    //! La montre demande une confirmation, puis quitte ESWIM pour sa natation.
    private function ouvrir() as Void {
        var w = _entrainement;
        if (w != null) {
            try {
                System.exitTo(w.toIntent());
            } catch (e instanceof System.PreviousOperationNotCompleteException) {
                // la confirmation est déjà à l'écran
            }
        }
    }

    function appuyer() as Void {
        if (_entrainement != null) {
            ouvrir();
        } else {
            telecharger();
        }
    }
}

class OuvrirDelegate extends WatchUi.BehaviorDelegate {
    private var _vue as OuvrirView;

    function initialize(vue as OuvrirView) {
        BehaviorDelegate.initialize();
        _vue = vue;
    }

    function onSelect() as Boolean {
        _vue.appuyer();
        return true;
    }
}
