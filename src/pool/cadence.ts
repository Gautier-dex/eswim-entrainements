/**
 * Règle la finesse du dessin sur ce que l'appareil sait faire. On note l'écart entre deux images : si, sur une
 * fenêtre de 2 s, l'écart médian dépasse 20 ms (moins de 50 images par seconde), on dessine moins finement.
 * La médiane ignore les à-coups ponctuels (un filtre qui redessine la liste, un défilement) ; on laisse passer un
 * moment après chaque reprise (démarrage, retour sur l'onglet, redimensionnement), où des images lentes sont normales.
 *
 * Un appareil occupé un instant ne doit pas rester bridé : quand tout va bien et que dessiner coûte peu, on retente
 * le niveau du dessus. S'il ne tient pas, on redescend et on attend trois fois plus longtemps avant de réessayer.
 */
export class Cadence {
  /** 0 : la meilleure qualité ; `dernier` : la plus légère. */
  niveau = 0;
  private ecarts: number[] = [];
  private travaux: number[] = [];
  private debut = 0;
  private change = 0; // l'heure du dernier changement de niveau
  private patience = 12000; // ms sans accroc avant de retenter mieux
  private monte = false; // le dernier changement était une montée

  private readonly dernier: number;
  private readonly seuil: number;
  private readonly fenetre: number;

  constructor(dernier: number, seuil = 20, fenetre = 2000) {
    this.dernier = dernier;
    this.seuil = seuil;
    this.fenetre = fenetre;
  }

  /** Recommence la mesure après `repit` ms (sans raccourcir un répit déjà donné). */
  reprendre(now: number, repit = 1000) {
    this.ecarts.length = this.travaux.length = 0;
    this.debut = Math.max(this.debut, now + repit);
  }

  /**
   * Note une image dessinée à `now`, `ecart` ms après la précédente, en `travail` ms de calcul ; `voulu` : l'écart
   * qu'on s'impose à ce niveau (0 : au rythme de l'écran). Vrai quand le niveau vient de changer.
   */
  noter(now: number, ecart: number, travail: number, voulu = 0): boolean {
    if (now < this.debut) return false;
    this.ecarts.push(ecart);
    this.travaux.push(travail);
    if (now - this.debut < this.fenetre) return false;
    const ecartMedian = mediane(this.ecarts), travailMedian = mediane(this.travaux);
    this.debut = now;
    this.ecarts.length = this.travaux.length = 0;
    if (ecartMedian > Math.max(this.seuil, voulu * 1.25)) {
      if (this.niveau >= this.dernier) return false;
      if (this.monte) this.patience *= 3;
      return this.passer(this.niveau + 1, now, false);
    }
    if (this.niveau > 0 && travailMedian < 8 && now - this.change > this.patience) return this.passer(this.niveau - 1, now, true);
    // le niveau retenté a tenu : une prochaine baisse aura une autre cause
    if (now - this.change > 8000) this.monte = false;
    return false;
  }

  private passer(niveau: number, now: number, monte: boolean) {
    this.niveau = niveau;
    this.change = now;
    this.monte = monte;
    this.reprendre(now);
    return true;
  }
}

const mediane = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
