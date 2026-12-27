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
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(BLEU, Graphics.COLOR_TRANSPARENT);
        dc.drawText(l / 2, h * 20 / 100, Graphics.FONT_SMALL, _titre, centre);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var haut = 32;
        if (!_grand.equals("")) {
            dc.drawText(l / 2, h * 43 / 100, Graphics.FONT_NUMBER_MEDIUM, _grand, centre);
            haut = 56;
        }
        new WatchUi.TextArea({
            :text => _texte,
            :color => Graphics.COLOR_WHITE,
            :font => [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY] as Array<FontDefinition>,
            :justification => centre,
            :locX => WatchUi.LAYOUT_HALIGN_CENTER,
            :locY => h * haut / 100,
            :width => l * 76 / 100,
            :height => h * (84 - haut) / 100
        }).draw(dc);
    }
}
