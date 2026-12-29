package dev.pages.eswim.essai;

/** Le temps, l'allure et le cœur d'une séance. Sans Android, pour se vérifier sur le PC : l'heure `t` (ms) vient d'ailleurs. */
final class Mesures {
    /** temps déjà nagé avant cette ouverture */
    private final long avant;
    private final long debut;
    /** pauses finies, et début de celle en cours (-1 : pas de pause) */
    private long arrets, arret = -1;
    /** départ de la répétition en cours, au temps nagé */
    private long depart;
    /** secondes aux 100 m de la dernière répétition, 0 tant qu'on ne sait pas */
    int allure;

    int coeur, coeurMax;
    private long coeurSomme, coeurQuand = Long.MIN_VALUE / 2;
    private int coeurNombre;

    Mesures(long avant, long t) {
        this.avant = avant;
        debut = t;
        depart = avant;
    }

    /** Le temps de la séance, pauses retirées. Le repos se compte dessus aussi : une pause l'arrête. */
    long temps(long t) {
        return avant + (arret >= 0 ? arret : t) - debut - arrets;
    }

    boolean enPause() {
        return arret >= 0;
    }

    void pause(long t) {
        if (arret < 0) arret = t;
    }

    void reprendre(long t) {
        if (arret < 0) return;
        arrets += t - arret;
        arret = -1;
    }

    void partir(long t) {
        depart = temps(t);
    }

    /** Au mur, `m` mètres plus loin. Plus vite que 35 s aux 100 m, c'est un appui par erreur. */
    void arriver(int m, long t) {
        long ms = temps(t) - depart;
        if (m > 0 && ms >= 350L * m) allure = (int) Math.round(ms / 10.0 / m);
        partir(t);
    }

    void battre(int bpm, long t) {
        coeur = bpm;
        coeurQuand = t;
        if (bpm <= 0) return;
        if (enPause()) return;
        coeurMax = Math.max(coeurMax, bpm);
        coeurSomme += bpm;
        coeurNombre++;
    }

    /** Le capteur ne parle que si le chiffre change. S'il se tait longtemps ou perd le poignet, mieux vaut rien qu'un vieux chiffre. */
    boolean coeurFrais(long t) {
        return coeur > 0 && t - coeurQuand < 30_000;
    }

    int coeurMoyen() {
        return coeurNombre == 0 ? 0 : (int) Math.round((double) coeurSomme / coeurNombre);
    }

    String garder() {
        return coeurSomme + "," + coeurNombre + "," + coeurMax;
    }

    void retrouver(String g) {
        if (g == null) return;
        String[] x = g.split(",");
        coeurSomme = Long.parseLong(x[0]);
        coeurNombre = Integer.parseInt(x[1]);
        coeurMax = Integer.parseInt(x[2]);
    }
}
