package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.StaticLayout;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Relier la montre au téléphone : un code à taper sur le site. La ligne d'eau montre le temps qu'il lui reste. */
public class Relier extends Activity {
    private static final int CHARGE = 0, CODE = 1, RELIEE = 2, FAIT = 3, SOUCI = 4;
    /** le site du PC, pour les essais, n'a pas d'adresse à retenir */
    private static final String SITE = Adresse.SITE.startsWith("https://") ? Adresse.SITE.substring(8) : "le site";

    private int etat = CHARGE;
    private String code = "", titre = "", message = "", bouton = "";
    /** début et fin du code, dans le temps de la montre (ms) */
    private long debut, fin;
    private boolean visible;
    private Ecran ecran;
    private final Handler fil = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        setContentView(ecran = new Ecran(this));
        if (Liaison.reliee(this)) {
            String t = new SimpleDateFormat("d MMMM 'à' H:mm", Locale.FRANCE).format(new Date(Liaison.quand(this)));
            passer(RELIEE, "Téléphone relié", "À jour le " + t + ".\nPour un autre téléphone\u00a0:", "Nouveau code");
        } else demanderCode();
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        if (etat == CODE) fil.post(regarder);
    }

    @Override protected void onPause() {
        super.onPause();
        visible = false;
        fil.removeCallbacksAndMessages(null);
    }

    private void passer(int etat, String titre, String message, String bouton) {
        this.etat = etat;
        this.titre = titre;
        this.message = message;
        this.bouton = bouton;
        if (etat == CODE) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ecran.setContentDescription(titre + ". " + message);
        ecran.invalidate();
    }

    private void demanderCode() {
        passer(CHARGE, "Un instant", "", "");
        Context a = getApplicationContext();
        long depart = SystemClock.elapsedRealtime();
        Liaison.enFond(() -> Liaison.code(a), k -> {
            code = k.code.substring(0, 3) + " " + k.code.substring(3);
            debut = depart;
            fin = depart + k.secondes * 1000L - 2000;
            passer(CODE, code, "Sur " + SITE + "\u00a0: Favoris, puis «\u00a0Envoyer sur ma montre\u00a0»", "");
            if (visible) fil.postDelayed(regarder, 3000);
        }, e -> {
            if (e instanceof Liaison.Refus) passer(SOUCI, "Pas de code", e.getMessage(), "Réessayer");
            else passer(SOUCI, "Pas d'Internet", "Rapproche ton téléphone, ou allume le Wi-Fi de la montre.", "Réessayer");
        });
    }

    /** Le code a-t-il été tapé ? */
    private final Runnable regarder = new Runnable() {
        @Override public void run() {
            if (etat != CODE) return;
            if (SystemClock.elapsedRealtime() > fin) {
                passer(SOUCI, "Code expiré", "Un code dure dix minutes. Demandes-en un autre.", "Nouveau code");
                return;
            }
            Context a = getApplicationContext();
            Liaison.enFond(() -> Liaison.demander(a), e -> {
                if (etat != CODE) return;
                if (e.reliee && !e.attend) fait();
                else suite();
            }, e -> suite()); // une coupure ne fait pas perdre le code
        }

        private void suite() {
            if (visible) fil.postDelayed(this, 3000);
        }
    };

    private void fait() {
        int n = Seance.toutes(this).size();
        passer(FAIT, "C'est relié !", n > 1 ? "tes " + n + " favoris\nsont sur ta montre" : n == 1 ? "ton favori est\nsur ta montre" : "tes favoris\narriveront ici", "Voir");
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(250, 255));
    }

    private void toucher() {
        if (etat == FAIT) finish();
        else if (etat == RELIEE || etat == SOUCI) demanderCode();
    }

    private final class Ecran extends View {
        private static final float HAUT_BOUTON = 163;
        private final int[] duree = {600}, bouees = {60};

        Ecran(Context c) {
            super(c);
            setFocusable(true);
        }

        @Override protected void onDraw(Canvas c) {
            boolean fait = etat == FAIT;
            c.drawColor(fait ? Dessin.EAU : Color.BLACK);
            if (etat == CHARGE) Dessin.centre(c, "Un instant…", 116, 24, 150, Dessin.titre, Dessin.DOUX);
            else if (etat == CODE) {
                Dessin.centre(c, "Ton code", 46, 20, 120, Dessin.titre, Dessin.DOUX);
                Dessin.centre(c, code, 99, 62, 172, Dessin.titreFort, Dessin.EAU);
                paragraphe(c, 113, 168, 14.5f, Dessin.CLAIR);
            } else {
                Dessin.centre(c, titre, fait ? 82 : 58, fait ? 38 : 27, fait ? 172 : 144, Dessin.titreFort, fait ? Dessin.SUR_EAU : Dessin.CLAIR);
                paragraphe(c, fait ? 94 : 66, 158, fait ? 17 : 15, fait ? Dessin.SUR_EAU : Dessin.DOUX);
                Dessin.bouton(c, bouton, HAUT_BOUTON, fait ? 108 : 103, fait ? Dessin.CLAIR : Dessin.EAU, Dessin.SUR_EAU, isPressed());
            }
            if (etat == CODE) {
                Dessin.ligneDEau(c, duree, bouees, Math.min(599, 600f * (SystemClock.elapsedRealtime() - debut) / (fin - debut)));
                postInvalidateDelayed(1000);
            }
        }

        /** Le message, entre deux hauteurs, à la plus grande taille qui tient. */
        private void paragraphe(Canvas c, float haut, float bas, float taille, int couleur) {
            StaticLayout t;
            do {
                t = Dessin.bloc(message, taille, taille, 158, 99, couleur);
                taille -= 0.5f;
            } while (t.getHeight() > (bas - haut) * Dessin.u && taille > 10);
            c.save();
            c.translate(108 * Dessin.u - t.getWidth() / 2f, haut * Dessin.u + (etat == CODE ? 0 : ((bas - haut) * Dessin.u - t.getHeight()) / 2));
            t.draw(c);
            c.restore();
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            boolean dessus = !bouton.isEmpty() && e.getY() > (HAUT_BOUTON - 4) * Dessin.u;
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) setPressed(dessus);
            else if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) setPressed(false);
            else if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                boolean clic = isPressed() && dessus;
                setPressed(false);
                if (clic) performClick();
            }
            invalidate();
            return true;
        }

        @Override public boolean performClick() {
            super.performClick();
            toucher();
            return true;
        }
    }
}
