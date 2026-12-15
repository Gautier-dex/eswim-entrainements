export interface Ligne {
  niveau: number;
  texte: string;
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
  tranche: string;
  distance: number;
  notes: string[];
  materielTexte?: string;
  blocs: Bloc[];
  objectifs: string[];
  materiel: string[];
  nages: Record<string, number>;
  nagePrincipale: string;
  /** Séance reprise d'une publication Instagram : le compte et le lien vers la publication. */
  source?: { compte: string; url: string };
}
