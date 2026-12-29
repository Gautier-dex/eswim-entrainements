package dev.pages.eswim.essai;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.text.TextUtils;

/** Les pages sous la séance (le temps, les longueurs, le cœur) et celle de gauche (les commandes). */
final class Pages {
    private static final int TRAIT = 0xFF24485E;
    /** le cœur, de 90 à 190 battements par minute : une couleur tous les 20 */
    private static final int[] ALLURES = {0xFF6BA6FF, 0xFF2FD0C0, Dessin.BONNET, 0xFFFFAE4A, Dessin.ROUGE};
    private static final Paint P = new Paint(Paint.ANTI_ALIAS_FLAG);
    private static final RectF R = new RectF();

    // ---------- Le temps ----------

    static void temps(Canvas c, VueNage v, long t) {
        Dessin.centre(c, VueNage.heure(System.currentTimeMillis()), 28, 13, 90, Dessin.texteFort, Dessin.DOUX);
        Dessin.centre(c, "Durée", 44, 13, 100, Dessin.texte, Dessin.EAU);
        Dessin.chiffres(c, duree(v.m.temps(t)), 108, 94, 57, 164, Dessin.EAU);
        deuxCases(c, 102, "Distance", Dessin.nombre(v.p.nages) + " m", "Aux 100 m", v.m.allure == 0 ? "–" : allure(v.m.allure));
        boolean frais = v.m.coeurFrais(t);
        coeurDessine(c, 90, 152, 8, frais ? Dessin.ROUGE : TRAIT);
        Dessin.texte(c, frais ? String.valueOf(v.m.coeur) : "–", 118, 160.5f, 25, 50, Dessin.titreFort, frais ? Dessin.CLAIR : Dessin.DOUX);
        enCours(c, v, t);
    }

    // ---------- Les longueurs ----------

    static void longueurs(Canvas c, VueNage v, long t) {
        int position = v.p.position(), reste = v.total - position;
        Dessin.centre(c, VueNage.heure(System.currentTimeMillis()), 28, 13, 90, Dessin.texteFort, Dessin.DOUX);
        Dessin.centre(c, "Longueurs", 44, 13, 100, Dessin.texte, Dessin.EAU);
        VueNage.nombreEtUnite(c, String.valueOf(v.p.nages / v.bassin), "sur " + v.total / v.bassin, 94, 57, Dessin.EAU, Dessin.DOUX);
        // l'heure de fin se devine à l'allure tenue jusqu'ici, repos compris
        String fin = v.p.nages < 100 || reste <= 0 ? "–" : VueNage.heure(System.currentTimeMillis() + v.m.temps(t) * reste / v.p.nages);
        deuxCases(c, 102, "Reste", Dessin.nombre(reste) + " m", "Fin vers", fin);
        P.setStyle(Paint.Style.FILL);
        P.setColor(v.appuye == 1 ? TRAIT : Dessin.SURFACE_2);
        c.drawRoundRect(62 * Dessin.u, 143 * Dessin.u, 154 * Dessin.u, 163 * Dessin.u, 10 * Dessin.u, 10 * Dessin.u, P);
        Dessin.centre(c, "Bassin " + v.bassin + " m", 158.5f, 16.5f, 80, Dessin.titre, Dessin.CLAIR);
        enCours(c, v, t);
    }

    // ---------- Le cœur ----------

    static void coeur(Canvas c, VueNage v, long t) {
        boolean frais = v.m.coeurFrais(t);
        float place = Math.max(0, Math.min(4.999f, (v.m.coeur - 90) / 20f));
        P.setStyle(Paint.Style.STROKE);
        P.setStrokeCap(Paint.Cap.ROUND);
        P.setStrokeWidth(6 * Dessin.u);
        R.set(25 * Dessin.u, 25 * Dessin.u, 191 * Dessin.u, 191 * Dessin.u);
        for (int i = 0; i < 5; i++) {
            P.setColor(Dessin.melange(0xFF000000, ALLURES[i], frais && i == (int) place ? 1 : 0.42f));
            c.drawArc(R, 199 + 29 * i, 26, false, P);
        }
        P.setStyle(Paint.Style.FILL);
        if (frais) {
            double a = Math.toRadians(199 + 29 * (int) place + 26 * (place - (int) place));
            float x = (float) (108 + 83 * Math.cos(a)) * Dessin.u, y = (float) (108 + 83 * Math.sin(a)) * Dessin.u;
            P.setColor(0xFF000000);
            c.drawCircle(x, y, 7.4f * Dessin.u, P);
            P.setColor(Dessin.CLAIR);
            c.drawCircle(x, y, 5 * Dessin.u, P);
        }
        coeurDessine(c, 108, 49, 8.5f, frais ? ALLURES[(int) place] : TRAIT);
        Dessin.chiffres(c, frais ? String.valueOf(v.m.coeur) : "–", 108, 115, 72, 130, frais ? Dessin.CLAIR : Dessin.DOUX);
        if (Coeur.permis(v.getContext())) {
            int moyen = v.m.coeurMoyen();
            deuxCases(c, 125, "Moyenne", moyen == 0 ? "–" : String.valueOf(moyen), "Maximum", moyen == 0 ? "–" : String.valueOf(v.m.coeurMax));
        } else {
            Dessin.centre(c, Coeur.existe(v.getContext()) ? "Touche pour voir ton cœur" : "Pas de capteur de cœur", 143, 18, 158, Dessin.titre, Dessin.EAU);
        }
        enCours(c, v, t);
    }

