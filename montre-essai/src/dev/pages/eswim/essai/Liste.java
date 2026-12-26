package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Bundle;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.widget.LinearLayout;
import java.util.List;

/** Mes séances : une carte par favori du téléphone. Une séance commencée se reprend où elle en était. */
public class Liste extends Activity {
    private boolean visible;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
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
        ecran.page.addView(new Tete(this), new LinearLayout.LayoutParams(-1, -2));
        boolean reliee = Liaison.reliee(this);
        Carte lien = reliee ? new Carte(this, "Téléphone relié", "tes favoris arrivent seuls", null, null) : new Carte(this, "Relier au téléphone", "pour avoir tes favoris", null, null);
        lien.vive = !reliee;
        lien.setOnClickListener(v -> startActivity(new Intent(this, Relier.class)));
        if (!reliee) poser(ecran, lien);
        List<Seance> toutes = Seance.toutes(this);
        for (Seance s : toutes) {
            String g = s.avance(this);
            Carte c = new Carte(this, s.titre, Dessin.nombre(s.m) + " m · " + s.duree, g == null ? null : "Reprendre à " + Dessin.nombre(Integer.parseInt(g.split(",")[2])) + " m", s);
            c.setOnClickListener(v -> startActivity(new Intent(this, Fiche.class).putExtra("id", s.id)));
            poser(ecran, c);
        }
        if (toutes.isEmpty()) poser(ecran, new Carte(this, "Aucun favori", "ajoutes-en sur le site", null, null));
        if (reliee) poser(ecran, lien);
        Carte essai = new Carte(this, "Essai dans l'eau", "avec la vraie montre", null, null);
        essai.setOnClickListener(v -> startActivity(new Intent(this, Eau.class)));
        poser(ecran, essai);
        setContentView(ecran);
        ecran.requestFocus();
    }

    private static void poser(EcranDefilant e, View v) {
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2);
        l.setMargins(Math.round(8 * Dessin.u), 0, Math.round(8 * Dessin.u), Math.round(5 * Dessin.u));
        e.page.addView(v, l);
    }

    /** Le requin du club, et le titre. */
    private static final class Tete extends View {
        private final Bitmap requin;

        Tete(Context c) {
            super(c);
            requin = BitmapFactory.decodeResource(getResources(), R.drawable.requin);
            setContentDescription("Mes séances");
        }

        @Override protected void onMeasure(int l, int h) {
            setMeasuredDimension(MeasureSpec.getSize(l), Math.round(76 * Dessin.u));
        }

        @Override protected void onDraw(Canvas c) {
            float larg = 40 * Dessin.u, haut = larg * requin.getHeight() / requin.getWidth(), x = getWidth() / 2f;
            c.drawBitmap(requin, null, new RectF(x - larg / 2, 0, x + larg / 2, haut), new Paint(Paint.FILTER_BITMAP_FLAG));
            Dessin.centre(c, "Mes séances", 63, 28, 170, Dessin.titreFort, Dessin.CLAIR);
        }
    }

    private static final class Carte extends View {
        private static final int BORD = 22;
        private final Seance s;
        private final String meta, reprise, nom;
        private StaticLayout titre;
        /** la carte à toucher en premier */
        boolean vive;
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
            fond.setColor(vive ? isPressed() ? Dessin.melange(Dessin.EAU, 0xFF000000, 0.18f) : Dessin.EAU : isPressed() ? Dessin.SURFACE_2 : Dessin.SURFACE);
            c.drawRoundRect(0, 0, getWidth(), getHeight(), 24 * u, 24 * u, fond);
            c.save();
            c.translate(BORD * u, 12 * u);
            titre.draw(c);
            c.restore();
            c.drawText(reprise != null ? reprise : meta, BORD * u, y + 15 * u, Dessin.encre(reprise != null ? Dessin.texteFort : Dessin.texte, 13.5f, vive ? Dessin.SUR_EAU : reprise != null ? Dessin.EAU : Dessin.DOUX));
            if (s != null) barre(c, s, BORD * u, y + 25 * u, getWidth() - 2 * BORD * u, 5 * u);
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
