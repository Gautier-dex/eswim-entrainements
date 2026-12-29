package dev.pages.eswim.essai;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Une séance du site, déjà déroulée en étapes (src/derouler.ts) : les favoris reçus du téléphone, ou quelques exemples. */
final class Seance {
    static final class Part { String dist, titre, nage; }

    static final class Etape {
        int bloc, tour, tours, fois, m, repos, apres;
        /** les mètres à afficher : « 100 », « 12,5 » */
        String dist, nage, titre, consigne;
        Part[] parts;
    }

    static final class Ligne { int niveau; String texte; }

    static final class Bloc { String titre; int m; Ligne[] lignes; }

    String id, titre, duree, materiel;
    int m;
    String[] nages;
    int[] parts;
    Bloc[] blocs;
    Etape[] etapes;
    /** change quand la séance change : un avancement gardé pour l'ancienne ne vaut plus rien */
    int marque;

    private static List<Seance> toutes;
    /** combien de séances reçues ont été enlevées de la montre */
    private static int enlevees;

    static synchronized List<Seance> toutes(Context c) {
        if (toutes != null) return toutes;
        JSONArray a = Liaison.recues(c);
        try {
            if (a == null) a = new JSONArray(Liaison.texte(c.getAssets().open("seances.json")));
        } catch (IOException | JSONException e) {
            throw new IllegalStateException(e);
        }
        List<Seance> res = new ArrayList<>();
        Set<String> sans = sans(c), vues = new HashSet<>();
        for (int i = 0; i < a.length(); i++) {
            try {
                Seance s = lire(a.getJSONObject(i));
                if (sans.contains(s.id)) vues.add(s.id);
                else res.add(s);
            } catch (JSONException e) {
                Log.w("ESWIM", "séance illisible, laissée de côté", e);
            }
        }
        // retirée aussi des favoris du téléphone : si elle y revient un jour, elle reviendra ici
        if (sans.size() > vues.size()) noter(c, vues);
        enlevees = vues.size();
        return toutes = res;
    }

    // ---------- Celles enlevées de la montre : elles restent dans les favoris du téléphone ----------

    static int enlevees(Context c) {
        toutes(c);
        return enlevees;
    }

    static void enlever(Context c, Set<String> ids) {
        Set<String> sans = sans(c);
        sans.addAll(ids);
        noter(c, sans);
        relire();
    }

    static void remettre(Context c) {
        noter(c, new HashSet<>());
        relire();
    }

    private static Set<String> sans(Context c) {
        return new HashSet<>(c.getSharedPreferences("enlevees", Context.MODE_PRIVATE).getStringSet("ids", new HashSet<>()));
    }

    private static void noter(Context c, Set<String> ids) {
        c.getSharedPreferences("enlevees", Context.MODE_PRIVATE).edit().putStringSet("ids", ids).apply();
    }

    static Seance trouver(Context c, String id) {
        for (Seance s : toutes(c)) if (s.id.equals(id)) return s;
        return null;
    }

    /** De nouveaux favoris sont arrivés. */
    static synchronized void relire() {
        toutes = null;
    }

    /** Où l'on s'est arrêté dans cette séance, ou rien. */
    String avance(Context c) {
        SharedPreferences g = c.getSharedPreferences("avance", Context.MODE_PRIVATE);
        return g.getInt(id + ":e", 0) == marque ? g.getString(id, null) : null;
    }

    /** « 100 », « 1 200 », « 12,5 » */
    private static String dist(double m) {
        return m == Math.rint(m) ? Dessin.nombre((int) m) : String.valueOf(m).replace('.', ',');
    }

    private static Seance lire(JSONObject o) throws JSONException {
        Seance s = new Seance();
        s.id = o.getString("id");
        s.titre = o.getString("titre");
        s.duree = o.getString("duree");
        s.materiel = o.getString("materiel");
        s.m = o.getInt("m");
        JSONArray n = o.getJSONArray("nages");
        s.nages = new String[n.length()];
        s.parts = new int[n.length()];
        for (int i = 0; i < n.length(); i++) {
            s.nages[i] = n.getJSONArray(i).getString(0);
            s.parts[i] = n.getJSONArray(i).getInt(1);
        }
        JSONArray b = o.getJSONArray("blocs");
        s.blocs = new Bloc[b.length()];
        for (int i = 0; i < b.length(); i++) {
            JSONObject x = b.getJSONObject(i);
            Bloc q = s.blocs[i] = new Bloc();
            q.titre = x.getString("titre");
            q.m = x.getInt("m");
            JSONArray l = x.getJSONArray("lignes");
            q.lignes = new Ligne[l.length()];
            for (int j = 0; j < l.length(); j++) {
                Ligne y = q.lignes[j] = new Ligne();
                y.niveau = l.getJSONObject(j).getInt("n");
                y.texte = l.getJSONObject(j).getString("t");
            }
        }
        JSONArray e = o.getJSONArray("etapes");
        s.marque = e.toString().hashCode();
        s.etapes = new Etape[e.length()];
        double nages = 0;
        int comptes = 0;
        for (int i = 0; i < e.length(); i++) {
            JSONObject x = e.getJSONObject(i);
            Etape q = s.etapes[i] = new Etape();
            q.bloc = x.getInt("bloc");
            q.tour = x.getInt("tour");
            q.tours = x.getInt("tours");
            q.fois = x.getInt("fois");
            // deux fois 12,5 m se comptent 12 puis 13 : le total reste juste
            double m = x.getDouble("m");
            nages += m * q.fois;
            q.m = q.fois > 1 ? (int) m : (int) Math.floor(nages) - comptes;
            comptes += q.m * q.fois;
            q.dist = dist(m);
            q.repos = x.getInt("repos");
            q.apres = x.optInt("apres", q.repos);
            q.nage = x.getString("nage");
            q.titre = x.getString("titre");
            q.consigne = x.getString("consigne");
            JSONArray p = x.getJSONArray("parts");
            q.parts = new Part[p.length()];
            for (int j = 0; j < p.length(); j++) {
                Part y = q.parts[j] = new Part();
                y.dist = dist(p.getJSONObject(j).getDouble("m"));
                y.titre = p.getJSONObject(j).getString("titre");
                y.nage = p.getJSONObject(j).getString("nage");
            }
        }
        return s;
    }
}