    // ---------- Ce que ces pages partagent ----------

    /** Tout en bas, où l'on en est dans la séance : elle ne quitte jamais l'écran. */
    private static void enCours(Canvas c, VueNage v, long t) {
        float y = 181, large = 110;
        if (v.p.phase == Parcours.FIN) Dessin.centre(c, "Séance finie", y, 18, large, Dessin.titreFort, Dessin.EAU);
        else if (v.m.enPause()) Dessin.centre(c, "En pause", y, 18, large, Dessin.titreFort, Dessin.BONNET);
        else if (v.p.phase == Parcours.REPOS) Dessin.centre(c, "Repos " + duree(v.resteRepos(t) + 999), y, 19, large, Dessin.titreFort, Dessin.EAU);
        else {
            Seance.Etape e = v.s.etapes[v.p.etape];
            String rep = e.fois > 1 ? v.p.rep + 1 + "/" + e.fois + "  " : "", quoi = (e.m > 0 ? e.dist + " m " : "") + VueNage.nom(e);
            float taille = 17.5f, place;
            do {
                taille -= 0.5f;
                place = large * Dessin.u - Dessin.encre(Dessin.titreFort, taille, 0).measureText(rep);
            } while (taille > 14.5f && Dessin.encre(Dessin.titre, taille, 0).measureText(quoi) > place);
            quoi = TextUtils.ellipsize(quoi, Dessin.encre(Dessin.titre, taille, 0), place, TextUtils.TruncateAt.END).toString();
            VueNage.deuxEncres(c, rep, quoi, y, taille, large + 2, Dessin.CLAIR, Dessin.nage(e.nage));
        }
    }

    private static void deuxCases(Canvas c, float y, String nomA, String a, String nomB, String b) {
        P.setStyle(Paint.Style.FILL);
        P.setColor(TRAIT);
        float bord = Dessin.corde(y, 78) / 2;
        c.drawRect((108 - bord) * Dessin.u, (y - 0.5f) * Dessin.u, (108 + bord) * Dessin.u, (y + 0.5f) * Dessin.u, P);
        c.drawRect(107.5f * Dessin.u, y * Dessin.u, 108.5f * Dessin.u, (y + 39) * Dessin.u, P);
        Dessin.texte(c, nomA, 66, y + 14, 11.5f, 72, Dessin.texte, Dessin.DOUX);
        Dessin.texte(c, a, 66, y + 36, 26, 72, Dessin.titreFort, Dessin.CLAIR);
        Dessin.texte(c, nomB, 150, y + 14, 11.5f, 72, Dessin.texte, Dessin.DOUX);
        Dessin.texte(c, b, 150, y + 36, 26, 72, Dessin.titreFort, Dessin.CLAIR);
    }

    static void reperes(Canvas c, float hauteur, boolean poignees, int eteint, int allume) {
        P.setStyle(Paint.Style.FILL);
        for (int i = 0; i < VueNage.PAGES; i++) {
            double a = Math.toRadians((i - (VueNage.PAGES - 1) / 2f) * 5.6f);
            float pres = Math.max(0, 1 - Math.abs(hauteur - i));
            P.setColor(Dessin.melange(eteint, allume, pres));
            c.drawCircle((float) (108 + 90 * Math.cos(a)) * Dessin.u, (float) (108 + 90 * Math.sin(a)) * Dessin.u, (1.8f + 1.2f * pres) * Dessin.u, P);
        }
        if (!poignees) return;
        P.setColor(eteint);
        c.drawRoundRect(16.5f * Dessin.u, 98 * Dessin.u, 19.5f * Dessin.u, 118 * Dessin.u, 1.5f * Dessin.u, 1.5f * Dessin.u, P);
        c.drawRoundRect(189 * Dessin.u, 98 * Dessin.u, 192 * Dessin.u, 118 * Dessin.u, 1.5f * Dessin.u, 1.5f * Dessin.u, P);
    }

    static String duree(long ms) {
        long s = ms / 1000, h = s / 3600;
        return (h > 0 ? h + ":" : "") + deux(s / 60 % 60) + ":" + deux(s % 60);
    }

    private static String allure(int s) {
        return s / 60 + "'" + deux(s % 60) + "\"";
    }

    private static String deux(long n) {
        return n < 10 ? "0" + n : String.valueOf(n);
    }

    // ---------- Les commandes ----------

    static float commandeX(int i) {
        return i % 2 == 0 ? 68 : 148;
    }

    static float commandeY(int i) {
        return i < 2 ? 63 : 141;
    }

    static String nomCommande(VueNage v, int i) {
        switch (i) {
            case VueNage.REVENIR: return "En arrière";
            case VueNage.SUIVANTE: return "Série suivante";
            case VueNage.PAUSE: return v.m.enPause() ? "Reprendre" : "Pause";
            default: return "Arrêter";
        }
    }

