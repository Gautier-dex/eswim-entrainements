export interface Ligne {
  niveau: number;
  texte: string;
  /** Mètres saisis à la main par un entraîneur, quand le calcul automatique ne les trouve pas dans le texte. */
  metres?: number;
}

export interface Bloc {
  titre: string;
  volume: string;
  repetitions?: number;
  lignes: Ligne[];
}

export interface Seance {
  id: string;
  numero: number;
  titre: string;
  niveau: string;
  niveauIndex: number;
  niveauSlug: string;
  /** Difficulté choisie par un entraîneur (0 débutant, 1 intermédiaire, 2 confirmé). Absente : calculée, voir `difficulteParDefaut`. */
  difficulte?: number;
  tranche: string;
  distance: number;
  notes: string[];
  materielTexte?: string;
  blocs: Bloc[];
  objectifs: string[];
  materiel: string[];
  nages: Record<string, number>;
  nagePrincipale: string;
  /** Séance reprise d'ailleurs : l'auteur et le lien. Sans `site`, c'est une publication Instagram. */
  source?: { compte: string; url: string; site?: string };
  /** Écrite par un nageur et acceptée par un entraîneur ; `par` : le prénom ou pseudo qu'il a voulu afficher. */
  proposee?: { par?: string };
}

/** Une version raccourcie d'une séance (vers 2 000 m ou vers 1 000 m) : elle remplace ces champs de l'originale. */
export interface VersionSeance {
  /** Seulement quand le titre de l'originale n'est plus vrai (« 20 × 50 » devenu 12 × 50). */
  titre?: string;
  distance: number;
  notes: string[];
  blocs: Bloc[];
  materiel: string[];
  /** Le matériel écrit par un entraîneur, s'il l'a précisé. */
  materielTexte?: string;
  nages: Record<string, number>;
}

/** `public/data/versions.json` : pour chaque id de séance, ses versions courtes. */
export type Versions = Record<string, { "2000"?: VersionSeance; "1000"?: VersionSeance }>;
