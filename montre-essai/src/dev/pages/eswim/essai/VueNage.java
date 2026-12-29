package dev.pages.eswim.essai;

import android.animation.ValueAnimator;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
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
import android.text.style.ImageSpan;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.widget.TextView;
import java.text.DateFormat;
import java.util.Date;

/**
 * La séance dans l'eau. Une colonne de pages : la séance (nage, repos, fin), puis le temps, les longueurs, le cœur (Pages).
 * À gauche de toutes, les commandes ; à droite, la séance entière. Le doigt ou le cadran font passer d'une page à l'autre ; le bouton de la montre fait « Fait » sur la colonne.
 */
final class VueNage extends View {
    static final int SEANCE = 0, TEMPS = 1, LONGUEURS = 2, COEUR = 3, PAGES = 4;
    static final int REVENIR = 0, SUIVANTE = 1, PAUSE = 2, ARRETER = 3;
    private static final float RAYON = 93, HAUT_BOUTON = 163;
    private static final int ANNONCE = 1150;
    private static final AudioAttributes ALARME = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
    /** sous le doigt : le bouton du bas, la longueur du bassin, l'accès au cœur, ou 10 + une commande ; -1 ailleurs */
    private static final int BOUTON = 0, BASSIN = 1, ACCES = 2, COMMANDE = 10;

    final Seance s;
    final Parcours p;
    final Mesures m;
    /** mètres de toute la séance, et longueur du bassin */
    final int total;
    int bassin;
    private final Runnable quitter, demanderCoeur;
    private final SharedPreferences reglages;
    private final int[] metres, bouees;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Vibrator vibreur;
    private final boolean anime = ValueAnimator.areAnimatorsEnabled();
    private final Path eau = new Path(), rond = new Path();

    private long change, annonce = Long.MIN_VALUE / 2;
    /** fin du repos, au temps de la séance : une pause l'arrête aussi */
    private long finRepos;
    private float positionDe;
    private int dernierTic;

    /** la page où l'on est, ou vers laquelle on glisse ; `hauteur` et `cote` disent où en est le mouvement */
    private int page;
    /** 1 : les commandes, -1 : la séance entière, 0 : la colonne de pages */
    private int bord;
    private float hauteur, cote;
    /** la séance entière, posée sous cette vue, qui garde tous les gestes */
    private final EcranDefilant plan;
    private TextView ici;
    private CharSequence iciSans;
    private int planDe;
    private ValueAnimator glisse;
    /** la commande désignée par le cadran, -1 : aucune */
    int choix = -1;
    private float crans;
    private long dernierCran;

    int appuye = -1;
    private int axe; // 0 : pas encore glissé, 1 : de côté, 2 : de haut en bas, 3 : rien par là, 4 : dans la séance entière
    private float posX, posY, doigtX, doigtY, hauteurDe, coteDe;
    private final VelocityTracker vitesse = VelocityTracker.obtain();

    VueNage(Context c, Seance s, Parcours p, long dejaPasse, EcranDefilant plan, Runnable quitter, Runnable demanderCoeur) {
        super(c);
        this.plan = plan;
        plan.setVisibility(INVISIBLE);
        this.s = s;
        this.p = p;
        this.quitter = quitter;
        this.demanderCoeur = demanderCoeur;
        long t = SystemClock.elapsedRealtime();
        m = new Mesures(dejaPasse, t);
        vibreur = c.getSystemService(Vibrator.class);
        reglages = c.getSharedPreferences("reglages", Context.MODE_PRIVATE);
        bassin = reglages.getInt("bassin", 25);
        metres = new int[s.blocs.length];
        int somme = 0;
        for (int i = 0; i < metres.length; i++) somme += metres[i] = s.blocs[i].m;
        total = somme;
        bouees = Dessin.bouees(metres, 60);
        change = t - 10_000;
        positionDe = p.position();
        dire();
    }

