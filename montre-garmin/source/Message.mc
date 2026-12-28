import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

const BLEU = 0x55AAFF;

//! Un écran simple : un titre, un code en grand s'il y en a un, et une phrase.
class MessageView extends WatchUi.View {
    private var _titre as String = "ESWIM";
    private var _texte as String = "";
    private var _grand as String = "";

    function initialize() {
        View.initialize();
    }

    function dire(titre as String, texte as String, grand as String) as Void {
        _titre = titre;
        _texte = texte;
        _grand = grand;
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Dc) as Void {
        var l = dc.getWidth(), h = dc.getHeight(), centre = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        var milieu = l / 2, haut = h * 32 / 100;
        // les Instinct ont une petite fenêtre ronde en haut à droite : le titre se met à côté, le reste dessous
        var fenetre = WatchUi has :getSubscreen ? WatchUi.getSubscreen() : null;
        if (fenetre != null) {
            milieu = (l / 10 + fenetre.x) / 2;
            haut = plusGrand(haut, fenetre.y + fenetre.height);
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(BLEU, Graphics.COLOR_TRANSPARENT);
        dc.drawText(milieu, h * 20 / 100, Graphics.FONT_SMALL, _titre, centre);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        if (!_grand.equals("")) {
            var police = policeDuCode(dc, l * 84 / 100), demi = dc.getFontHeight(police) / 2;
            var y = plusGrand(h * 43 / 100, fenetre != null ? haut + demi : 0);
            dc.drawText(l / 2, y, police, _grand, centre);
            haut = plusGrand(h * 56 / 100, fenetre != null ? y + demi : 0);
        }
        new WatchUi.TextArea({
            :text => _texte,
            :color => Graphics.COLOR_WHITE,
            :font => [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<FontDefinition>,
            :justification => centre,
            :locX => WatchUi.LAYOUT_HALIGN_CENTER,
            :locY => haut,
            :width => l * 76 / 100,
            :height => h * (h < 200 ? 94 : 84) / 100 - haut // les petits écrans n'ont pas de place à perdre
        }).draw(dc);
    }

    //! Les plus gros chiffres qui tiennent dans la largeur : ils changent beaucoup d'une montre à l'autre.
    private function policeDuCode(dc as Dc, largeur as Number) as FontDefinition {
        var polices = [Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD, Graphics.FONT_LARGE] as Array<FontDefinition>;
        for (var i = 0; i < polices.size(); i++) {
            if (dc.getTextWidthInPixels(_grand, polices[i]) <= largeur) {
                return polices[i];
            }
        }
        return Graphics.FONT_MEDIUM;
    }

    private function plusGrand(a as Number, b as Number) as Number {
        return a > b ? a : b;
    }
}
