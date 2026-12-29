package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.StaticLayout;
import android.view.MotionEvent;
import android.view.View;

/** Entre « Nager » et la séance : l'accès au cœur, une seule fois, puis la natation de Samsung Health si la montre l'a. */
public class Depart extends Activity {
    /** le temps que Samsung Health décompte et démarre, avant de repasser devant */
    private static final int DEMARRAGE = 6000;

    /** Samsung Health a été ouvert : si l'on revient ici, il ne reste qu'à partir */
    private boolean ouvert;
    /** Samsung Health est à ouvrir dès que cet écran est là */
    private boolean aOuvrir;
    private Ecran ecran;
    private final Handler fil = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        aOuvrir = b == null && getIntent().getBooleanExtra("samsung", false);
        ouvert = aOuvrir || b != null && b.getBoolean("ouvert");
        setContentView(ecran = new Ecran(this));
        if (ouvert) return;
        SharedPreferences r = getSharedPreferences("reglages", MODE_PRIVATE);
        if (Coeur.existe(this) && !Coeur.permis(this) && !r.getBoolean("coeur", false)) {
            r.edit().putBoolean("coeur", true).apply();
            Coeur.demander(this);
        } else proposer();
    }

    /** Le nageur est revenu de lui-même : on ne part plus sans lui. */
    @Override protected void onResume() {
        super.onResume();
        fil.removeCallbacksAndMessages(null);
        SamsungHealth.rendreVerrou(this);
        if (!aOuvrir) return;
        aOuvrir = false;
        if (SamsungHealth.nager(this)) fil.postDelayed(() -> nager(true), DEMARRAGE);
    }

    @Override protected void onDestroy() {
        fil.removeCallbacksAndMessages(null);
        if (ouvert) SamsungHealth.rendreVerrou(this); // pas l'écran d'avant, qui se ferme pendant que Samsung s'ouvre
        super.onDestroy();
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putBoolean("ouvert", ouvert);
    }

    @Override public void onRequestPermissionsResult(int n, String[] quoi, int[] oui) {
        proposer();
    }

    private void proposer() {
        if (!SamsungHealth.existe(this)) nager(false);
    }

    private void nager(boolean samsung) {
        SamsungHealth.rendreVerrou(this);
        startActivity(new Intent(this, Nage.class).putExtra("id", getIntent().getStringExtra("id")).putExtra(Nage.AVEC_SAMSUNG, samsung));
        finish();
    }

    private void choisir(int i) {
        if (i == 0 && ouvert) nager(true);
        else if (i == 1 && !ouvert) nager(false);
        else if (i == 1) SamsungHealth.ouvrir(this, "Lance la natation, puis reviens");
        else { // un écran tout neuf : la montre ne laisse repasser devant que dans les 10 secondes après sa création
            startActivity(new Intent(this, Depart.class).putExtras(getIntent()).putExtra("samsung", true));
            finish();
        }
    }

    private final class Ecran extends View {
        private static final float HAUT_BOUTON = 163, HAUT_CHOIX = 119;
        private final Paint pinceau = new Paint(Paint.ANTI_ALIAS_FLAG);
        private int appuye = -1; // 0 : le bouton du bas, 1 : celui du dessus

        Ecran(Context c) {
            super(c);
            setContentDescription("Compter aussi dans Samsung Health ?");
        }

        @Override protected void onDraw(Canvas c) {
            c.drawColor(Color.BLACK);
            Dessin.centre(c, ouvert ? "Natation lancée" : "Compter aussi dans", 45, 22, 160, Dessin.titreFort, Dessin.CLAIR);
            Dessin.centre(c, ouvert ? "dans Samsung ?" : "Samsung Health ?", 67, 22, 160, Dessin.titreFort, Dessin.CLAIR);
            StaticLayout t = Dessin.bloc(ouvert ? "Elle continue pendant que tu suis ta séance ici." : "Longueurs, cœur et calories iront sur ton téléphone.", 13.5f, 11, 166, 2, Dessin.DOUX);
            c.save();
            c.translate(108 * Dessin.u - t.getWidth() / 2f, 77 * Dessin.u);
            t.draw(c);
            c.restore();
            pinceau.setColor(appuye == 1 ? Dessin.SURFACE : Dessin.SURFACE_2);
            c.drawRoundRect(19 * Dessin.u, HAUT_CHOIX * Dessin.u, 197 * Dessin.u, (HAUT_CHOIX + 39) * Dessin.u, 19.5f * Dessin.u, 19.5f * Dessin.u, pinceau);
            Dessin.centre(c, ouvert ? "Rouvrir Samsung" : "Non, ESWIM seul", HAUT_CHOIX + 27, 22, 156, Dessin.titre, Dessin.CLAIR);
            Dessin.bouton(c, ouvert ? "C'est parti" : "Oui", HAUT_BOUTON, 103, Dessin.EAU, Dessin.SUR_EAU, appuye == 0);
        }

        private int cible(MotionEvent e) {
            float y = e.getY() / Dessin.u;
            return y > HAUT_BOUTON - 2 ? 0 : y > HAUT_CHOIX - 4 ? 1 : -1;
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) appuye = cible(e);
            else if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) appuye = -1;
            else if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                int i = appuye == cible(e) ? appuye : -1;
                appuye = -1;
                if (i >= 0) choisir(i);
            }
            invalidate();
            return true;
        }
    }
}
