package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** L'aperçu d'une séance : ce qu'on va nager, bloc par bloc, et « Nager ». Déjà commencée, elle se reprend ou se recommence. */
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

        EcranDefilant ecran = apercu(this, s, 74);
        if (reprise) {
            TextView titre = (TextView) ecran.page.getChildAt(0); // sur trois lignes, il pousserait « Recommencer » sous « Reprendre »
            titre.setMaxLines(2);
            titre.setEllipsize(TextUtils.TruncateAt.END);
            ecran.page.addView(recommencer(() -> partir(s, true)), 1);
        }
        FrameLayout tout = new FrameLayout(this);
        tout.addView(ecran);
        tout.addView(new Bouton(this, reprise ? "Reprendre" : "Nager", () -> partir(s, false)));
        setContentView(tout);
        ecran.requestFocus();
    }

    private void partir(Seance s, boolean debut) {
        startActivity(new Intent(this, Depart.class).putExtra("id", s.id).putExtra(Nage.DEBUT, debut));
    }

    /** Juste sous le titre : plus bas, l'ombre de « Reprendre » le couvrirait. */
    private View recommencer(Runnable action) {
        TextView v = texte(this, "Recommencer", 22, Dessin.CLAIR, false, 0, 0, Gravity.CENTER);
        v.setTypeface(Dessin.titre);
        StateListDrawable fond = new StateListDrawable();
        fond.addState(new int[] {android.R.attr.state_pressed}, pastille(Dessin.SURFACE));
        fond.addState(new int[0], pastille(Dessin.SURFACE_2));
        v.setBackground(fond);
        v.setPadding(0, 0, 0, 0);
        v.setOnClickListener(x -> action.run());
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(Math.round(136 * Dessin.u), Math.round(39 * Dessin.u));
        l.gravity = Gravity.CENTER_HORIZONTAL;
        l.topMargin = Math.round(8 * Dessin.u);
        l.bottomMargin = Math.round(4 * Dessin.u);
        v.setLayoutParams(l);
        return v;
    }

    private static GradientDrawable pastille(int couleur) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(couleur);
        g.setCornerRadius(20 * Dessin.u);
        return g;
    }

    /** Toute la séance, bloc par bloc. Le numéro du bloc est l'étiquette (tag) de son titre. */
    static EcranDefilant apercu(Context c, Seance s, float bas) {
        EcranDefilant ecran = new EcranDefilant(c, 32, bas);
        ecran.page.addView(texte(c, s.titre, 24, Dessin.CLAIR, true, 24, 0, Gravity.CENTER_HORIZONTAL));
        ecran.page.addView(texte(c, Dessin.nombre(s.m) + " m · " + s.duree, 14, Dessin.DOUX, false, 20, 5, Gravity.CENTER_HORIZONTAL));
        ecran.page.addView(new Barre(c, s));
        if (!s.materiel.isEmpty()) ecran.page.addView(texte(c, s.materiel, 13.5f, Dessin.BONNET, false, 26, 8, Gravity.CENTER_HORIZONTAL));
        for (int i = 0; i < s.blocs.length; i++) {
            Seance.Bloc b = s.blocs[i];
            String m = Dessin.nombre(b.m) + "\u202fm";
            SpannableString t = new SpannableString(b.titre + "  " + m);
            t.setSpan(new ForegroundColorSpan(Dessin.EAU), t.length() - m.length(), t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            TextView tete = texte(c, t, 22, Dessin.CLAIR, true, 20, 17, Gravity.START);
            tete.setTag(i);
            ecran.page.addView(tete);
            for (Seance.Ligne l : b.lignes) ecran.page.addView(texte(c, l.texte.replaceAll("(\\d) (s|m|min)\\b", "$1\u00a0$2"), 14, l.niveau > 0 ? Dessin.DOUX : 0xFFDCEBF2, false, 20 + 9 * l.niveau, 5, Gravity.START));
        }
        return ecran;
    }

    private static TextView texte(Context c, CharSequence t, float taille, int couleur, boolean titre, float bord, float haut, int cote) {
        TextView v = new TextView(c);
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
    static class Bouton extends View {
        static final float HAUT = 160;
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
            dessiner(c);
        }

        void dessiner(Canvas c) {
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
