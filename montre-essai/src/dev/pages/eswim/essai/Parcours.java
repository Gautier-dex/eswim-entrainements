package dev.pages.eswim.essai;

import java.util.ArrayDeque;

/** Où en est le nageur : l'étape, la répétition, nage ou repos. Sans Android, pour se vérifier sur le PC. */
final class Parcours {
    static final int NAGE = 0, REPOS = 1, FIN = 2;

    /** Pour chaque étape : répétitions, mètres d'une répétition, secondes de repos entre elles, puis après la dernière. */
    private final int[] fois, metres, repos, apres;
    int etape, rep, phase = NAGE;
    /** mètres vraiment nagés : une série passée n'en compte pas */
    int nages;
    /** durée du repos en cours, en secondes */
    int dureeRepos;
    private final ArrayDeque<int[]> avant = new ArrayDeque<>();

    Parcours(int[] fois, int[] metres, int[] repos, int[] apres) {
        this.fois = fois;
        this.metres = metres;
        this.repos = repos;
        this.apres = apres;
    }

    /** Au mur : la répétition est nagée. */
    void fait() {
        if (phase != NAGE) return;
        retenir();
        nages += metres[etape];
        int r = rep + 1 < fois[etape] ? repos[etape] : apres[etape];
        if (rep + 1 < fois[etape]) rep++;
        else {
            rep = 0;
            etape++;
        }
        arriver(r);
    }

    /** Le repos est fini, ou le nageur repart plus tôt. */
    void partir() {
        if (phase == REPOS) phase = NAGE;
    }

    /** Laisse la série en cours et va à la suivante. */
    void passer() {
        if (phase == FIN) return;
        retenir();
        rep = 0;
        etape++;
        arriver(0);
    }

    /** Annule le dernier « Fait » ou la dernière série passée. */
    boolean revenir() {
        int[] a = avant.poll();
        if (a == null) return false;
        etape = a[0];
        rep = a[1];
        nages = a[2];
        phase = NAGE;
        return true;
    }

    boolean peutRevenir() {
        return !avant.isEmpty();
    }

    private void retenir() {
        avant.push(new int[] {etape, rep, nages});
    }

    private void arriver(int r) {
        if (etape >= fois.length) phase = FIN;
        else {
            phase = r > 0 ? REPOS : NAGE;
            dureeRepos = r;
        }
    }

    /** Mètres de la séance derrière soi, séries passées comprises : la place sur la ligne d'eau. */
    int position() {
        int p = 0;
        for (int i = 0; i < etape && i < fois.length; i++) p += fois[i] * metres[i];
        return etape < fois.length ? p + rep * metres[etape] : p;
    }

    boolean derniere() {
        return etape == fois.length - 1 && rep == fois[etape] - 1;
    }

    String garder() {
        return etape + "," + rep + "," + nages;
    }

    void reprendre(String g) {
        if (g == null) return;
        String[] x = g.split(",");
        int e = Integer.parseInt(x[0]), r = Integer.parseInt(x[1]);
        if (e >= fois.length || r >= fois[e]) return;
        etape = e;
        rep = r;
        nages = Integer.parseInt(x[2]);
    }
}
