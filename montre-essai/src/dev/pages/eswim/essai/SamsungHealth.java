package dev.pages.eswim.essai;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.provider.Settings;
import android.widget.Toast;

/**
 * Samsung Health compte la natation de son côté (longueurs, mouvements, calories) et l'envoie au téléphone.
 * Ses noms d'action ne sont documentés nulle part (lus sur une Watch6, version 7.1.4) : s'ils changent, on ouvre juste son accueil.
 */
final class SamsungHealth {
    private static final String APPLI = "com.samsung.android.wear.shealth", ACTION = APPLI + ".intent.action.";

    /** le témoin de la montre : 1 quand l'écran est verrouillé contre l'eau */
    private static final String VERROU = "setting_water_lock_on";

    static boolean existe(Context c) {
        return accueil(c) != null;
    }

    /** Démarre « Natation en piscine » par-dessus ESWIM, qui repasse ensuite devant. Faux : rien que l'accueil, au nageur de la lancer. */
    static boolean nager(Activity a) {
        retenirVerrou(a);
        if (lancer(a, new Intent(ACTION + "START_WORKOUT").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK).putExtra("exercise.type", "SWIMMING_INSIDE").putExtra("enter.during.screen.without.start.screen", true))) return true;
        rendreVerrou(a);
        ouvrir(a, "Lance la natation, puis reviens");
        return false;
    }

    /**
     * Samsung verrouille l'écran contre l'eau en ouvrant la natation, sauf s'il l'est déjà. On le lui laisse croire le temps du départ.
     * Il faut une autorisation que seul un PC peut donner (voir LISEZMOI.md) ; sans elle, l'écran se verrouille comme d'habitude.
     */
    private static void retenirVerrou(Context c) {
        if (c.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) != PackageManager.PERMISSION_GRANTED) return;
        if (Settings.Global.getInt(c.getContentResolver(), VERROU, 0) != 0) return;
        reglages(c).edit().putBoolean("verrou", true).commit(); // avant tout : même si l'appli s'arrête net, le témoin sera remis
        Settings.Global.putInt(c.getContentResolver(), VERROU, 1);
    }

    /** Remet le témoin, si c'est bien ESWIM qui l'avait changé. */
    static void rendreVerrou(Context c) {
        if (!reglages(c).getBoolean("verrou", false)) return;
        Settings.Global.putInt(c.getContentResolver(), VERROU, 0);
        reglages(c).edit().remove("verrou").apply();
    }

    private static SharedPreferences reglages(Context c) {
        return c.getSharedPreferences("reglages", Context.MODE_PRIVATE);
    }

    /** À la fin : l'exercice en cours, à arrêter là-bas. */
    static void montrer(Activity a) {
        String message = "Arrête aussi la natation";
        if (lancer(a, new Intent(ACTION + "VIEW_EXERCISE_ONGOING").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP))) Toast.makeText(a, message, Toast.LENGTH_LONG).show();
        else ouvrir(a, message);
    }

    static void ouvrir(Activity a, String message) {
        Intent i = accueil(a);
        if (i == null) return;
        Toast.makeText(a, message, Toast.LENGTH_LONG).show();
        a.startActivity(i);
    }

    /**
     * Toujours dans la pile de Samsung, et jamais deux écrans d'exercice : à l'arrêt, il ne ferme que le dernier créé.
     * Dans notre pile, l'autre restait dans ESWIM, noir, à charger sans fin, dès qu'on avait rouvert Samsung depuis le cadran.
     */
    private static boolean lancer(Activity a, Intent i) {
        try {
            a.startActivity(i.setPackage(APPLI).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    private static Intent accueil(Context c) {
        return c.getPackageManager().getLaunchIntentForPackage(APPLI);
    }

    private SamsungHealth() {}
}
