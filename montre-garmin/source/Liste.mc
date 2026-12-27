import Toybox.Lang;
import Toybox.WatchUi;

//! Les favoris, puis les réglages.
class ListeMenu extends WatchUi.Menu2 {
    function initialize() {
        Menu2.initialize({ :title => "ESWIM" });
        var s = Seances.toutes();
        for (var i = 0; i < s.size(); i++) {
            addItem(new WatchUi.MenuItem(s[i]["titre"] as String, s[i]["m"].toString() + " m", i, { :alignment => WatchUi.MenuItem.MENU_ITEM_LABEL_ALIGN_LEFT }));
        }
        if (s.size() == 0) {
            addItem(new WatchUi.MenuItem("Aucun favori", "Ajoute-en sur le site", :rien, null));
        }
        addItem(new WatchUi.MenuItem("Bassin", Seances.bassin() + " m", :bassin, null));
        addItem(new WatchUi.MenuItem("Relier un téléphone", "Avec un nouveau code", :relier, null));
    }
}

class ListeDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var quoi = item.getId();
        if (quoi instanceof Number) {
            choisir(Seances.toutes()[quoi]);
        } else if (quoi == :bassin) {
            item.setSubLabel(Seances.changerBassin() + " m");
            WatchUi.requestUpdate();
        } else if (quoi == :relier) {
            var vue = new LiaisonView(true);
            WatchUi.pushView(vue, new LiaisonDelegate(vue), WatchUi.SLIDE_LEFT);
        }
    }

    //! Les séances de plus de 50 étapes sont en plusieurs entraînements.
    function choisir(seance as Dictionary) as Void {
        var parties = (seance["parties"] as Dictionary)[Seances.bassin().toString()] as Number;
        if (parties == 1) {
            ouvrir(seance, 1);
            return;
        }
        var menu = new WatchUi.Menu2({ :title => "En " + parties + " parties" });
        for (var i = 1; i <= parties; i++) {
            menu.addItem(new WatchUi.MenuItem("Partie " + i, null, i, null));
        }
        WatchUi.pushView(menu, new PartieDelegate(seance), WatchUi.SLIDE_LEFT);
    }

    static function ouvrir(seance as Dictionary, partie as Number) as Void {
        var vue = new OuvrirView(seance, partie);
        WatchUi.pushView(vue, new OuvrirDelegate(vue), WatchUi.SLIDE_LEFT);
    }
}

class PartieDelegate extends WatchUi.Menu2InputDelegate {
    private var _seance as Dictionary;

    function initialize(seance as Dictionary) {
        Menu2InputDelegate.initialize();
        _seance = seance;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        ListeDelegate.ouvrir(_seance, item.getId() as Number);
    }
}
