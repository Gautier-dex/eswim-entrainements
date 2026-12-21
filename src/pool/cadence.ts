/**
 * Sur un téléphone modeste, l'eau ne doit pas faire ramer la page. On note l'écart entre deux images : si,
 * sur une fenêtre de 2 s, l'écart médian dépasse 24 ms (moins de ~40 images par seconde), il faut dessiner
 * moins finement. La médiane ignore les à-coups ponctuels (un filtre qui redessine la liste, un défilement) ;
 * on laisse passer une seconde après chaque reprise (démarrage, retour sur l'onglet, redimensionnement), où
 * des images plus lentes sont normales. On ne remonte jamais, pour éviter les va-et-vient.
 */
export class Cadence {
  /** 0 : la meilleure qualité ; `dernier` : la plus légère. */
  niveau = 0;
  private ecarts: number[] = [];
  private debut = 0;

  private readonly dernier: number;
  private readonly seuil: number;
  private readonly fenetre: number;

  constructor(dernier: number, seuil = 24, fenetre = 2000) {
    this.dernier = dernier;
    this.seuil = seuil;
    this.fenetre = fenetre;
  }

  /** Recommence la mesure à partir de `now` (+ 1 s de répit). */
  reprendre(now: number) {
    this.ecarts.length = 0;
    this.debut = now + 1000;
  }

  /** Note une image dessinée à `now`, `ecart` ms après la précédente. Vrai quand le niveau vient de baisser. */
  noter(now: number, ecart: number): boolean {
    if (this.niveau >= this.dernier || now < this.debut) return false;
    this.ecarts.push(ecart);
    if (now - this.debut < this.fenetre) return false;
    const tries = [...this.ecarts].sort((a, b) => a - b);
    const mediane = tries[tries.length >> 1];
    this.reprendre(now);
    if (mediane <= this.seuil) return false;
    this.niveau++;
    return true;
  }
}
