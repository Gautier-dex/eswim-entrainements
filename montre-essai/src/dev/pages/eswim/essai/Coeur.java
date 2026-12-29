package dev.pages.eswim.essai;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import java.util.function.IntConsumer;

/** Le capteur de cœur de la montre. Rien ne quitte la montre. */
final class Coeur implements SensorEventListener {
    private final SensorManager capteurs;
    /** les battements par minute, 0 quand le capteur ne sent plus rien */
    private final IntConsumer battre;

    Coeur(Context c, IntConsumer battre) {
        capteurs = c.getSystemService(SensorManager.class);
        this.battre = battre;
    }

    static boolean existe(Context c) {
        return c.getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_HEART_RATE) != null;
    }

    static boolean permis(Context c) {
        return c.checkSelfPermission(Manifest.permission.BODY_SENSORS) == PackageManager.PERMISSION_GRANTED;
    }

    static void demander(Activity a) {
        a.requestPermissions(new String[] {Manifest.permission.BODY_SENSORS}, 1);
    }

    void ecouter(Context c) {
        Sensor s = capteurs.getDefaultSensor(Sensor.TYPE_HEART_RATE);
        if (s != null && permis(c)) capteurs.registerListener(this, s, SensorManager.SENSOR_DELAY_NORMAL);
    }

    void arreter() {
        capteurs.unregisterListener(this);
    }

    @Override public void onSensorChanged(SensorEvent e) {
        boolean sure = e.accuracy != SensorManager.SENSOR_STATUS_NO_CONTACT && e.accuracy != SensorManager.SENSOR_STATUS_UNRELIABLE;
        battre.accept(sure ? Math.round(e.values[0]) : 0);
    }

    @Override public void onAccuracyChanged(Sensor s, int precision) {}
}
