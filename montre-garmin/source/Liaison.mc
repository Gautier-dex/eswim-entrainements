import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

//! Relier la montre au site : elle affiche un code, on le tape une fois sur le site, et les favoris arrivent.
class LiaisonView extends MessageView {
    private var _minuteur as Timer.Timer = new Timer.Timer();
    private var _enCours as Boolean = false;
    private var _parDessus as Boolean;

    //! `parDessus` : ouvert depuis la liste, qu'il faut alors retirer aussi.
    function initialize(parDessus as Boolean) {
        MessageView.initialize();
        _parDessus = parDessus;
    }

    function onShow() as Void {
        demander();
    }

    function onHide() as Void {
        _minuteur.stop();
    }

    function demander() as Void {
        _minuteur.stop();
        dire("ESWIM", "Je demande un code...", "");
        Site.demanderCode(method(:surCode));
    }

    function surCode(code as Number, recu as Dictionary or String or Null) as Void {
        if (code != 200 || !(recu instanceof Dictionary) || !(recu["code"] instanceof String)) {
            dire("Pas de code", Site.raison(code), "");
            return;
        }
        Storage.setValue("jeton", recu["jeton"] as String);
        dire("Ton code", "Tape-le sur le site ESWIM, dans tes favoris.", recu["code"] as String);
        _enCours = false;
        _minuteur.start(method(:regarder), 4000, true);
    }

    //! Le code a-t-il été tapé ?
    function regarder() as Void {
        if (!_enCours) {
            _enCours = true;
            Site.demanderListe(method(:surListe));
        }
    }

    function surListe(code as Number, recu as Dictionary or String or Null) as Void {
        _enCours = false;
        if (code == 200 && Seances.garder(recu)) {
            _minuteur.stop();
            if (_parDessus) {
                WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
            }
            WatchUi.switchToView(new ListeMenu(), new ListeDelegate(), WatchUi.SLIDE_LEFT);
        }
    }
}

class LiaisonDelegate extends WatchUi.BehaviorDelegate {
    private var _vue as LiaisonView;

    function initialize(vue as LiaisonView) {
        BehaviorDelegate.initialize();
        _vue = vue;
    }

    //! Un nouveau code.
    function onSelect() as Boolean {
        _vue.demander();
        return true;
    }
}
