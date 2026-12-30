package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.Toast;

/** Garde l'écran allumé et l'avancement, et donne à la séance les boutons, le cadran et le cœur de la montre. */
public class Nage extends Activity {
    /** la natation tourne aussi dans Samsung Health : il faudra l'y arrêter */
    static final String AVEC_SAMSUNG = "samsung";
    /** repartir du début, même si la séance est commencée */
    static final String DEBUT = "debut";

    private VueNage vue;
    private EcranDefilant plan;
    private Coeur coeur;
    private boolean longFait;
    /** le nageur est sorti d'ESWIM : il a pu arrêter Samsung Health lui-même, et son écran d'exercice serait vide */
    private boolean sorti;
    /** recommencée, et rien de nagé encore : l'ancien avancement reste, au cas où c'était un appui par erreur */
    private boolean debut;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Runnable appuiLong = () -> {
        longFait = true;
        vue.ouvrirCommandes();
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        sorti = b != null && b.getBoolean("sorti");
        debut = b != null ? b.getBoolean(DEBUT) : getIntent().getBooleanExtra(DEBUT, false);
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
        if (!debut) p.reprendre(s.avance(this));
        boolean reprise = p.etape + p.rep > 0;
        plan = Fiche.apercu(this, s, 80);
        vue = new VueNage(this, s, p, reprise ? g.getLong(s.id + ":ms", 0) : 0, plan, this::quitter, () -> Coeur.demander(this));
        if (reprise) vue.m.retrouver(g.getString(s.id + ":c", null));
        coeur = new Coeur(this, bpm -> {
            vue.m.battre(bpm, SystemClock.elapsedRealtime());
            vue.invalidate();
        });
        FrameLayout tout = new FrameLayout(this);
        tout.addView(plan);
        tout.addView(vue);
        setContentView(tout);
    }

    private void quitter() {
        finish();
        if (!getIntent().getBooleanExtra(AVEC_SAMSUNG, false)) return;
        if (sorti) Toast.makeText(this, "Pense à arrêter Samsung Health", Toast.LENGTH_LONG).show();
        else SamsungHealth.montrer(this);
    }

    @Override protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        sorti = true;
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putBoolean("sorti", sorti);
        b.putBoolean(DEBUT, debut);
    }

    @Override protected void onResume() {
        super.onResume();
        if (coeur != null) coeur.ecouter(this);
    }

    /** Le cadran tournant. */
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (vue == null || e.getActionMasked() != MotionEvent.ACTION_SCROLL || !e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) return super.dispatchGenericMotionEvent(e);
        if (vue.surPlan()) return plan.onGenericMotionEvent(e);
        vue.cadran(e.getAxisValue(MotionEvent.AXIS_SCROLL));
        return true;
    }

    @Override protected void onPause() {
        super.onPause();
        if (vue == null) return;
        coeur.arreter();
        if (debut && vue.p.position() == 0) return;
        debut = false;
        SharedPreferences.Editor e = getSharedPreferences("avance", MODE_PRIVATE).edit();
        String id = vue.s.id;
        if (vue.p.phase == Parcours.FIN || vue.p.position() == 0) e.remove(id).remove(id + ":ms").remove(id + ":e").remove(id + ":c");
        else e.putString(id, vue.p.garder()).putLong(id + ":ms", vue.m.temps(SystemClock.elapsedRealtime())).putInt(id + ":e", vue.s.marque).putString(id + ":c", vue.m.garder());
        e.apply();
    }

    @Override protected void onDestroy() {
        fil.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    /** Un appui : « Fait ». Un appui long : les commandes. */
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
