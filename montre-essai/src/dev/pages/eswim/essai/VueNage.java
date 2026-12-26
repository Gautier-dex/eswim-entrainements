package dev.pages.eswim.essai;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.media.AudioAttributes;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.view.MotionEvent;
import android.view.View;
import java.text.DateFormat;
import java.util.Date;

/** La séance dans l'eau : nage, repos, fin, et le menu. Un seul geste : « Fait » (bouton de la montre ou bas de l'écran). */
final class VueNage extends View {
    private static final float RAYON = 93, HAUT_BOUTON = 163;
    private static final int ANNONCE = 1150;
    private static final AudioAttributes ALARME = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
    private static final String[] MENU = {"Reprendre", "Série suivante", "Revenir en arrière", "Arrêter"};

    final Seance s;
    final Parcours p;
    private final Runnable quitter;
    private final int[] metres, bouees;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Vibrator vibreur;
    private final boolean anime = ValueAnimator.areAnimatorsEnabled();
    private final Paint pinceau = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path eau = new Path();

    /** temps déjà nagé avant cette ouverture, et début de celle-ci (ms) */
    long dejaPasse;
    private final long ouverture = SystemClock.elapsedRealtime();
    private long duree;

    private boolean menu;
    private int appuye = -1; // sous le doigt : 0 le bouton du bas, 1 à 3 les choix du menu, -1 ailleurs, -2 le doigt a glissé
    private float doigtX, doigtY;
    private long change, annonce = Long.MIN_VALUE / 2, finRepos;
    private float positionDe;
    private int dernierTic;

    VueNage(Context c, Seance s, Parcours p, Runnable quitter) {
        super(c);
        this.s = s;
        this.p = p;
        this.quitter = quitter;
        vibreur = c.getSystemService(Vibrator.class);
        metres = new int[s.blocs.length];
        for (int i = 0; i < metres.length; i++) metres[i] = s.blocs[i].m;
        bouees = Dessin.bouees(metres, 60);
        change = SystemClock.elapsedRealtime() - 10_000;
        positionDe = p.position();
        dire();
    }

    long duree() {
        return dejaPasse + SystemClock.elapsedRealtime() - ouverture;
    }

    // ---------- Les gestes ----------

    /** Le bouton principal, celui de la montre ou celui de l'écran. */
    void appui() {
        if (menu) choisir(0);
        else if (SystemClock.elapsedRealtime() - change < 600) return; // un appui en double ne saute pas le repos
        else if (p.phase == Parcours.FIN) quitter.run();
        else if (p.phase == Parcours.REPOS) {
            vibrer(60);
            partir();
        } else {
            int etape = p.etape;
            changer(p::fait, etape);
            vibrer(p.phase == Parcours.FIN ? 700 : 90);
        }
    }

    void ouvrirMenu() {
        if (p.phase == Parcours.FIN) return;
        menu = !menu;
        vibrer(40);
        dire();
        invalidate();
    }

    private void choisir(int i) {
        if (i == 2 && !p.peutRevenir()) return;
        menu = false;
        vibrer(40);
        if (i == 1) changer(p::passer, p.etape);
        if (i == 2) changer(p::revenir, p.etape);
        if (i == 3) quitter.run();
        dire();
        invalidate();
    }

    private void changer(Runnable geste, int etape) {
        long t = SystemClock.elapsedRealtime();
        positionDe = position(t);
        geste.run();
        change = t;
        fil.removeCallbacksAndMessages(null);
        if (p.phase == Parcours.REPOS) {
            finRepos = t + p.dureeRepos * 1000L;
            dernierTic = 4;
            fil.post(tic);
        } else if (p.phase == Parcours.FIN) {
            duree = duree();
            if (p.nages == 0) quitter.run(); // tout passé sans nager : pas de quoi dire bravo
        }
        else if (p.etape != etape) annonce = t;
        dire();
        invalidate();
    }

    private void partir() {
        fil.removeCallbacksAndMessages(null);
        p.partir();
        change = SystemClock.elapsedRealtime();
        if (p.rep == 0) annonce = change;
        dire();
        invalidate();
    }

