package dev.pages.eswim.essai;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.Application;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Locale;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Filme l'appli de montre image par image, avec une horloge à nous : ses vrais écrans, sans une saccade.
 * N'existe que dans la copie de video/sortie/montre-film. Une prise = une méthode, et une ligne dans `jouer`.
 */
public class Film extends Activity {
    /** l'horloge de l'appli (ms), que seul le film fait avancer */
    private static double horloge = 10_000_000;
    static long t() { return (long) horloge; }
    /** l'heure affichée : le film commence à 18 h 07 */
    static long heure() { return 1_781_625_600_000L + 7 * 60_000 + t() - 10_000_000; }

    // Les animations et les minuteries de l'appli, à notre rythme
    private static ValueAnimator anime;
    private static long animeDe;
    private static Runnable tic;
    static void animer(ValueAnimator a) { anime = a; animeDe = t(); }
    static void arreter() { anime = null; }
    static void minuter(Runnable r) { tic = r; }

    private static volatile Activity devant;
    private static boolean suivi;

    private final ArrayBlockingQueue<Bitmap> libres = new ArrayBlockingQueue<>(4);
    private final ExecutorService ecrire = Executors.newFixedThreadPool(4);
    private File dossier;
    private int image, cote;
    private double vitesse = 1;
    private int bpm;
    private float x = 108, y = 240, vue;
    private int appui;
    private final StringBuilder pointeur = new StringBuilder(), reperes = new StringBuilder();
    private Bitmap avant;
    private double glisse = 1;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (!suivi) getApplication().registerActivityLifecycleCallbacks(new Application.ActivityLifecycleCallbacks() {
            @Override public void onActivityResumed(Activity a) { a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); devant = a; }
            @Override public void onActivityCreated(Activity a, Bundle b) {}
            @Override public void onActivityStarted(Activity a) {}
            @Override public void onActivityPaused(Activity a) {}
            @Override public void onActivityStopped(Activity a) {}
            @Override public void onActivitySaveInstanceState(Activity a, Bundle b) {}
            @Override public void onActivityDestroyed(Activity a) {}
        });
        suivi = true;
        Dessin.preparer(this);
        cote = Math.round(216 * Dessin.u);
        for (int i = 0; i < 4; i++) libres.add(Bitmap.createBitmap(cote, cote, Bitmap.Config.ARGB_8888));
        String nom = getIntent().getStringExtra("prise");
        dossier = new File(getExternalFilesDir(null), nom);
        vider(dossier);
        dossier.mkdirs();
        new Thread(() -> {
            try {
                jouer(nom);
                finir(nom);
                Log.i("FILM", nom + " : " + image + " images, fini");
            } catch (Throwable e) {
                Log.e("FILM", nom + " : rate", e);
            }
        }).start();
    }

    private static void vider(File d) {
        File[] f = d.listFiles();
        if (f != null) for (File x : f) x.delete();
    }

    // ---------- Les prises ----------

    private void jouer(String nom) throws Exception {
        if (nom.equals("montre-relier")) relier();
        else if (nom.equals("montre-nage")) nage();
        else if (nom.equals("montre-repos")) repos();
        else if (nom.equals("montre-pages")) pages();
        else if (nom.equals("montre-fin")) fin();
        else throw new IllegalArgumentException(nom);
    }

    /** Le code, puis (dès que le téléphone l'a tapé) les favoris qui arrivent, la liste et une fiche. */
    private void relier() throws Exception {
        ouvrir(new Intent(this, Relier.class), Relier.class);
        while (!((Relier) devant).code.matches("\\d{3} \\d{3}")) Thread.sleep(100);
        Log.i("FILM", "code " + ((Relier) devant).code.replace(" ", ""));
        attendre(5);
        while (((Relier) devant).etat != 3) Thread.sleep(100); // on attend le téléphone, sans filmer
        repere("relie");
        attendre(2.2);
        ouvrir(new Intent(this, Liste.class), Liste.class);
        repere("liste");
        attendre(0.7);
        defiler(142, 0.75);
        attendre(0.35);
        defiler(98, 0.6);
        attendre(0.6);
        toucherCarte("Endurance", 60, 108);
        attendre(0.9);
        repere("fiche");
        toucher(108, 186, 0.35);
        attendreEcran(Nage.class);
        attendre(1.6);
    }

    /** Une nage après l'autre : chaque série s'annonce dans sa couleur. */
    private void nage() throws Exception {
        nager("2141", "0,0,0", 0, 118);
        ((Nage) devant).vue.changerPourLeFilm();
        attendre(1.55);
        for (int i = 0; i < 3; i++) {
            vite(95_000); // le temps de nager
            toucher(108, 188, i == 0 ? 0.3 : 0.12);
            attendre(1.45);
        }
    }

    /** Le repos : un bassin qui se vide. Vingt secondes, filmées en accéléré. */
    private void repos() throws Exception {
        nager("2141", "7,0,2200", 78 * 60_000 + 12_000, 141);
        attendre(0.6);
        toucher(108, 188, 0.35);
        attendre(0.7);
        vitesse = 7;
        attendre(2.45);
        vitesse = 1;
        attendre(3.2);
    }

    /** Les pages du bas (temps, longueurs, cœur), puis la séance entière. */
    private void pages() throws Exception {
        nager("2141", "4,2,800", 21 * 60_000 + 8_000, 136);
        VueNage v = ((Nage) devant).vue;
        v.m.allure = 112;
        attendre(0.6);
        for (int i = 0; i < 3; i++) {
            glisser(108, 150, 108, 62, 0.22);
            attendre(1.3);
            bpm += 3;
        }
        for (int i = 0; i < 3; i++) glisserVite(108, 60, 108, 150);
        attendre(0.3);
        glisser(168, 108, 58, 108, 0.24);
        attendre(0.8);
        glisser(108, 160, 108, 70, 0.5);
        attendre(1.4);
    }

    /** Le dernier mur. */
    private void fin() throws Exception {
        nager("2141", "8,3,2700", 105 * 60_000 + 30_000, 139);
        attendre(0.6);
        toucher(108, 188, 0.35);
        attendre(3.4);
    }

    // ---------- Les gestes ----------

    private void nager(String id, String avance, long ms, int coeur) throws Exception {
        Seance s = Seance.trouver(this, id);
        SharedPreferences.Editor e = getSharedPreferences("avance", MODE_PRIVATE).edit().clear();
        if (!avance.startsWith("0,0")) e.putString(id, avance).putLong(id + ":ms", ms).putInt(id + ":e", s.marque).putString(id + ":c", coeur * 200L + ",200," + (coeur + 21));
        e.commit();
        bpm = coeur;
        ouvrir(new Intent(this, Nage.class).putExtra("id", id), Nage.class);
    }

    private void ui(Runnable r) throws Exception {
        CountDownLatch fini = new CountDownLatch(1);
        Throwable[] souci = {null};
        runOnUiThread(() -> {
            try { r.run(); } catch (Throwable e) { souci[0] = e; }
            fini.countDown();
        });
        fini.await();
        if (souci[0] != null) throw new RuntimeException(souci[0]);
    }

    private void ouvrir(Intent i, Class<?> quoi) throws Exception {
        ui(() -> startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION)));
        attendreEcran(quoi);
    }

    /** L'écran suivant pousse le précédent, comme sur la montre. */
    private void attendreEcran(Class<?> quoi) throws Exception {
        while (devant == null || devant.getClass() != quoi || racine().getWidth() != cote) Thread.sleep(50);
        Thread.sleep(250);
        if (image > 0) glisse = 0;
    }

    private static View racine() { return devant.findViewById(android.R.id.content); }

    private void vite(long ms) { horloge += ms; }

    private void attendre(double s) throws Exception {
        for (int i = (int) Math.round(s * 60); i > 0; i--) pas();
    }

    /** Une image : le temps avance, l'appli se dessine, le fichier s'écrit à côté. */
    private void pas() throws Exception {
        horloge += 1000 / 60.0 * vitesse;
        Bitmap b = libres.take();
        ui(() -> {
            if (devant instanceof Nage && bpm > 0) ((Nage) devant).vue.m.battre(bpm + (int) Math.round(2 * Math.sin(horloge / 2600)), t());
            if (tic != null) tic.run();
            if (anime != null) {
                ValueAnimator a = anime;
                float f = Math.min(1, (t() - animeDe) / (float) a.getDuration());
                a.setCurrentFraction(f);
                if (f >= 1 && anime == a) anime = null;
            }
            View v = racine();
            v.getViewTreeObserver().dispatchOnPreDraw();
            Canvas c = new Canvas(b);
            c.drawColor(Color.BLACK);
            if (glisse < 1 && avant != null) {
                glisse = Math.min(1, glisse + 1 / 20.0);
                float k = 1 - (float) Math.pow(1 - glisse, 4);
                Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
                p.setAlpha(Math.round(255 * (1 - 0.7f * k)));
                c.drawBitmap(avant, -k * 0.3f * cote, 0, p);
                c.translate((1 - k) * cote, 0);
                c.clipRect(0, 0, cote, cote);
                c.drawColor(Color.BLACK);
            }
            v.draw(c);
        });
        if (glisse >= 1) { // gardée pour le prochain changement d'écran
            if (avant == null) avant = Bitmap.createBitmap(cote, cote, Bitmap.Config.ARGB_8888);
            new Canvas(avant).drawBitmap(b, 0, 0, null);
        }
        pointeur.append(image == 0 ? "" : ",").append(String.format(Locale.US, "[%.5f,%.5f,%d,%.3f]", x / 216, y / 216, appui, vue));
        File f = new File(dossier, String.format(Locale.US, "%05d.jpg", image++));
        ecrire.execute(() -> {
            try (FileOutputStream o = new FileOutputStream(f)) {
                b.compress(Bitmap.CompressFormat.JPEG, 95, o);
            } catch (Exception e) {
                Log.e("FILM", "image perdue " + f, e);
            }
            libres.add(b);
        });
    }

    private void finir(String nom) throws Exception {
        ecrire.shutdown();
        ecrire.awaitTermination(60, TimeUnit.SECONDS);
        try (FileOutputStream o = new FileOutputStream(new File(dossier, "prise.json"))) {
            o.write(("{\"nom\":\"" + nom + "\",\"images\":" + image + ",\"ips\":60,\"largeur\":" + cote + ",\"hauteur\":" + cote + ",\"montre\":true,\"pointeur\":[" + pointeur + "],\"reperes\":[" + reperes + "]}").getBytes("UTF-8"));
        }
    }

    private void repere(String type) {
        reperes.append(reperes.length() == 0 ? "" : ",").append(String.format(Locale.US, "{\"t\":%.4f,\"type\":\"%s\"}", image / 60.0, type));
    }

    private void doigt(int action, float x, float y) throws Exception {
        long q = SystemClock.uptimeMillis();
        MotionEvent e = MotionEvent.obtain(t(), t(), action, x * Dessin.u, y * Dessin.u, 0);
        ui(() -> devant.dispatchTouchEvent(e));
    }

    private void aller(float x1, float y1, double s) throws Exception {
        float x0 = x, y0 = y;
        int n = Math.max(1, (int) Math.round(s * 60));
        for (int i = 1; i <= n; i++) {
            float k = i / (float) n;
            k = k < 0.5f ? 4 * k * k * k : 1 - (float) Math.pow(-2 * k + 2, 3) / 2;
            x = x0 + (x1 - x0) * k;
            y = y0 + (y1 - y0) * k;
            vue = Math.min(1, vue + 0.14f);
            pas();
        }
    }

    private void toucher(float x1, float y1, double s) throws Exception {
        aller(x1, y1, s);
        repere("appui");
        appui = 1;
        doigt(MotionEvent.ACTION_DOWN, x, y);
        for (int i = 0; i < 5; i++) pas();
        doigt(MotionEvent.ACTION_UP, x, y);
        appui = 0;
    }

    private void glisser(float xa, float ya, float xb, float yb, double s) throws Exception {
        if (vue < 0.5f) { x = xa; y = ya; }
        aller(xa, ya, 0.22);
        repere("glisse");
        appui = 1;
        doigt(MotionEvent.ACTION_DOWN, x, y);
        int n = (int) Math.round(s * 60);
        for (int i = 1; i <= n; i++) {
            float k = i / (float) n;
            k = k * k * (3 - 2 * k);
            x = xa + (xb - xa) * k;
            y = ya + (yb - ya) * k;
            doigt(MotionEvent.ACTION_MOVE, x, y);
            pas();
        }
        doigt(MotionEvent.ACTION_UP, x, y);
        appui = 0;
    }

    private void glisserVite(float xa, float ya, float xb, float yb) throws Exception {
        x = xa; y = ya;
        glisser(xa, ya, xb, yb, 0.12);
        attendre(0.1);
    }

    /** La liste suit le doigt, de `u` unités, et finit sur son élan. */
    private void defiler(float u, double s) throws Exception {
        EcranDefilant e = (EcranDefilant) ((ViewGroup) racine()).getChildAt(0);
        int de = e.getScrollY();
        int n = (int) Math.round(s * 60);
        x = 108;
        repere("glisse");
        for (int i = 1; i <= n; i++) {
            float k = 1 - (float) Math.pow(1 - i / (float) n, 3);
            vue = Math.max(0, 1 - i / 22f);
            appui = i < 14 ? 1 : 0;
            y = 160 - Math.min(90, u * k);
            int cible = Math.round(de + u * Dessin.u * k);
            ui(() -> e.scrollTo(0, cible));
            pas();
        }
        vue = 0;
    }

    private void toucherCarte(String debut, float x1, float y1) throws Exception {
        View[] trouvee = {null};
        ui(() -> {
            ViewGroup page = ((EcranDefilant) ((ViewGroup) racine()).getChildAt(0)).page;
            for (int i = 0; i < page.getChildCount(); i++) {
                CharSequence d = page.getChildAt(i).getContentDescription();
                if (trouvee[0] == null && d != null && d.toString().startsWith(debut)) trouvee[0] = page.getChildAt(i);
            }
        });
        if (trouvee[0] == null) throw new IllegalStateException("pas de carte " + debut);
        View carte = trouvee[0];
        // on amène la carte au milieu
        EcranDefilant e = (EcranDefilant) ((ViewGroup) racine()).getChildAt(0);
        float ecart = ((carte.getTop() + carte.getBottom()) / 2f - e.getScrollY()) / Dessin.u - 108;
        if (Math.abs(ecart) > 6) { defiler(ecart, 0.5); attendre(0.15); }
        aller(x1, y1, 0.3);
        repere("appui");
        appui = 1;
        ui(() -> carte.setPressed(true));
        for (int i = 0; i < 6; i++) pas();
        appui = 0;
        ui(() -> { carte.setPressed(false); carte.performClick(); });
        attendreEcran(Fiche.class);
    }
}