    // ---------- Les gestes ----------

    /** Le bouton principal, celui de la montre (sur toutes les pages) ou celui de l'écran. */
    void appui() {
        long t = SystemClock.elapsedRealtime();
        if (bord != 0) {
            if (choix >= 0) choisir(choix);
            else aller(page, 0);
        } else if (t - change < 600) return; // un appui en double ne saute pas le repos
        else if (p.phase == Parcours.FIN) quitter.run();
        else if (m.enPause()) {
            vibrer(60);
            pause(false);
        } else if (p.phase == Parcours.REPOS) {
            vibrer(60);
            partir();
        } else {
            int etape = p.etape;
            m.arriver(s.etapes[etape].m, t);
            changer(p::fait, etape);
            vibrer(p.phase == Parcours.FIN ? 700 : 90);
        }
    }

    void ouvrirCommandes() {
        if (p.phase == Parcours.FIN) return;
        vibrer(40);
        aller(page, bord == 1 ? 0 : 1);
    }

    /** La séance entière est devant : c'est elle que le cadran fait défiler. */
    boolean surPlan() {
        return bord < 0;
    }

    /** Un cran du cadran : une page plus bas ou plus haut. Sur les commandes, il en désigne une, et le bouton de la montre la choisit. */
    void cadran(float v) {
        long t = SystemClock.elapsedRealtime();
        if (t - dernierCran > 500) crans = 0;
        dernierCran = t;
        crans -= v;
        if (Math.abs(crans) < 0.6f) return;
        int sens = crans > 0 ? 1 : -1;
        crans = 0;
        if (bord > 0) {
            int premier = p.peutRevenir() ? REVENIR : SUIVANTE;
            choix = choix < 0 ? sens > 0 ? premier : ARRETER : Math.max(premier, Math.min(ARRETER, choix + sens));
            dire();
            invalidate();
        } else aller(page + sens, 0);
    }