    static void commandes(Canvas c, VueNage v, long t) {
        Dessin.chiffres(c, duree(v.m.temps(t)), 108, 28, 20, 90, v.m.enPause() ? Dessin.BONNET : Dessin.DOUX);
        for (int i = 0; i < 4; i++) {
            float x = commandeX(i), y = commandeY(i);
            boolean mort = i == VueNage.REVENIR && !v.p.peutRevenir();
            int fond = i == VueNage.ARRETER ? Dessin.ROUGE : mort ? Dessin.SURFACE : Dessin.SURFACE_2;
            int encre = i == VueNage.ARRETER ? 0xFF2B060A : mort ? 0xFF55707F : Dessin.CLAIR;
            P.setStyle(Paint.Style.FILL);
            P.setColor(v.appuye == 10 + i && !mort ? Dessin.melange(fond, 0xFF000000, 0.25f) : fond);
            c.drawCircle(x * Dessin.u, y * Dessin.u, 26 * Dessin.u, P);
            if (v.choix == i) {
                P.setStyle(Paint.Style.STROKE);
                P.setStrokeWidth(3 * Dessin.u);
                P.setColor(Dessin.CLAIR);
                c.drawCircle(x * Dessin.u, y * Dessin.u, 30 * Dessin.u, P);
            }
            c.save();
            c.translate(x * Dessin.u, y * Dessin.u);
            icone(c, i == VueNage.PAUSE && v.m.enPause() ? 4 : i, encre);
            c.restore();
            Dessin.texte(c, nomCommande(v, i), x, y + 41, 16, 80, Dessin.titre, mort ? 0xFF6F8D9C : Dessin.CLAIR);
        }
    }

    /** Dessinées dans un carré de 20 u autour de (0, 0) ; 4 : la lecture, quand la séance est en pause. */
    private static void icone(Canvas c, int i, int encre) {
        float u = Dessin.u;
        Path f = new Path();
        P.setColor(encre);
        P.setStyle(Paint.Style.FILL);
        P.setStrokeJoin(Paint.Join.ROUND);
        P.setStrokeCap(Paint.Cap.ROUND);
        switch (i) {
            case VueNage.REVENIR:
                P.setStyle(Paint.Style.STROKE);
                P.setStrokeWidth(3.4f * u);
                f.moveTo(-3.5f * u, -9 * u);
                f.lineTo(-9 * u, -3.5f * u);
                f.lineTo(-3.5f * u, 2 * u);
                f.moveTo(-9 * u, -3.5f * u);
                f.lineTo(3 * u, -3.5f * u);
                f.arcTo(-3 * u, -3.5f * u, 9 * u, 8.5f * u, -90, 180, false);
                f.lineTo(-4 * u, 8.5f * u);
                break;
            case VueNage.SUIVANTE:
                P.setStyle(Paint.Style.FILL_AND_STROKE);
                P.setStrokeWidth(2.4f * u);
                f.moveTo(-7 * u, -7.5f * u);
                f.lineTo(3.5f * u, 0);
                f.lineTo(-7 * u, 7.5f * u);
                f.close();
                f.addRect(7.2f * u, -7.5f * u, 8.4f * u, 7.5f * u, Path.Direction.CW);
                break;
            case VueNage.PAUSE:
                f.addRoundRect(-7.5f * u, -9 * u, -2 * u, 9 * u, 1.6f * u, 1.6f * u, Path.Direction.CW);
                f.addRoundRect(2 * u, -9 * u, 7.5f * u, 9 * u, 1.6f * u, 1.6f * u, Path.Direction.CW);
                break;
            case VueNage.ARRETER:
                f.addRoundRect(-8 * u, -8 * u, 8 * u, 8 * u, 2.4f * u, 2.4f * u, Path.Direction.CW);
                break;
            default:
                P.setStyle(Paint.Style.FILL_AND_STROKE);
                P.setStrokeWidth(2.4f * u);
                f.moveTo(-5 * u, -8 * u);
                f.lineTo(7.5f * u, 0);
                f.lineTo(-5 * u, 8 * u);
                f.close();
        }
        c.drawPath(f, P);
    }

    /** Un cœur centré en (x, y), de demi-largeur r. */
    private static void coeurDessine(Canvas c, float x, float y, float r, int couleur) {
        float u = Dessin.u;
        Path f = new Path();
        f.moveTo(x * u, (y + r * 0.95f) * u);
        f.cubicTo((x - r * 1.5f) * u, (y - r * 0.1f) * u, (x - r * 0.75f) * u, (y - r * 1.35f) * u, x * u, (y - r * 0.4f) * u);
        f.cubicTo((x + r * 0.75f) * u, (y - r * 1.35f) * u, (x + r * 1.5f) * u, (y - r * 0.1f) * u, x * u, (y + r * 0.95f) * u);
        P.setStyle(Paint.Style.FILL);
        P.setColor(couleur);
        c.drawPath(f, P);
    }

    private Pages() {}
}
