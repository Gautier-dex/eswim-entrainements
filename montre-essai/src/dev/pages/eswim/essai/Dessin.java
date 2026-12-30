package dev.pages.eswim.essai;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;

/**
 * Le style du site, la nuit : ses couleurs, ses polices, et ce que les écrans partagent.
 * Toutes les mesures sont en « u » : le cadran fait 216 u de large, quelle que soit la montre.
 */
final class Dessin {
    static final int NUIT = 0xFF062236, SURFACE = 0xFF0F2A3E, SURFACE_2 = 0xFF17394F, CLAIR = 0xFFF2FBFE, DOUX = 0xFFA8C3CF,
        EAU = 0xFF7DDCEC, SUR_EAU = 0xFF04263A, BONNET = 0xFFFFD23F, ROUGE = 0xFFFF5A66;

    static Typeface titre, titreFort, texte, texteFort;
    private static Drawable requin;
    static float u;

    static void preparer(Context c) {
        u = c.getResources().getDisplayMetrics().widthPixels / 216f;
        if (titre != null) return;
        requin = c.getApplicationContext().getDrawable(dev.pages.eswim.essai.R.drawable.nageur);
        titre = Typeface.createFromAsset(c.getAssets(), "barlow-condensed-600.ttf");
        titreFort = Typeface.createFromAsset(c.getAssets(), "barlow-condensed-700.ttf");
        texte = new Typeface.Builder(c.getAssets(), "lexend.ttf").setFontVariationSettings("'wght' 400").build();
        texteFort = new Typeface.Builder(c.getAssets(), "lexend.ttf").setFontVariationSettings("'wght' 600").build();
    }

    /** Le requin du club, à la largeur voulue (en u), pour le poser dans un texte. */
    static Drawable requin(float large) {
        Drawable d = requin.getConstantState().newDrawable().mutate();
        d.setBounds(0, 0, Math.round(large * u), Math.round(large * u * 10 / 17));
        return d;
    }

    static int nage(String n) {
        switch (n) {
            case "crawl": return 0xFF6BA6FF;
            case "dos": return 0xFF2FD0C0;
            case "brasse": return 0xFFFFAE4A;
            case "pap": return 0xFFFF7DBB;
            case "4n": return 0xFFD6E8EF;
            default: return EAU;
        }
    }

    static String nombre(int n) {
        return n >= 1000 ? n / 1000 + "\u202f" + String.format(java.util.Locale.ROOT, "%03d", n % 1000) : String.valueOf(n);
    }

