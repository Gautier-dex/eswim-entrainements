package dev.pages.eswim.essai;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.AtomicFile;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * La liaison avec le site : la montre demande un code, on le tape une fois dans ses favoris sur le téléphone, puis les
 * favoris arrivent seuls, à l'ouverture de l'appli et toutes les trois heures. L'autre bout : functions/_lib/montres.ts.
 */
final class Liaison {
    /** Le site a répondu, mais non : le message est à montrer tel quel. */
    static final class Refus extends IOException {
        private static final long serialVersionUID = 1;

        Refus(String message) {
            super(message);
        }
    }

    static final class Etat { boolean reliee, attend, neuf; }

    static final class Code { String code; int secondes; }

    /** Un seul fil : jamais deux demandes en même temps. */
    static final ExecutorService FIL = Executors.newSingleThreadExecutor();
    private static final int TACHE = 1;
    private static final long TROIS_HEURES = 3 * 3600_000L;

    private static SharedPreferences notes(Context c) {
        return c.getSharedPreferences("liaison", Context.MODE_PRIVATE);
    }

    private static File fichier(Context c) {
        return new File(c.getFilesDir(), "favoris.json");
    }

    static boolean reliee(Context c) {
        return notes(c).getBoolean("reliee", false);
    }

    /** La dernière fois que le site a confirmé que tout est à jour. */
    static long quand(Context c) {
        return notes(c).getLong("quand", 0);
    }

    /** Les favoris reçus, ou rien si la montre n'en a jamais eu. */
    static JSONArray recues(Context c) {
        if (!fichier(c).exists()) return null;
        try {
            return new JSONArray(texte(new AtomicFile(fichier(c)).openRead()));
        } catch (IOException | JSONException e) {
            Log.w("ESWIM", "favoris illisibles", e);
            return null;
        }
    }

    // ---------- Les demandes au site (jamais sur le fil de l'écran) ----------

    static Code code(Context c) throws IOException {
        JSONObject r = appeler("POST", "", notes(c).getString("jeton", null));
        try {
            Code k = new Code();
            k.code = r.getString("code");
            k.secondes = r.getInt("secondes");
            notes(c).edit().putString("jeton", r.getString("jeton")).apply();
            return k;
        } catch (JSONException e) {
            throw new Refus(PAS_COMPRIS);
        }
    }

    /** Demande s'il y a du neuf et le range. */
    static Etat demander(Context c) throws IOException {
        Etat e = new Etat();
        SharedPreferences n = notes(c);
        String jeton = n.getString("jeton", null);
        if (jeton == null) return e;
        boolean avant = n.getBoolean("reliee", false);
        JSONObject r = appeler("GET", "?version=" + (fichier(c).exists() ? n.getLong("version", 0) : 0), jeton);
        SharedPreferences.Editor note = n.edit();
        try {
            if (r == null) note.remove("jeton"); // le site ne connaît plus cette montre : elle garde ses séances
            else {
                e.reliee = r.getBoolean("reliee");
                e.attend = r.getBoolean("attend");
                if (r.has("seances")) {
                    garder(c, r.getJSONArray("seances").toString());
                    note.putLong("version", r.getLong("version"));
                    Seance.relire();
                    e.neuf = true;
                }
            }
        } catch (JSONException x) {
            throw new Refus(PAS_COMPRIS);
        }
        if (e.reliee) note.putLong("quand", System.currentTimeMillis());
        note.putBoolean("reliee", e.reliee).apply();
        e.neuf |= avant != e.reliee;
        programmer(c, e.reliee);
        return e;
    }

    /** À l'ouverture de l'appli. `suite` n'est appelée, sur le fil de l'écran, que s'il y a du neuf. */
    static void rafraichir(Context c, Runnable suite) {
        Context a = c.getApplicationContext();
        enFond(() -> demander(a), e -> {
            if (e.neuf) suite.run();
        }, x -> Log.i("ESWIM", "favoris pas demandés : " + x));
    }

    interface Demande<T> { T faire() throws IOException; }

    static <T> void enFond(Demande<T> demande, Consumer<T> bien, Consumer<IOException> mal) {
        Handler ecran = new Handler(Looper.getMainLooper());
        FIL.execute(() -> {
            try {
                T r = demande.faire();
                ecran.post(() -> bien.accept(r));
            } catch (IOException e) {
                ecran.post(() -> mal.accept(e));
            }
        });
    }

    private static void garder(Context c, String t) throws IOException {
        AtomicFile f = new AtomicFile(fichier(c));
        FileOutputStream s = f.startWrite();
        try {
            s.write(t.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(s);
        } catch (IOException e) {
            f.failWrite(s);
            throw e;
        }
    }

    private static void programmer(Context c, boolean oui) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (!oui) j.cancel(TACHE);
        else if (j.getPendingJob(TACHE) == null)
            j.schedule(new JobInfo.Builder(TACHE, new ComponentName(c, MiseAJour.class)).setPeriodic(TROIS_HEURES).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    private static final String PAS_COMPRIS = "Le site n'a pas pu répondre. Réessaie plus tard.";

    /** Rend la réponse, ou rien si le site ne connaît pas cette montre. */
    private static JSONObject appeler(String methode, String suite, String jeton) throws IOException {
        HttpURLConnection h = (HttpURLConnection) URI.create(Adresse.SITE + "/api/montre" + suite).toURL().openConnection();
        try {
            h.setRequestMethod(methode);
            h.setConnectTimeout(10_000);
            h.setReadTimeout(15_000);
            h.setUseCaches(false);
            if (jeton != null) h.setRequestProperty("Authorization", "Bearer " + jeton);
            int statut = h.getResponseCode();
            InputStream f = statut < 400 ? h.getInputStream() : h.getErrorStream();
            JSONObject r;
            try {
                r = new JSONObject(f == null ? "" : texte(f));
            } catch (JSONException e) { // une page web à la place : site en panne, ou Wi-Fi qui demande de se connecter
                throw new Refus(PAS_COMPRIS);
            }
            if (statut == 404 && r.has("erreur")) return null;
            if (statut >= 400) throw new Refus(r.optString("erreur", PAS_COMPRIS));
            return r;
        } finally {
            h.disconnect();
        }
    }

    static String texte(InputStream f) throws IOException {
        try (InputStream g = f) {
            ByteArrayOutputStream s = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = g.read(b)) > 0; ) s.write(b, 0, n);
            return new String(s.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private Liaison() {}
}
