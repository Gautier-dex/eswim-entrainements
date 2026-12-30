package dev.pages.eswim.essai;

import android.app.Activity;
import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.Bundle;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.widget.LinearLayout;
import java.util.List;

/** Mes séances : une carte par favori du téléphone. Une séance commencée se reprend où elle en était. Un appui long permet d'en enlever. */
public class Liste extends Activity {
    private boolean visible;
    private EcranDefilant avant;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        if (!isTaskRoot()) finish(); // rouvrir ESWIM ramène à la séance en cours, pas à une deuxième liste
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        SamsungHealth.rendreVerrou(this); // si l'appli s'était arrêtée net pendant un départ
        poserTout();
        Liaison.rafraichir(this, () -> {
            if (visible) poserTout();
        });
    }

    @Override protected void onPause() {
        super.onPause();
        visible = false;
    }

    private void poserTout() {
        EcranDefilant ecran = new EcranDefilant(this, 14, 62);
        ecran.aimant = true;
        if (avant != null) { // la liste reste où elle était
            int y = avant.getScrollY();
            ecran.depart = () -> y;
        }
        avant = ecran;
        ecran.page.addView(new Tete(this, "Mes séances"));
        boolean reliee = Liaison.reliee(this);
        Carte lien = reliee ? new Carte(this, "Téléphone relié", "tes favoris arrivent seuls", null, null) : new Carte(this, "Relier au téléphone", "pour avoir tes favoris", null, null);
        lien.vive = !reliee;
        lien.setOnClickListener(v -> startActivity(new Intent(this, Relier.class)));
        if (!reliee) poser(ecran, lien);
        List<Seance> toutes = Seance.toutes(this);
        for (Seance s : toutes) {
            Carte c = carte(this, s);
            c.setOnClickListener(v -> startActivity(new Intent(this, Fiche.class).putExtra("id", s.id)));
            c.setOnLongClickListener(v -> {
                Intent i = new Intent(this, Choisir.class).putExtra(Choisir.ID, s.id).putExtra(Choisir.HAUT, c.getTop() - ecran.getScrollY());
                startActivity(i, ActivityOptions.makeCustomAnimation(this, 0, 0).toBundle());
                return true;
            });
            poser(ecran, c);
        }
        if (toutes.isEmpty()) poser(ecran, new Carte(this, "Aucun favori", "ajoutes-en sur le site", null, null));
        int enlevees = Seance.enlevees(this);
        if (enlevees > 0) {
            Carte c = new Carte(this, "Remettre les supprimées", enlevees > 1 ? enlevees + " séances enlevées d'ici" : "1 séance enlevée d'ici", null, null);
            c.setOnClickListener(v -> {
                Seance.remettre(this);
                poserTout();
            });
            poser(ecran, c);
        }
        if (reliee) poser(ecran, lien);
        setContentView(ecran);
        ecran.requestFocus();
    }

    static Carte carte(Context c, Seance s) {
        String g = s.avance(c);
        return new Carte(c, s.titre, Dessin.nombre(s.m) + " m · " + s.duree, g == null ? null : "Reprendre à " + Dessin.nombre(Integer.parseInt(g.split(",")[2])) + " m", s);
    }

    static void poser(EcranDefilant e, View v) {
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2);
        l.setMargins(Math.round(8 * Dessin.u), 0, Math.round(8 * Dessin.u), Math.round(5 * Dessin.u));
        e.page.addView(v, l);
    }

    /** Le requin du club, et le titre. */
    static final class Tete extends View {
        private final Bitmap requin;
        private final String titre;

        Tete(Context c, String titre) {
            super(c);
            this.titre = titre;
            requin = BitmapFactory.decodeResource(getResources(), R.drawable.requin);
            setContentDescription(titre);
        }

        @Override protected void onMeasure(int l, int h) {
            setMeasuredDimension(MeasureSpec.getSize(l), Math.round(76 * Dessin.u));
        }

        @Override protected void onDraw(Canvas c) {
            float larg = 40 * Dessin.u, haut = larg * requin.getHeight() / requin.getWidth(), x = getWidth() / 2f;
            c.drawBitmap(requin, null, new RectF(x - larg / 2, 0, x + larg / 2, haut), new Paint(Paint.FILTER_BITMAP_FLAG));
            Dessin.centre(c, titre, 63, 28, 170, Dessin.titreFort, Dessin.CLAIR);
        }
    }

    static final class Carte extends View {
        private static final int BORD = 22, CASE = 11;
        private final Seance s;
        private final String meta, reprise, nom;
        private StaticLayout titre;
        /** la carte à toucher en premier */
        boolean vive;
        /** une case à cocher à droite, quand on choisit des séances */
        private boolean aCocher, cochee;
        private final Paint fond = new Paint(Paint.ANTI_ALIAS_FLAG);

        Carte(Context c, String nom, String meta, String reprise, Seance s) {
            super(c);
            this.s = s;
            this.nom = nom;
            this.meta = meta;
            this.reprise = reprise;
            setClickable(true);
            setFocusable(false);
            setContentDescription(nom + ", " + (reprise != null ? reprise : meta));
        }

        void cocher(boolean oui) {
            aCocher = true;
            cochee = oui;
            setContentDescription(nom + (oui ? ", choisie" : ", pas choisie"));
            invalidate();
        }

        @Override protected void onMeasure(int l, int h) {
            int large = MeasureSpec.getSize(l);
            TextPaint p = Dessin.encre(vive ? Dessin.titreFort : Dessin.titre, 23, vive ? Dessin.SUR_EAU : Dessin.CLAIR);
            titre = StaticLayout.Builder.obtain(nom, 0, nom.length(), p, large - Math.round(2 * BORD * Dessin.u)).setIncludePad(false).setLineSpacing(0, 0.94f)
                .setBreakStrategy(Layout.BREAK_STRATEGY_BALANCED).setMaxLines(2).setEllipsize(TextUtils.TruncateAt.END).build();
            setMeasuredDimension(large, titre.getHeight() + Math.round((s == null ? 45 : 57) * Dessin.u));
        }

        @Override protected void drawableStateChanged() {
            super.drawableStateChanged();
            invalidate();
        }

        @Override protected void onDraw(Canvas c) {
            float u = Dessin.u, y = titre.getHeight() + 13 * u;
            fond.setColor(vive ? isPressed() ? Dessin.melange(Dessin.EAU, 0xFF000000, 0.18f) : Dessin.EAU : cochee ? 0xFF2A5A6E : isPressed() ? Dessin.SURFACE_2 : Dessin.SURFACE);
            c.drawRoundRect(0, 0, getWidth(), getHeight(), 24 * u, 24 * u, fond);
            c.save();
            c.translate(BORD * u, 12 * u);
            titre.draw(c);
            c.restore();
            c.drawText(reprise != null ? reprise : meta, BORD * u, y + 15 * u, Dessin.encre(reprise != null ? Dessin.texteFort : Dessin.texte, 13.5f, vive ? Dessin.SUR_EAU : reprise != null ? Dessin.EAU : Dessin.DOUX));
            if (s != null) barre(c, s, BORD * u, y + 25 * u, getWidth() - 2 * BORD * u, 5 * u);
            if (aCocher) caseACocher(c, getWidth() - (BORD - 4 + CASE) * u, y + 9.5f * u, u);
        }

        private void caseACocher(Canvas c, float x, float y, float u) {
            fond.setColor(cochee ? Dessin.EAU : 0xFF6F8D9C);
            fond.setStyle(cochee ? Paint.Style.FILL : Paint.Style.STROKE);
            fond.setStrokeWidth(2 * u);
            c.drawCircle(x, y, (cochee ? CASE : CASE - 1) * u, fond);
            if (cochee) {
                Path p = new Path();
                p.moveTo(x - 5 * u, y + 0.5f * u);
                p.lineTo(x - 1.5f * u, y + 4 * u);
                p.lineTo(x + 5 * u, y - 3.5f * u);
                fond.setColor(Dessin.SUR_EAU);
                fond.setStyle(Paint.Style.STROKE);
                fond.setStrokeWidth(2.6f * u);
                fond.setStrokeCap(Paint.Cap.ROUND);
                fond.setStrokeJoin(Paint.Join.ROUND);
                c.drawPath(p, fond);
            }
            fond.setStyle(Paint.Style.FILL);
        }
    }

    /** La barre des nages du site : une couleur par nage, à sa part de mètres. */
    static void barre(Canvas c, Seance s, float x, float y, float large, float haut) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float total = 0, trou = 2.5f * Dessin.u;
        for (int n : s.parts) total += n;
        float place = large - trou * (s.parts.length - 1);
        for (int i = 0; i < s.parts.length; i++) {
            float l = place * s.parts[i] / total;
            p.setColor(Dessin.nage(s.nages[i]));
            c.drawRoundRect(x, y, x + l, y + haut, Math.min(haut, l) / 2, Math.min(haut, l) / 2, p);
            x += l + trou;
        }
    }
}
