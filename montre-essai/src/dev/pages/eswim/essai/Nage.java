package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.WindowManager;

/** Garde l'écran allumé et l'avancement, et donne les boutons de la montre à la séance. */
public class Nage extends Activity {
    private VueNage vue;
    private boolean longFait;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Runnable appuiLong = () -> {
        longFait = true;
        vue.ouvrirMenu();
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        Seance s = Seance.trouver(this, getIntent().getStringExtra("id"));
        if (s == null) { // retirée des favoris entre-temps
            finish();
            return;
        }
        int n = s.etapes.length;
        int[] fois = new int[n], metres = new int[n], repos = new int[n], apres = new int[n];
        for (int i = 0; i < n; i++) {
            fois[i] = s.etapes[i].fois;
            metres[i] = s.etapes[i].m;
            repos[i] = s.etapes[i].repos;
            apres[i] = s.etapes[i].apres;
        }
        Parcours p = new Parcours(fois, metres, repos, apres);
        SharedPreferences g = getSharedPreferences("avance", MODE_PRIVATE);
        p.reprendre(s.avance(this));
        vue = new VueNage(this, s, p, this::finish);
        vue.dejaPasse = p.etape + p.rep > 0 ? g.getLong(s.id + ":ms", 0) : 0;
        setContentView(vue);
    }

    @Override protected void onPause() {
        super.onPause();
        if (vue == null) return;
        SharedPreferences.Editor e = getSharedPreferences("avance", MODE_PRIVATE).edit();
        String id = vue.s.id;
        if (vue.p.phase == Parcours.FIN || vue.p.position() == 0) e.remove(id).remove(id + ":ms").remove(id + ":e");
        else e.putString(id, vue.p.garder()).putLong(id + ":ms", vue.duree()).putInt(id + ":e", vue.s.marque);
        e.apply();
    }

    @Override protected void onDestroy() {
        fil.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    /** Un appui : « Fait ». Un appui long : le menu, d'où l'on quitte. */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k != KeyEvent.KEYCODE_BACK && (k < KeyEvent.KEYCODE_STEM_1 || k > KeyEvent.KEYCODE_STEM_3)) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) {
            longFait = false;
            fil.postDelayed(appuiLong, 700);
        } else if (e.getAction() == KeyEvent.ACTION_DOWN && e.isLongPress() && !longFait) {
            fil.removeCallbacks(appuiLong);
            appuiLong.run();
        } else if (e.getAction() == KeyEvent.ACTION_UP) {
            fil.removeCallbacks(appuiLong);
            if (!longFait && !e.isCanceled()) vue.appui();
        }
        return true;
    }
}
