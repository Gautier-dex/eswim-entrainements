package dev.pages.eswim.essai;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;

/** Quels gestes passent dans l'eau, avec le mode anti-eau ? Chacun est compté, et rien d'autre ne se passe. */
public class Eau extends Activity implements SensorEventListener {
    private static final String[] NOMS = {"Boutons", "Écran touché", "Lunette", "Double tape", "Écran éteint"};
    private final int[] n = new int[NOMS.length];
    private final DoubleTape doubleTape = new DoubleTape();
    private String dernier = "Fais un geste";
    private long derniereLunette, quitte;
    private boolean affiche, appuye;
    private long confirme;
    private static final float HAUT = 168;
    private SensorManager capteurs;
    private View vue;

    private final BroadcastReceiver ecran = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            // seulement si l'essai était affiché : quitté pour l'accueil, il ne compte plus
            if (affiche || SystemClock.elapsedRealtime() - quitte < 2000) noter(4, "Écran éteint");
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Dessin.preparer(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        vue = new View(this) {
            @Override protected void onDraw(Canvas c) {
                c.drawColor(Color.BLACK);
                Dessin.centre(c, dernier, 36, 22, 112, Dessin.titreFort, Dessin.BONNET);
                for (int i = 0; i < NOMS.length; i++) {
                    float y = 63 + 22 * i;
                    int couleur = n[i] > 0 ? Dessin.EAU : 0xFF7F9BA9;
                    c.drawText(NOMS[i], 40 * Dessin.u, y * Dessin.u, Dessin.encre(Dessin.texte, 15, n[i] > 0 ? Dessin.CLAIR : Dessin.DOUX));
                    String t = String.valueOf(n[i]);
                    android.text.TextPaint p = Dessin.encre(Dessin.titreFort, 24, couleur);
                    c.drawText(t, 176 * Dessin.u - p.measureText(t), (y + 1.5f) * Dessin.u, p);
                }
                Dessin.bouton(c, confirme() ? "Oui, quitter" : "Quitter", HAUT, 103, confirme() ? Dessin.BONNET : Dessin.EAU, Dessin.SUR_EAU, appuye);
            }
        };
        setContentView(vue);
        capteurs = getSystemService(SensorManager.class);
        registerReceiver(ecran, new IntentFilter(Intent.ACTION_SCREEN_OFF));
    }

    @Override protected void onResume() {
        super.onResume();
        affiche = true;
        Sensor s = capteurs.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION);
        if (s != null) capteurs.registerListener(this, s, 5000);
    }

    @Override protected void onPause() {
        super.onPause();
        affiche = false;
        quitte = SystemClock.elapsedRealtime();
        capteurs.unregisterListener(this);
    }

    @Override protected void onDestroy() {
        unregisterReceiver(ecran);
        super.onDestroy();
    }

    private void noter(int i, String geste) {
        n[i]++;
        dernier = geste;
        if (i < 2) getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(120, 255));
        Log.i("ESWIM", geste + " | " + java.util.Arrays.toString(n));
        vue.invalidate();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0)
            noter(0, e.getKeyCode() == KeyEvent.KEYCODE_BACK ? "Bouton Retour" : KeyEvent.keyCodeToString(e.getKeyCode()).replace("KEYCODE_", ""));
        if (e.getAction() == KeyEvent.ACTION_UP && e.getEventTime() - e.getDownTime() >= 1000) finish();
        return true;
    }

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        boolean bouton = e.getY() > (HAUT - 4) * Dessin.u;
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) appuye = bouton;
        if (e.getActionMasked() == MotionEvent.ACTION_CANCEL) appuye = false;
        if (e.getActionMasked() == MotionEvent.ACTION_UP) {
            boolean quitter = appuye && bouton;
            appuye = false;
            if (quitter && confirme()) {
                finish();
                return true;
            }
            // en deux fois : une goutte d'eau ne doit pas fermer l'essai et perdre les nombres
            confirme = quitter ? SystemClock.elapsedRealtime() : 0;
            if (quitter) vue.postDelayed(vue::invalidate, 4100);
            noter(1, "Écran touché");
        }
        vue.invalidate();
        return true;
    }

    private boolean confirme() {
        return confirme > 0 && SystemClock.elapsedRealtime() - confirme < 4000;
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (e.getAction() != MotionEvent.ACTION_SCROLL || !e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) return super.dispatchGenericMotionEvent(e);
        // un tour envoie plein de petits crans : on en compte un seul par demi-seconde
        if (e.getEventTime() - derniereLunette > 500) noter(2, "Lunette tournée");
        derniereLunette = e.getEventTime();
        return true;
    }

    @Override public void onSensorChanged(SensorEvent e) {
        float x = e.values[0], y = e.values[1], z = e.values[2];
        if (doubleTape.mesure(e.timestamp / 1_000_000, (float) Math.sqrt(x * x + y * y + z * z))) noter(3, "Double tape");
    }

    @Override public void onAccuracyChanged(Sensor s, int precision) {}
}