    static TextPaint encre(Typeface t, float taille, int couleur) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(t);
        p.setTextSize(taille * u);
        p.setColor(couleur);
        return p;
    }

    /** Largeur libre du cadran à la hauteur y (en u), à l'intérieur d'un cercle de rayon r. */
    static float corde(float y, float r) {
        float d = Math.abs(y - 108);
        return d >= r ? 0 : 2 * (float) Math.sqrt(r * r - d * d);
    }

    /** Une ligne au milieu du cadran, réduite s'il le faut pour tenir dans `large` u. */
    static void centre(Canvas c, String t, float y, float taille, float large, Typeface f, int couleur) {
        texte(c, t, 108, y, taille, large, f, couleur);
    }

    /** Pareil, centrée sur `x`. */
    static void texte(Canvas c, String t, float x, float y, float taille, float large, Typeface f, int couleur) {
        TextPaint p = encre(f, taille, couleur);
        float l = p.measureText(t) / u;
        if (l > large) p.setTextSize(taille * large / l * u);
        c.drawText(t, x * u - p.measureText(t) / 2, y * u, p);
    }

    /** Un nombre qui change sans arrêt : chaque chiffre garde la même place, pour ne pas trembler. */
    static void chiffres(Canvas c, String t, float x, float y, float taille, float large, int couleur) {
        TextPaint p = encre(titreFort, taille, couleur);
        String gabarit = t.replaceAll("\\d", "0");
        float l = p.measureText(gabarit) / u;
        if (l > large) p.setTextSize(taille * large / l * u);
        float gauche = x * u - p.measureText(gabarit) / 2;
        for (int i = 0; i < t.length(); i++) {
            float place = p.measureText(gabarit, i, i + 1);
            c.drawText(t, i, i + 1, gauche + (place - p.measureText(t, i, i + 1)) / 2, y * u, p);
            gauche += place;
        }
    }

    /** Un texte sur plusieurs lignes, centré : la plus grande taille, de `max` à `min`, qui tient en `lignes`. */
    static StaticLayout bloc(CharSequence t, float max, float min, float large, int lignes, int couleur) {
        StaticLayout s;
        float taille = max;
        while (true) {
            s = StaticLayout.Builder.obtain(t, 0, t.length(), encre(texte, taille, couleur), Math.round(large * u))
                .setAlignment(Layout.Alignment.ALIGN_CENTER).setIncludePad(false).setLineSpacing(0, 1.04f)
                .setBreakStrategy(max == min ? Layout.BREAK_STRATEGY_SIMPLE : Layout.BREAK_STRATEGY_BALANCED).setMaxLines(taille <= min ? lignes : 99).setEllipsize(TextUtils.TruncateAt.END).build();
            if (s.getLineCount() <= lignes || taille <= min) return s;
            taille -= 0.5f;
        }
    }

    // ---------- La ligne d'eau autour du cadran ----------

    /** Les bouées de chaque bloc : au moins deux, et la dernière est rouge, comme près du mur. */
    static int[] bouees(int[] metres, int n) {
        int total = 0, somme = 0, grand = 0;
        for (int m : metres) total += m;
        int[] res = new int[metres.length];
        for (int i = 0; i < res.length; i++) {
            res[i] = metres[i] == 0 ? 0 : Math.max(2, Math.round((float) n * metres[i] / total));
            somme += res[i];
            if (res[i] > res[grand]) grand = i;
        }
        res[grand] += n - somme;
        return res;
    }

    private static final RectF R = new RectF();
    private static final Paint P = new Paint(Paint.ANTI_ALIAS_FLAG);

    /** `position` en mètres : les bouées derrière le requin s'allument. */
    static void ligneDEau(Canvas c, int[] metres, int[] bouees, float position) {
        int n = 0, total = 0;
        for (int b : bouees) n += b;
        for (int m : metres) total += m;
        P.setStyle(Paint.Style.STROKE);
        P.setStrokeWidth(15 * u);
        P.setColor(Color.BLACK);
        c.drawCircle(108 * u, 108 * u, 101.5f * u, P);
        P.setStyle(Paint.Style.FILL);
        float pas = 360f / n, larg = (float) (2 * Math.PI * 101.5 / n) * 0.78f, avant = 0;
        int k = 0;
        for (int b = 0; b < bouees.length; b++) {
            for (int j = 0; j < bouees[b]; j++, k++) {
                float debut = avant + (float) metres[b] * j / bouees[b], fin = avant + (float) metres[b] * (j + 1) / bouees[b];
                float plein = Math.max(0, Math.min(1, (position - debut) / (fin - debut)));
                boolean mur = j == bouees[b] - 1;
                int eteinte = mur ? 0xFF5C2A33 : 0xFF1C4058, allumee = mur ? ROUGE : k % 2 == 0 ? EAU : CLAIR;
                P.setColor(melange(eteinte, allumee, plein));
                c.save();
                c.rotate(pas * (k + 0.5f), 108 * u, 108 * u);
                R.set((108 - larg / 2) * u, 3.2f * u, (108 + larg / 2) * u, 9.8f * u);
                c.drawRoundRect(R, 2.6f * u, 2.6f * u, P);
                c.restore();
            }
            avant += metres[b];
        }
        if (position < total) {
            float a = 360 * angle(metres, bouees, position) / n;
            c.save();
            c.rotate(a, 108 * u, 108 * u);
            c.translate(108 * u, 8.6f * u);
            if (a > 90 && a < 270) c.scale(1, -1); // en bas du cadran, il ne nage pas sur le dos
            requin.setBounds(Math.round(-17 * u), Math.round(-10 * u), Math.round(17 * u), Math.round(10 * u));
            requin.draw(c);
            c.restore();
        }
    }

    /** La place du nageur, en bouées. */
    private static float angle(int[] metres, int[] bouees, float position) {
        float avant = 0, k = 0;
        for (int b = 0; b < metres.length; b++) {
            if (position < avant + metres[b]) return k + bouees[b] * (position - avant) / metres[b];
            avant += metres[b];
            k += bouees[b];
        }
        return k;
    }

    static int melange(int a, int b, float t) {
        return Color.argb(Math.round(Color.alpha(a) + (Color.alpha(b) - Color.alpha(a)) * t), Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t),
            Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t), Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }

    // ---------- Le bouton qui épouse le bas du cadran ----------

    /** Haut plat à coins ronds, bas concentrique au cadran : du haut `y` (en u) au cercle de rayon `r`. */
    static Path boutonBas(float y, float r) {
        Path rond = new Path(), haut = new Path();
        rond.addCircle(108 * u, 108 * u, r * u, Path.Direction.CW);
        float l = corde(y + 9, r) / 2;
        haut.addRoundRect((108 - l) * u, y * u, (108 + l) * u, 260 * u, 17 * u, 17 * u, Path.Direction.CW);
        Path res = new Path();
        res.op(rond, haut, Path.Op.INTERSECT);
        return res;
    }

    static void bouton(Canvas c, String t, float y, float r, int fond, int encre, boolean appuye) {
        P.setStyle(Paint.Style.FILL);
        P.setColor(appuye ? melange(fond, 0xFF000000, 0.18f) : fond);
        c.drawPath(boutonBas(y, r), P);
        centre(c, t, y + (108 + r - y) * 0.42f + 8.5f, 25, corde(y + 20, r) - 30, titreFort, encre);
    }

    private Dessin() {}
}
