package dev.pages.eswim.essai;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Bundle;
import android.widget.FrameLayout;
import java.util.HashSet;
import java.util.Set;

/** Après un appui long sur une séance : on coche celles à enlever, puis la poubelle. Retour, ou tout décocher, ne supprime rien. */
public class Choisir extends Activity {
    /** la séance touchée, et la hauteur de sa carte à l'écran : elle ne bouge pas sous le doigt */
    static final String ID = "id", HAUT = "haut";

    private final Set<String> choisies = new HashSet<>();
    private Poubelle poubelle;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        String premiere = getIntent().getStringExtra(ID);
        String[] avant = b == null ? new String[] {premiere} : b.getStringArray("choisies");
        for (String id : avant) choisies.add(id);
        EcranDefilant ecran = new EcranDefilant(this, 14, 82);
        ecran.page.addView(new Liste.Tete(this, "À supprimer"));
        for (Seance s : Seance.toutes(this)) {
            Liste.Carte c = Liste.carte(this, s);
            c.cocher(choisies.contains(s.id));
            c.setOnClickListener(v -> {
                boolean oui = choisies.add(s.id) || !choisies.remove(s.id);
                c.cocher(oui);
                poubelle.compter();
                if (choisies.isEmpty()) finish();
            });
            Liste.poser(ecran, c);
            if (b == null && s.id.equals(premiere)) ecran.depart = () -> c.getTop() - getIntent().getIntExtra(HAUT, 0);
        }
        FrameLayout tout = new FrameLayout(this);
        tout.addView(ecran);
        tout.addView(poubelle = new Poubelle());
        setContentView(tout);
        ecran.requestFocus();
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putStringArray("choisies", choisies.toArray(new String[0]));
    }

    private void supprimer() {
        Seance.enlever(this, choisies);
        finish();
    }

    /** La poubelle, et combien de séances elle va prendre. */
    private final class Poubelle extends Fiche.Bouton {
        private final Paint trait = new Paint(Paint.ANTI_ALIAS_FLAG);

        Poubelle() {
            super(Choisir.this, "", Choisir.this::supprimer);
            compter();
        }

        void compter() {
            int n = choisies.size();
            setContentDescription("Supprimer " + n + (n > 1 ? " séances" : " séance"));
            invalidate();
        }

        @Override void dessiner(Canvas c) {
            float u = Dessin.u;
            int encre = 0xFF2B060A;
            Dessin.bouton(c, "", HAUT, 103, Dessin.ROUGE, encre, isPressed());
            Dessin.texte(c, String.valueOf(choisies.size()), 122, 193, 27, 40, Dessin.titreFort, encre);
            c.save();
            c.translate(98 * u, 183.5f * u);
            trait.setColor(encre);
            trait.setStyle(Paint.Style.STROKE);
            trait.setStrokeWidth(2 * u);
            trait.setStrokeCap(Paint.Cap.ROUND);
            trait.setStrokeJoin(Paint.Join.ROUND);
            Path p = new Path();
            p.moveTo(-8 * u, -5 * u); // le couvercle
            p.lineTo(8 * u, -5 * u);
            p.moveTo(-3 * u, -5 * u);
            p.lineTo(-3 * u, -8 * u);
            p.lineTo(3 * u, -8 * u);
            p.lineTo(3 * u, -5 * u);
            p.moveTo(-6 * u, -5 * u); // le bac
            p.lineTo(-5 * u, 8 * u);
            p.lineTo(5 * u, 8 * u);
            p.lineTo(6 * u, -5 * u);
            p.moveTo(-1.8f * u, -1 * u);
            p.lineTo(-1.5f * u, 4 * u);
            p.moveTo(1.8f * u, -1 * u);
            p.lineTo(1.5f * u, 4 * u);
            c.drawPath(p, trait);
            c.restore();
        }
    }
}
