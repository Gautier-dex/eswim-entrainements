package dev.pages.eswim.essai;

/** Reconnaît deux tapes rapprochées sur le boîtier : deux chocs courts, pas un mouvement de bras, qui pousse plus longtemps. */
final class DoubleTape {
    private static final float SEUIL = 25f; // m/s², sans la pesanteur
    private static final long CHOC_MAX = 80, REBOND = 100, ECART_MAX = 600; // ms

    private boolean fort;
    private long debut, derniere = -ECART_MAX;

    /** À chaque mesure du capteur ; vrai quand la deuxième tape vient de finir. */
    boolean mesure(long ms, float force) {
        if (force >= SEUIL) {
            if (!fort) debut = ms;
            fort = true;
            return false;
        }
        if (!fort) return false;
        fort = false;
        if (ms - debut > CHOC_MAX) { // une poussée : elle efface aussi la tape d'avant
            derniere = ms - ECART_MAX;
            return false;
        }
        long ecart = debut - derniere;
        if (ecart < REBOND) return false; // le boîtier vibre encore du même choc
        boolean double_ = ecart < ECART_MAX;
        derniere = double_ ? ms - ECART_MAX : ms;
        return double_;
    }
}