    /** Le repos avance même si l'écran ne se redessine pas : trois petits coups, puis un long au départ. */
    private final Runnable tic = new Runnable() {
        @Override public void run() {
            long reste = finRepos - SystemClock.elapsedRealtime();
            if (reste <= 0) {
                vibrer(450);
                partir();
                return;
            }
            int sec = (int) ((reste + 999) / 1000);
            if (sec <= 3 && sec < dernierTic) {
                dernierTic = sec;
                vibrer(45);
            }
            invalidate();
            fil.postDelayed(this, 100);
        }
    };

    /** Comme une alarme : elle passe même si les vibrations du toucher sont coupées sur la montre. */
    @SuppressWarnings("deprecation") // la forme récente n'existe pas sur une Watch 4 restée à sa première version
    private void vibrer(int ms) {
        vibreur.vibrate(VibrationEffect.createOneShot(ms, 255), ALARME);
    }

    private int cible(float x, float y) {
        if (menu) {
            int rang = (int) Math.floor((y / Dessin.u - 28) / 44);
            if (rang >= 0 && rang < 3) return 3 - rang;
        }
        return y > (HAUT_BOUTON - 4) * Dessin.u ? 0 : -1;
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                appuye = cible(e.getX(), e.getY());
                doigtX = e.getX();
                doigtY = e.getY();
                break;
            case MotionEvent.ACTION_MOVE:
                // une goutte ou une manche qui glisse n'est pas un appui
                if (Math.hypot(e.getX() - doigtX, e.getY() - doigtY) > 14 * Dessin.u) appuye = -2;
                break;
            case MotionEvent.ACTION_UP:
                int i = appuye;
                appuye = -1;
                boolean bref = e.getEventTime() - e.getDownTime() < 1500;
                if (i == 0) performClick();
                else if (i > 0) choisir(i);
                else if (i == -1 && bref) ouvrirMenu();
                break;
            case MotionEvent.ACTION_CANCEL:
                appuye = -1;
                break;
            default:
        }
        invalidate();
        return true;
    }

    @Override public boolean performClick() {
        super.performClick();
        appui();
        return true;
    }

    /** Pour TalkBack. */
    private void dire() {
        String t;
        if (menu) t = "Menu";
        else if (p.phase == Parcours.FIN) t = "Séance finie, " + p.nages + " mètres";
        else {
            Seance.Etape e = s.etapes[p.etape];
            t = (p.phase == Parcours.REPOS ? "Repos, puis " : "") + (e.fois > 1 ? (p.rep + 1) + " sur " + e.fois + ", " : "") + (e.m > 0 ? e.dist + " mètres " + nom(e) + ", " : "") + e.consigne;
        }
        setContentDescription(t);
    }

    // ---------- Les écrans ----------

    @Override protected void onDraw(Canvas c) {
        long t = SystemClock.elapsedRealtime();
        c.drawColor(Color.BLACK);
        if (menu) {
            dessinerMenu(c);
            return;
        }
        float entree = anime ? doux((t - change) / 260f) : 1;
        c.save();
        rond.rewind();
        rond.addCircle(108 * Dessin.u, 108 * Dessin.u, 95 * Dessin.u, Path.Direction.CW);
        c.clipPath(rond);
        if (p.phase == Parcours.REPOS) dessinerRepos(c, t);
        else if (p.phase == Parcours.FIN) dessinerFin(c, entree);
        else dessinerNage(c, t, entree);
        c.restore();
        Dessin.ligneDEau(c, metres, bouees, position(t));
        if (t - change < 700 || t - annonce < ANNONCE) postInvalidateOnAnimation();
        else if (p.phase == Parcours.REPOS) postInvalidateDelayed(33);
        else if (p.phase == Parcours.NAGE) postInvalidateDelayed(5000); // l'heure
    }

    private final Path rond = new Path();

    private float position(long t) {
        float f = anime ? doux((t - change) / 600f) : 1;
        return positionDe + (p.position() - positionDe) * f;
    }

    private static float doux(float x) {
        x = Math.max(0, Math.min(1, x));
        return 1 - (float) Math.pow(1 - x, 4);
    }

    private void dessinerNage(Canvas c, long t, float entree) {
        int couleur = Dessin.nage(s.etapes[p.etape].nage);
        c.save();
        c.translate(0, (1 - entree) * 14 * Dessin.u);
        contenuNage(c, false);
        c.restore();
        Dessin.bouton(c, p.derniere() ? "Terminer" : "Fait", HAUT_BOUTON, RAYON, Dessin.EAU, Dessin.SUR_EAU, appuye == 0);
        // une nouvelle série s'annonce en plein écran, dans la couleur de sa nage, puis laisse la place
        long a = t - annonce;
        if (a < ANNONCE) {
            float r = !anime ? 96 : 96 * (1 - doux((a - 750) / 400f));
            Path trou = new Path();
            trou.addCircle(108 * Dessin.u, 108 * Dessin.u, r * Dessin.u, Path.Direction.CW);
            c.save();
            c.clipPath(trou);
            c.drawColor(couleur);
            contenuNage(c, true);
            c.restore();
        }
    }

    /** Du haut vers le bas : répétition, distance, nage, consigne. La distance prend la place qui reste. */
    private void contenuNage(Canvas c, boolean annonce) {
        Seance.Etape e = s.etapes[p.etape];
        int couleur = annonce ? Dessin.SUR_EAU : Dessin.nage(e.nage), fort = annonce ? Dessin.SUR_EAU : Dessin.CLAIR, faible = annonce ? 0xE604263A : Dessin.DOUX;
        // en haut, le compteur de la série ; l'heure quand il n'y en a pas
        float haut = e.fois > 1 ? 27 : 40, bas = annonce ? 180 : 154;
        if (!annonce && e.fois == 1) Dessin.centre(c, DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()), 30, 13, 90, Dessin.texteFort, faible);
        boolean pile = e.titre.isEmpty() && e.parts.length > 0 && e.parts.length <= 3;
        CharSequence detail = pile ? "" : detail(e, annonce);
        if (detail.length() > 0 && (e.m == 0 || Dessin.bloc(detail, 13, 13, 146, 99, faible).getLineCount() > 2)) {
            contenuLong(c, e, detail, haut, bas, couleur, fort, faible);
            return;
        }
        if (detail.length() == 0 && !pile) detail = suite();
        StaticLayout sl = detail.length() == 0 ? null : Dessin.bloc(detail, 14, 11.5f, 146, 3, faible);
        float hRep = e.fois > 1 ? 19 + 10 : 0, hTitre = e.titre.isEmpty() ? 0 : 19 + 11, hPile = pile ? e.parts.length * 20.5f + 5 : 0, hDetail = sl == null ? 0 : sl.getHeight() / Dessin.u + 8;
        float grand = Math.max(30, Math.min(50, bas - haut - hRep - hTitre - hPile - hDetail));
        float y = haut + (bas - haut - hRep - grand - hTitre - hPile - hDetail) / 2;
        if (e.fois > 1) {
            y += 19;
            deuxEncres(c, String.valueOf(p.rep + 1), " / " + e.fois, y, 27, couleur, faible);
            y += 10;
        }
        y += grand;
        nombreEtUnite(c, e.dist, y, grand / 0.7f, fort, faible);
        if (!e.titre.isEmpty()) {
            y += 11 + 19;
            Dessin.centre(c, e.titre, y, 27, Dessin.corde(y, 90) - 6, Dessin.titre, couleur);
        }
        for (int i = 0; pile && i < e.parts.length; i++) {
            y += i == 0 ? 25 : 20.5f;
            Seance.Part q = e.parts[i];
            deuxEncres(c, q.dist + " ", q.titre, y, 21.5f, fort, annonce ? fort : Dessin.nage(q.nage.isEmpty() ? e.nage : q.nage));
        }
        if (sl != null) {
            c.save();
            c.translate(108 * Dessin.u - sl.getWidth() / 2f, (y + 8) * Dessin.u);
            sl.draw(c);
            c.restore();
        }
    }

    /** Une longue consigne : la distance et la nage sur une ligne, et toute la place pour la lire en entier. Sans mètres (à sec, sauts…), la consigne seule. */
    private void contenuLong(Canvas c, Seance.Etape e, CharSequence detail, float haut, float bas, int couleur, int fort, int faible) {
        float y = haut + 1;
        if (e.fois > 1) {
            y += 19;
            deuxEncres(c, String.valueOf(p.rep + 1), " / " + e.fois, y, 27, couleur, faible);
            y += 6;
        }
        if (e.m > 0) {
            y += 21;
            deuxEncres(c, e.dist + " m ", e.titre, y, 30, fort, couleur);
        }
        StaticLayout sl = null;
        float place = bas + 3 - y - 7;
        for (float taille = e.m > 0 ? 16 : 20; taille >= 10.5f; taille -= 0.5f) {
            sl = Dessin.bloc(detail, taille, taille, 156, 99, e.m > 0 ? faible : fort);
            if (sl.getHeight() <= place * Dessin.u) break;
        }
        c.save();
        c.translate(108 * Dessin.u - sl.getWidth() / 2f, (y + 7) * Dessin.u + (place * Dessin.u - sl.getHeight()) / 2);
        sl.draw(c);
        c.restore();
    }

    private static CharSequence detail(Seance.Etape e, boolean uni) {
        SpannableStringBuilder b = new SpannableStringBuilder(e.consigne);
        for (Seance.Part q : e.parts) {
            if (b.length() > 0) b.append(", ");
            int de = b.length();
            b.append(q.dist).append("\u00a0").append(q.titre.replace(' ', '\u00a0'));
            if (!uni && !q.nage.isEmpty()) b.setSpan(new ForegroundColorSpan(Dessin.nage(q.nage)), de, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        return b;
    }

    /** « puis 4 × 100 4 nages » : la série d'après. */
    private String suite() {
        if (p.etape + 1 >= s.etapes.length) return "dernière série";
        Seance.Etape e = s.etapes[p.etape + 1];
        String n = combien(e), t = "puis " + (n.isEmpty() ? "" : n + " ") + nom(e);
        // trop longue pour deux lignes, la série d'après se lira à son tour
        return Dessin.bloc(t, 14, 14, 146, 99, 0).getLineCount() <= 2 ? t : n.isEmpty() ? "puis une consigne à lire" : "puis " + n;
    }

    private static String combien(Seance.Etape e) {
        if (e.m == 0) return "";
        return e.fois > 1 ? e.fois + "\u00a0×\u00a0" + e.dist : e.dist + "\u00a0m";
    }

    private static String nom(Seance.Etape e) {
        if (!e.titre.isEmpty()) return e.titre;
        StringBuilder b = new StringBuilder();
        for (Seance.Part q : e.parts) b.append(b.length() > 0 ? ", " : "").append(q.titre);
        return b.length() > 0 ? b.toString() : e.consigne;
    }

    private void nombreEtUnite(Canvas c, String t, float y, float taille, int fort, int faible) {
        TextPaint a = Dessin.encre(Dessin.titreFort, taille, fort), b = Dessin.encre(Dessin.titre, taille * 0.42f, faible);
        float l = a.measureText(t), g = taille * 0.07f * Dessin.u, x = 108 * Dessin.u - (l + g + b.measureText("m")) / 2;
        c.drawText(t, x, y * Dessin.u, a);
        c.drawText("m", x + l + g, y * Dessin.u, b);
    }

    private static void deuxEncres(Canvas c, String a, String b, float y, float taille, int ca, int cb) {
        TextPaint pa = Dessin.encre(Dessin.titreFort, taille, ca), pb = Dessin.encre(Dessin.titre, taille, cb);
        float large = (Dessin.corde(y, 90) - 6) * Dessin.u, l = pa.measureText(a) + pb.measureText(b);
        if (l > large) {
            pa.setTextSize(taille * Dessin.u * large / l);
            pb.setTextSize(taille * Dessin.u * large / l);
        }
        float x = 108 * Dessin.u - (pa.measureText(a) + pb.measureText(b)) / 2;
        c.drawText(a, x, y * Dessin.u, pa);
        c.drawText(b, x + pa.measureText(a), y * Dessin.u, pb);
    }

    /** Le repos : le cadran est un bassin plein, qui se vide avec le chrono. */
    private void dessinerRepos(Canvas c, long t) {
        float reste = Math.max(0, Math.min(1, (finRepos - t) / (p.dureeRepos * 1000f)));
        c.drawColor(Dessin.NUIT);
        contenuRepos(c, t, Dessin.EAU, Dessin.CLAIR);
        surface(204 - 192 * reste, t);
        c.save();
        c.clipPath(eau);
        c.drawColor(Dessin.EAU);
        contenuRepos(c, t, Dessin.SUR_EAU, Dessin.SUR_EAU);
        c.restore();
        Dessin.bouton(c, "Partir", HAUT_BOUTON, RAYON, Dessin.CLAIR, Dessin.SUR_EAU, appuye == 0);
    }

    private void surface(float y, long t) {
        float phase = anime ? (t % 2400) / 2400f * 2 * (float) Math.PI : 0;
        eau.rewind();
        eau.moveTo(0, 216 * Dessin.u);
        for (int x = 0; x <= 216; x += 6) eau.lineTo(x * Dessin.u, (y + 2.4f * (float) Math.sin(x / 13f + phase)) * Dessin.u);
        eau.lineTo(216 * Dessin.u, 216 * Dessin.u);
        eau.close();
    }

    private void contenuRepos(Canvas c, long t, int encre, int fort) {
        int sec = (int) Math.max(0, (finRepos - t + 999) / 1000);
        Seance.Etape e = s.etapes[p.etape];
        Dessin.centre(c, "Repos", 40, 20, 100, Dessin.titre, encre);
        Dessin.centre(c, sec < 60 ? String.valueOf(sec) : sec / 60 + ":" + (sec % 60 < 10 ? "0" : "") + sec % 60, 111, 88, 160, Dessin.titreFort, fort);
        Dessin.centre(c, p.rep > 0 ? "puis " + (p.rep + 1) + " / " + e.fois : e.m == 0 ? "puis une consigne" : "puis " + combien(e), 135, 22, 150, Dessin.titreFort, fort);
        // une consigne entière ne tient pas là : son début suffit, elle se lira au départ
        if (e.m > 0) Dessin.centre(c, TextUtils.ellipsize(nom(e), Dessin.encre(Dessin.titre, 15, encre), 142 * Dessin.u, TextUtils.TruncateAt.END).toString(), 153, 18, 142, Dessin.titre, encre);
    }

    private void dessinerFin(Canvas c, float entree) {
        c.drawColor(Dessin.NUIT);
        surface(204 - 192 * entree, SystemClock.elapsedRealtime());
        c.save();
        c.clipPath(eau);
        c.drawColor(Dessin.EAU);
        c.restore();
        Dessin.centre(c, "Bravo !", 62, 36, 130, Dessin.titreFort, Dessin.SUR_EAU);
        nombreEtUnite(c, Dessin.nombre(p.nages), 118, 66, Dessin.SUR_EAU, Dessin.SUR_EAU);
        long min = Math.max(1, Math.round(duree / 60000f));
        Dessin.centre(c, "en " + (min < 60 ? min + " min" : min / 60 + " h " + (min % 60 < 10 ? "0" : "") + min % 60), 141, 24, 140, Dessin.titre, Dessin.SUR_EAU);
        Dessin.bouton(c, "Fermer", HAUT_BOUTON, RAYON, Dessin.CLAIR, Dessin.SUR_EAU, appuye == 0);
    }

    private void dessinerMenu(Canvas c) {
        // « Reprendre » est à la place de « Fait » : deux touches de trop ne font rien perdre
        Dessin.bouton(c, MENU[0], HAUT_BOUTON, 103, Dessin.EAU, Dessin.SUR_EAU, appuye == 0);
        for (int i = 1; i < 4; i++) {
            float y = 30 + 44 * (3 - i), large = Math.min(182, Math.min(Dessin.corde(y + 5, 104), Dessin.corde(y + 33, 104)));
            boolean mort = i == 2 && !p.peutRevenir();
            int fond = i == 3 ? 0xFF43202A : Dessin.SURFACE_2, encre = i == 3 ? 0xFFFFA3AA : mort ? 0xFF6F8D9C : Dessin.CLAIR;
            pinceau.setColor(appuye == i && !mort ? Dessin.melange(fond, Color.BLACK, 0.25f) : mort ? Dessin.SURFACE : fond);
            c.drawRoundRect((108 - large / 2) * Dessin.u, y * Dessin.u, (108 + large / 2) * Dessin.u, (y + 39) * Dessin.u, 19.5f * Dessin.u, 19.5f * Dessin.u, pinceau);
            Dessin.centre(c, MENU[i], y + 27, 22, large - 22, Dessin.titre, encre);
        }
    }

    @Override protected void onDetachedFromWindow() {
        fil.removeCallbacksAndMessages(null);
        super.onDetachedFromWindow();
    }
}