    private void aller(int versPage, int versBord) {
        if (versBord != bord) choix = -1;
        page = Math.max(0, Math.min(PAGES - 1, versPage));
        bord = versBord;
        if (glisse != null) glisse.cancel();
        dire();
        float h = hauteur, c = cote, versH = page, versC = bord;
        if (!anime || h == versH && c == versC) {
            hauteur = versH;
            decaler(versC);
            invalidate();
            return;
        }
        glisse = ValueAnimator.ofFloat(0, 1).setDuration(300);
        glisse.setInterpolator(VueNage::doux);
        glisse.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            hauteur = h + (versH - h) * f;
            decaler(c + (versC - c) * f);
            invalidate();
        });
        glisse.start();
    }

    /** La séance entière arrive par la droite ; elle s'ouvre sur le bloc en cours. */
    private void decaler(float c) {
        if (c < 0 && cote >= 0) montrerOuOnEnEst();
        cote = c;
        plan.setTranslationX((1 + c) * 216 * Dessin.u);
        plan.setVisibility(c < 0 ? VISIBLE : INVISIBLE);
    }

    /** Le requin nage à côté du titre du bloc en cours. */
    private void montrerOuOnEnEst() {
        int bloc = s.etapes[p.etape].bloc;
        TextView tete = plan.page.findViewWithTag(bloc);
        if (tete != ici) {
            if (ici != null) ici.setText(iciSans);
            ici = tete;
            iciSans = tete.getText();
            SpannableStringBuilder t = new SpannableStringBuilder(iciSans).append("\u00a0 \u00a0");
            t.setSpan(new ImageSpan(Dessin.requin(27), ImageSpan.ALIGN_CENTER), t.length() - 1, t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            tete.setText(t);
        }
        plan.post(() -> plan.scrollTo(0, bloc == 0 ? 0 : tete.getTop() - Math.round(50 * Dessin.u)));
    }

    private void choisir(int i) {
        if (i == REVENIR && !p.peutRevenir()) return;
        vibrer(40);
        if (i == ARRETER) {
            quitter.run();
            return;
        }
        if (i == PAUSE) pause(!m.enPause());
        else {
            m.reprendre(SystemClock.elapsedRealtime());
            changer(i == REVENIR ? p::revenir : p::passer, p.etape);
            m.partir(change);
        }
        aller(SEANCE, 0);
    }

    private void pause(boolean oui) {
        long t = SystemClock.elapsedRealtime();
        positionDe = position(t);
        change = t;
        fil.removeCallbacksAndMessages(null);
        if (oui) m.pause(t);
        else {
            m.reprendre(t);
            if (p.phase == Parcours.REPOS) fil.post(tic);
        }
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
            finRepos = m.temps(t) + p.dureeRepos * 1000L;
            dernierTic = 4;
            fil.post(tic);
        } else if (p.phase == Parcours.FIN) {
            m.pause(t);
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
        positionDe = p.position();
        m.partir(change);
        if (p.rep == 0) annonce = change;
        dire();
        invalidate();
    }

    long resteRepos(long t) {
        return Math.max(0, finRepos - m.temps(t));
    }

    /** Le repos avance même si l'écran ne se redessine pas : trois petits coups, puis un long au départ. */
    private final Runnable tic = new Runnable() {
        @Override public void run() {
            long reste = resteRepos(SystemClock.elapsedRealtime());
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
        x /= Dessin.u;
        y /= Dessin.u;
        if (bord < 0) return -1;
        if (bord > 0) {
            for (int i = 0; i < 4; i++) if (Math.hypot(x - Pages.commandeX(i), y - Pages.commandeY(i) - 6) < 38) return COMMANDE + i;
            return -1;
        }
        if (page == SEANCE) return y > HAUT_BOUTON - 4 ? BOUTON : -1;
        if (page == LONGUEURS) return y > 142 && y < 190 ? BASSIN : -1;
        return page == COEUR && !Coeur.permis(getContext()) ? ACCES : -1;
    }

    /** Une page suit le doigt, puis se pose. Une goutte qui glisse ne fait donc que changer de page. */
    @Override public boolean onTouchEvent(MotionEvent e) {
        float x = e.getX(), y = e.getY(), l = 216 * Dessin.u;
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) vitesse.clear();
        vitesse.addMovement(e);
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                appuye = hauteur == page && cote == bord ? cible(x, y) : -1;
                if (glisse != null) glisse.cancel();
                if (bord < 0) plan.fling(0); // le doigt arrête la liste lancée
                axe = 0;
                posX = doigtX = x;
                posY = doigtY = y;
                break;
            case MotionEvent.ACTION_MOVE:
                suivre(x, y, l);
                break;
            case MotionEvent.ACTION_UP:
                suivre(x, y, l);
                int i = appuye;
                appuye = -1;
                vitesse.computeCurrentVelocity(1000);
                int sens = axe == 1 ? sens(vitesse.getXVelocity(), x - posX) : axe == 2 ? sens(vitesse.getYVelocity(), y - posY) : 0;
                if (axe == 1) aller(page, Math.max(-1, Math.min(1, bord + sens)));
                else if (axe == 2) aller(page - sens, 0);
                else if (axe >= 3 || i < 0) {
                    if (axe == 4) plan.fling(Math.round(-vitesse.getYVelocity()));
                    aller(page, bord);
                }
                else if (i == BOUTON) performClick();
                else if (i == BASSIN) {
                    bassin = bassin == 25 ? 50 : 25;
                    reglages.edit().putInt("bassin", bassin).apply();
                    vibrer(30);
                } else if (i == ACCES) demanderCoeur.run();
                else choisir(i - COMMANDE);
                break;
            case MotionEvent.ACTION_CANCEL:
                appuye = -1;
                aller(page, bord);
                break;
            default:
        }
        invalidate();
        return true;
    }

    /** Où va le geste : son élan d'abord, sinon le chemin fait. 0 : trop peu, la page revient. */
    private static int sens(float elan, float chemin) {
        if (Math.abs(elan) > 130 * Dessin.u) return elan > 0 ? 1 : -1;
        return Math.abs(chemin) < 55 * Dessin.u ? 0 : chemin > 0 ? 1 : -1;
    }

    private void suivre(float x, float y, float l) {
        if (axe == 0 && Math.hypot(x - doigtX, y - doigtY) > 9 * Dessin.u) {
            axe = Math.abs(x - doigtX) > Math.abs(y - doigtY) ? p.phase == Parcours.FIN ? 3 : 1 : cote > 0 ? 3 : cote < 0 ? 4 : 2;
            appuye = -1;
            doigtX = x;
            doigtY = y;
            hauteurDe = hauteur;
            coteDe = cote;
            planDe = plan.getScrollY();
        }
        if (axe == 1) decaler(Math.max(Math.max(-1, bord - 1), Math.min(Math.min(1, bord + 1), coteDe + (x - doigtX) / l)));
        if (axe == 4) plan.scrollTo(0, planDe - Math.round(y - doigtY));
        if (axe == 2) {
            float h = hauteurDe - (y - doigtY) / l, trop = h < 0 ? h : Math.max(0, h - PAGES + 1);
            hauteur = h - trop * 0.7f; // au bout, la page résiste
        }
    }

    @Override public boolean performClick() {
        super.performClick();
        appui();
        return true;
    }

    /** Pour TalkBack. */
    private void dire() {
        long x = SystemClock.elapsedRealtime();
        String t;
        if (bord < 0) t = "La séance entière";
        else if (bord > 0) t = choix < 0 ? "Commandes" : Pages.nomCommande(this, choix);
        else if (page == TEMPS) t = "Temps " + Pages.duree(m.temps(x)) + ", " + p.nages + " mètres";
        else if (page == LONGUEURS) t = p.nages / bassin + " longueurs de " + bassin + " mètres";
        else if (page == COEUR) t = m.coeurFrais(x) ? "Cœur " + m.coeur : "Cœur, pas de mesure";
        else if (p.phase == Parcours.FIN) t = "Séance finie, " + p.nages + " mètres";
        else {
            Seance.Etape e = s.etapes[p.etape];
            t = (m.enPause() ? "En pause, " : p.phase == Parcours.REPOS ? "Repos, puis " : "") + (e.fois > 1 ? (p.rep + 1) + " sur " + e.fois + ", " : "") + (e.m > 0 ? e.dist + " mètres " + nom(e) + ", " : "") + e.consigne;
        }
        setContentDescription(t);
    }

    // ---------- Les écrans ----------

    @Override protected void onDraw(Canvas c) {
        long t = SystemClock.elapsedRealtime();
        float l = 216 * Dessin.u;
        if (cote < 0) c.clipRect(0, 0, (1 + cote) * l, l); // la séance entière se voit dessous
        c.drawColor(Color.BLACK);
        if (Math.abs(cote) < 1) {
            c.save();
            c.translate(cote * l, 0);
            c.save();
            rond.rewind();
            rond.addCircle(108 * Dessin.u, 108 * Dessin.u, 95 * Dessin.u, Path.Direction.CW);
            c.clipPath(rond);
            for (int k = 0; k < PAGES; k++) {
                if (Math.abs(k - hauteur) >= 1) continue;
                c.save();
                c.translate(0, (k - hauteur) * l);
                if (k == SEANCE) dessinerSeance(c, t);
                else if (k == TEMPS) Pages.temps(c, this, t);
                else if (k == LONGUEURS) Pages.longueurs(c, this, t);
                else Pages.coeur(c, this, t);
                c.restore();
            }
            reperes(c, t, l);
            c.restore();
            Dessin.ligneDEau(c, metres, bouees, position(t));
            c.restore();
        }
        if (cote > 0) {
            c.save();
            c.translate((cote - 1) * l, 0);
            Pages.commandes(c, this, t);
            c.restore();
        }
        if (t - change < 700 || t - annonce < ANNONCE) postInvalidateOnAnimation();
        else if (p.phase == Parcours.REPOS && !m.enPause() && hauteur < 1 && Math.abs(cote) < 1) postInvalidateDelayed(33);
        else if (p.phase != Parcours.FIN) postInvalidateDelayed(hauteur == 0 && cote == 0 ? 5000 : 1003 - m.temps(t) % 1000); // l'heure, ou les secondes
    }

    private void dessinerSeance(Canvas c, long t) {
        float entree = anime ? doux((t - change) / 260f) : 1;
        if (p.phase == Parcours.FIN) dessinerFin(c, entree);
        else if (m.enPause()) dessinerPause(c, t);
        else if (p.phase == Parcours.REPOS) dessinerRepos(c, t);
        else dessinerNage(c, t, entree);
    }

    /** À droite, la page où l'on est ; sur les deux bords, les poignées des commandes et de la séance entière. Sur l'eau claire, ils passent au bleu nuit. */
    private void reperes(Canvas c, long t, float l) {
        boolean bain = hauteur < 1 && (p.phase == Parcours.FIN || p.phase == Parcours.REPOS && !m.enPause());
        if (hauteur < 1 && p.phase == Parcours.NAGE && t - annonce < ANNONCE) return;
        Pages.reperes(c, hauteur, p.phase != Parcours.FIN, 0xFF3D677D, Dessin.CLAIR);
        if (!bain) return;
        c.save();
        c.translate(0, -hauteur * l);
        c.clipPath(eau);
        c.translate(0, hauteur * l);
        Pages.reperes(c, hauteur, p.phase != Parcours.FIN, 0x7304263A, Dessin.SUR_EAU);
        c.restore();
    }

    private float position(long t) {
        float f = anime ? doux((t - change) / 600f) : 1;
        return positionDe + (p.position() - positionDe) * f;
    }

    private static float doux(float x) {
        x = Math.max(0, Math.min(1, x));
        return 1 - (float) Math.pow(1 - x, 4);
    }

    static String heure(long quand) {
        return DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(quand));
    }

    /** Tout s'arrête : le temps, le repos, la moyenne du cœur. */
    private void dessinerPause(Canvas c, long t) {
        c.drawColor(Dessin.NUIT);
        Seance.Etape e = s.etapes[p.etape];
        Dessin.centre(c, "En pause", 52, 26, 120, Dessin.titreFort, Dessin.BONNET);
        Dessin.chiffres(c, Pages.duree(m.temps(t)), 108, 105, 60, 160, Dessin.CLAIR);
        String n = combien(e);
        Dessin.centre(c, "puis " + (p.rep > 0 ? p.rep + 1 + " / " + e.fois : n.isEmpty() ? "une consigne" : n), 131, 22, 150, Dessin.titreFort, Dessin.DOUX);
        if (e.m > 0) Dessin.centre(c, TextUtils.ellipsize(nom(e), Dessin.encre(Dessin.titre, 17, 0), 146 * Dessin.u, TextUtils.TruncateAt.END).toString(), 150, 17, 146, Dessin.titre, Dessin.DOUX);
        Dessin.bouton(c, "Reprendre", HAUT_BOUTON, RAYON, Dessin.EAU, Dessin.SUR_EAU, appuye == BOUTON);
    }

    private void dessinerNage(Canvas c, long t, float entree) {
        int couleur = Dessin.nage(s.etapes[p.etape].nage);
        c.save();
        c.translate(0, (1 - entree) * 14 * Dessin.u);
        contenuNage(c, false);
        c.restore();
        Dessin.bouton(c, p.derniere() ? "Terminer" : "Fait", HAUT_BOUTON, RAYON, Dessin.EAU, Dessin.SUR_EAU, appuye == BOUTON);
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
        if (!annonce && e.fois == 1) Dessin.centre(c, heure(System.currentTimeMillis()), 30, 13, 90, Dessin.texteFort, faible);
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
        nombreEtUnite(c, e.dist, "m", y, grand / 0.7f, fort, faible);
        if (!e.titre.isEmpty()) {
            y += 11 + 19;
            Dessin.centre(c, e.titre, y, 27, Dessin.corde(y, 90) - 16, Dessin.titre, couleur);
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
            sl = Dessin.bloc(detail, taille, taille, 150, 99, e.m > 0 ? faible : fort);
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

    static String nom(Seance.Etape e) {
        if (!e.titre.isEmpty()) return e.titre;
        StringBuilder b = new StringBuilder();
        for (Seance.Part q : e.parts) b.append(b.length() > 0 ? ", " : "").append(q.titre);
        return b.length() > 0 ? b.toString() : e.consigne;
    }

    static void nombreEtUnite(Canvas c, String t, String unite, float y, float taille, int fort, int faible) {
        TextPaint a = Dessin.encre(Dessin.titreFort, taille, fort), b = Dessin.encre(Dessin.titre, taille * 0.42f, faible);
        float l = a.measureText(t), g = taille * 0.07f * Dessin.u, x = 108 * Dessin.u - (l + g + b.measureText(unite)) / 2;
        c.drawText(t, x, y * Dessin.u, a);
        c.drawText(unite, x + l + g, y * Dessin.u, b);
    }

    static void deuxEncres(Canvas c, String a, String b, float y, float taille, int ca, int cb) {
        deuxEncres(c, a, b, y, taille, Dessin.corde(y, 90) - 6, ca, cb);
    }

    static void deuxEncres(Canvas c, String a, String b, float y, float taille, float place, int ca, int cb) {
        TextPaint pa = Dessin.encre(Dessin.titreFort, taille, ca), pb = Dessin.encre(Dessin.titre, taille, cb);
        float large = place * Dessin.u, l = pa.measureText(a) + pb.measureText(b);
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
        float reste = Math.min(1, resteRepos(t) / (p.dureeRepos * 1000f));
        c.drawColor(Dessin.NUIT);
        contenuRepos(c, t, Dessin.EAU, Dessin.CLAIR);
        surface(204 - 192 * reste, t);
        c.save();
        c.clipPath(eau);
        c.drawColor(Dessin.EAU);
        contenuRepos(c, t, Dessin.SUR_EAU, Dessin.SUR_EAU);
        c.restore();
        Dessin.bouton(c, "Partir", HAUT_BOUTON, RAYON, Dessin.CLAIR, Dessin.SUR_EAU, appuye == BOUTON);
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
        int sec = (int) ((resteRepos(t) + 999) / 1000);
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
        nombreEtUnite(c, Dessin.nombre(p.nages), "m", 118, 66, Dessin.SUR_EAU, Dessin.SUR_EAU);
        long min = Math.max(1, Math.round(m.temps(0) / 60000f)); // le temps est figé depuis la fin
        Dessin.centre(c, "en " + (min < 60 ? min + " min" : min / 60 + " h " + (min % 60 < 10 ? "0" : "") + min % 60) + (m.coeurMoyen() > 0 ? ", cœur à " + m.coeurMoyen() : ""), 141, 24, 146, Dessin.titre, Dessin.SUR_EAU);
        Dessin.bouton(c, "Fermer", HAUT_BOUTON, RAYON, Dessin.CLAIR, Dessin.SUR_EAU, appuye == BOUTON);
    }

    @Override protected void onDetachedFromWindow() {
        fil.removeCallbacksAndMessages(null);
        if (glisse != null) glisse.cancel();
        super.onDetachedFromWindow();
    }
}
