package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** L'aperçu d'une séance : ce qu'on va nager, bloc par bloc, et « Nager ». */
public class Fiche extends Activity {
    @Override protected void onResume() {
        super.onResume();
        Dessin.preparer(this);
        Seance s = Seance.trouver(this, getIntent().getStringExtra("id"));
        if (s == null) { // retirée des favoris entre-temps
            finish();
            return;
        }
        boolean reprise = s.avance(this) != null;

        EcranDefilant ecran = new EcranDefilant(this, 32, 74);
        ecran.page.addView(texte(s.titre, 24, Dessin.CLAIR, true, 24, 0, Gravity.CENTER_HORIZONTAL));
        ecran.page.addView(texte(Dessin.nombre(s.m) + " m · " + s.duree, 14, Dessin.DOUX, false, 20, 5, Gravity.CENTER_HORIZONTAL));
        ecran.page.addView(new Barre(this, s));
        if (!s.materiel.isEmpty()) ecran.page.addView(texte(s.materiel, 13.5f, Dessin.BONNET, false, 26, 8, Gravity.CENTER_HORIZONTAL));
        for (Seance.Bloc b : s.blocs) {
            String m = Dessin.nombre(b.m) + "\u202fm";
            SpannableString t = new SpannableString(b.titre + "  " + m);
            t.setSpan(new ForegroundColorSpan(Dessin.EAU), t.length() - m.length(), t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            ecran.page.addView(texte(t, 22, Dessin.CLAIR, true, 20, 17, Gravity.START));
            for (Seance.Ligne l : b.lignes) ecran.page.addView(texte(l.texte.replaceAll("(\\d) (s|m|min)\\b", "$1\u00a0$2"), 14, l.niveau > 0 ? Dessin.DOUX : 0xFFDCEBF2, false, 20 + 9 * l.niveau, 5, Gravity.START));
        }
        FrameLayout tout = new FrameLayout(this);
        tout.addView(ecran);
        tout.addView(new Bouton(this, reprise ? "Reprendre" : "Nager", () -> startActivity(new Intent(this, Nage.class).putExtra("id", s.id))));
        setContentView(tout);
        ecran.requestFocus();
    }

    private TextView texte(CharSequence t, float taille, int couleur, boolean titre, float bord, float haut, int cote) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTypeface(titre ? Dessin.titreFort : Dessin.texte);
        v.setTextSize(0, taille * Dessin.u);
        v.setTextColor(couleur);
        v.setGravity(cote);
        v.setIncludeFontPadding(false);
        if (titre) v.setBreakStrategy(android.text.Layout.BREAK_STRATEGY_BALANCED);
        v.setLineSpacing(0, titre ? 0.95f : 1.08f);
        int droite = Math.round((cote == Gravity.START ? 19 : bord) * Dessin.u);
        v.setPadding(Math.round(bord * Dessin.u), Math.round(haut * Dessin.u), droite, 0);
        return v;
    }

    private static final class Barre extends View {
        private final Seance s;

        Barre(Context c, Seance s) {
            super(c);
            this.s = s;
            setLayoutParams(new LinearLayout.LayoutParams(-1, Math.round(17 * Dessin.u)));
        }

        @Override protected void onDraw(Canvas c) {
            Liste.barre(c, s, 34 * Dessin.u, 10 * Dessin.u, getWidth() - 68 * Dessin.u, 6 * Dessin.u);
        }
    }

    /** « Nager » reste toujours sous le pouce ; la liste s'efface derrière lui. */
    private static final class Bouton extends View {
        private static final float HAUT = 160;
        private final String nom;
        private final Runnable action;
        private final Paint ombre = new Paint();

        Bouton(Context c, String nom, Runnable action) {
            super(c);
            this.nom = nom;
            this.action = action;
            setContentDescription(nom);
            ombre.setShader(new LinearGradient(0, (HAUT - 26) * Dessin.u, 0, (HAUT + 2) * Dessin.u, 0, 0xFF000000, Shader.TileMode.CLAMP));
        }

        @Override protected void onDraw(Canvas c) {
            c.drawRect(0, (HAUT - 26) * Dessin.u, getWidth(), getHeight(), ombre);
            Dessin.bouton(c, nom, HAUT, 103, Dessin.EAU, Dessin.SUR_EAU, isPressed());
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN && e.getY() < (HAUT - 3) * Dessin.u) return false;
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) setPressed(true);
            if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) setPressed(false);
            if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                setPressed(false);
                if (e.getY() > (HAUT - 20) * Dessin.u) performClick();
            }
            invalidate();
            return true;
        }

        @Override public boolean performClick() {
            super.performClick();
            action.run();
            return true;
        }
    }
}
