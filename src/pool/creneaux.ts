// Les lignes réservées. De temps en temps, une ligne d'eau est à un groupe : ses flotteurs et son plot prennent les
// couleurs du club, les autres nageurs en sortent, et tout un groupe arrive avec son coach.
//
//   - club : l'entraînement d'ESWIM. Six nageurs en bonnet du club plongent l'un après l'autre, enchaînent des séries
//     en file, se reposent ensemble au mur pendant que le coach annonce la suite, crient leur nom, et sortent.
//   - invites : la même chose pour un club inventé (les Canards, les Flamants, les Manchots, les Grenouilles).
//   - ecole : les Petits Requins, l'école de natation. Ils sautent en boule, puis battent des pieds sur une planche.
//   - aquagym : le cours, en bonnets à fleurs, avec une prof qui danse au bord et de la musique.
//   - relais : ESWIM contre un club invité, dans deux lignes voisines.
//
// Ici on décide ce que chacun fait et quand ; c'est le bassin (swimmers.ts) qui fait nager, sauter, sortir, et le chef
// d'orchestre (evenements.ts) qui choisit le moment. Un créneau occupe un côté du bassin, là où l'eau se voit.
//
// Repères : les places au mur sont en longueurs de nageur (S) depuis le bord, et en largeurs de ligne depuis son
// milieu, positives du côté où l'on repart (on nage à droite).

import { CLUBS, Ecriteau, INVITES, PLANCHES_ESWIM, TENUES, note, type Club, type IdClub, type Outil } from "./clubs";
import { Entraineur, type PasGym } from "./entraineurs";
import { RELAIS, REPLIQUES, type Repliques } from "./phrases";
import { pxm, xEau, xPlage, yLigne, type Cote } from "./plage";
import { angle, clamp, clamp01, lisse, pick, rand, rgb, type Scene } from "./scene";
import type { Groupe, Membre, Nage, Nageur } from "./swimmers";
import { bi } from "../langue";

export const CRENEAUX = ["club", "ecole", "aquagym", "invites", "relais"] as const;
export type SorteCreneau = (typeof CRENEAUX)[number];

/** Ce que le bassin prête à un créneau. */
export interface HoteCreneau {
  scene(): Scene;
  nageurs(): readonly Nageur[];
  couvert(cote: Cote, y: number): boolean; // un parasol, un palmier… cacherait quelqu'un debout ici
  encombre(cote: Cote, lane: number): boolean; // un château de sable, un cadeau… est posé au bout de cette ligne
  /** La ligne prend les couleurs du club et se vide ; vite : elle est vide tout de suite. */
  reserver(lane: number, club: Club, vite: boolean): void;
  liberer(lane: number): void;
  /** Combien de nageurs ordinaires y sont encore. */
  occupants(lane: number): number;
  membre(groupe: Groupe, lane: number, cote: Cote, rang: number, o: Membre): Nageur;
  installer(groupe: Groupe, lane: number, dir: 1 | -1, x: number, o: Membre): Nageur;
  monterAuPlot(n: Nageur): void;
  sauter(n: Nageur): void;
  pousser(n: Nageur): void;
  sortir(n: Nageur): void;
  renvoyer(n: Nageur): void;
}

/** Ce que lui prête le chef d'orchestre, qui connaît la page. */
export interface Vue {
  /** L'eau se voit-elle là, entre les cartes ? */
  voit(x: number, y: number): boolean;
  /** La bulle d'un entraîneur se lirait-elle ici ? Règle aussi sa largeur. */
  lisible(cote: Cote, y: number): boolean;
}

interface Serie {
  /** Sur l'écriteau, du plus long au plus court. */
  texte: string[];
  annonce: string;
  nages: Nage[];
  duree: number; // s par longueur
  outil: Outil | null;
}

const ECHAUFFEMENT: Serie = { texte: [bi("Échauffement", "Warm-up")], annonce: "", nages: ["crawl"], duree: 15, outil: null };
const SERIES: Serie[] = [
  { texte: [bi("Jambes, avec planche", "Kick, with a board"), bi("Planche", "Kickboard")], annonce: bi("On prend les planches. Que les jambes !", "Grab the kickboards. Legs only!"), nages: ["crawl"], duree: 18.5, outil: "planche" },
  { texte: [bi("Bras, avec pull-buoy", "Pull, with a buoy"), bi("Pull-buoy", "Pull buoy")], annonce: bi("Pull-buoy entre les cuisses, et on tire !", "Pull buoy between the thighs, and pull!"), nages: ["crawl"], duree: 14.5, outil: "pull" },
  { texte: [bi("Ondulations, avec palmes", "Dolphin kick, with fins"), bi("Palmes", "Fins")], annonce: bi("On met les palmes, et ça ondule !", "Fins on, and dolphin kick!"), nages: ["papillon"], duree: 11.5, outil: "palmes" },
  { texte: [bi("Plaquettes, amplitude", "Paddles, long strokes"), bi("Plaquettes", "Paddles")], annonce: bi("Plaquettes ! Moins de coups de bras, plus de glisse.", "Paddles! Fewer strokes, more glide."), nages: ["crawl"], duree: 14, outil: "plaquettes" },
  { texte: [bi("Dos, amplitude", "Back, long strokes"), bi("Dos", "Back")], annonce: bi("Du dos. On regarde le plafond, on compte les drapeaux.", "Backstroke. Eyes on the ceiling, count the flags."), nages: ["dos"], duree: 15.5, outil: null },
  { texte: [bi("Brasse, coulées longues", "Breast, long glides"), bi("Brasse", "Breast")], annonce: bi("En brasse, et on laisse glisser.", "Breaststroke, and let it glide."), nages: ["brasse"], duree: 17, outil: null },
  { texte: [bi("Papillon, puis dos", "Fly, then back"), bi("4 nages", "IM")], annonce: bi("Un papillon, un dos. Et on garde le sourire !", "One fly, one back. And keep smiling!"), nages: ["papillon", "dos"], duree: 14, outil: null },
  { texte: [bi("Sprint !", "Sprint!")], annonce: bi("!Cinquante à fond ! Je veux de l'écume !", "!Fifty all out! I want to see foam!"), nages: ["crawl"], duree: 10.5, outil: null },
];
const SERIE_ECOLE: Serie = {
  texte: [bi("École de natation", "Swim school"), bi("École", "School")], annonce: bi("On prend sa planche, et on bat des pieds !", "Grab your board, and kick those feet!"), nages: ["crawl"], duree: 19, outil: "planche",
};

const PAS: PasGym[] = ["bras", "ciseaux", "twist", "cote", "halteres", "tour"];
const DIT_PAS: Record<PasGym, string[]> = {
  bras: [bi("!Les bras, plus haut !", "!Arms, higher!"), bi("!On attrape le plafond !", "!Reach for the ceiling!")],
  ciseaux: [bi("!On ouvre, on ferme !", "!Open, close!"), bi("!Et on croise, et on ouvre !", "!And cross, and open!")],
  twist: [bi("!Et on twiste !", "!And twist!"), bi("!Les hanches ! Les hanches !", "!Hips! Hips!")],
  cote: [bi("!À gauche ! À droite !", "!Left! Right!"), bi("!Tous ensemble, on chasse !", "!All together, side step!")],
  halteres: [bi("!On pousse, un, deux !", "!Push, one, two!"), bi("!Un bras ! L'autre bras !", "!One arm! Other arm!")],
  tour: [bi("!Et on tourne !", "!And turn!"), bi("!Un tour complet, sans se cogner !", "!All the way around, no bumping!")],
};
const TEMPS = 1.05; // s pour un mouvement du cours
const REPETE = 7; // fois de suite

// les places au mur, dans l'ordre où l'on arrive : profondeur (S), côté (largeurs de ligne)
const PLACES: [number, number][] = [[0.34, 0.27], [0.34, 0], [0.34, -0.27], [0.84, -0.27], [0.84, -0.02], [1.34, -0.27]];
const PLACE_SORTIE: [number, number] = [0.34, -0.272]; // à côté du plot, là où il n'y a pas de matériel
// le cours d'aquagym : ceux du fond d'abord, pour qu'on ne saute sur personne
const COURS: [number, number][] = [[2.05, 0.2], [2.05, -0.22], [1.4, 0.2], [1.4, -0.22], [0.75, 0.2], [0.75, -0.22]];
// les petits qui ont sauté jouent un peu plus loin en attendant les autres
const RONDE: [number, number][] = [[2.25, 0.02], [1.95, 0.26], [1.95, -0.24], [1.55, 0.14], [1.5, -0.16]];

const FLEURIS = ["#7c3aed", "#db2777", "#0e7490", "#c2410c", "#15803d", "#be123c"];
const BONNETS_GYM = ["#ff8fb8", "#8fd8ff", "#ffe06b", "#c9a8ff", "#9be8c0", "#ffb08a"];

/** Une ligne et son groupe. */
class Equipe implements Groupe {
  profondeur = PLACES[0][0];
  membres: Nageur[] = [];
  file: Nageur[] = []; // ceux qui attendent sur la plage, le premier est derrière le plot
  places: Nageur[] = []; // ceux qui se reposent au mur, dans l'ordre des départs
  touches = 0; // relais : combien ont fini
  devant: Nageur | null = null; // celui qui est sur le plot, ou au bord
  dernier = -9; // l'heure du dernier plongeon
  haut: boolean; // la file vient du haut de l'écran
  ecriteau: Ecriteau;
  vue = 0; // la place de l'écriteau, en px (voir largeurVue)
  revoir = 0;

  constructor(
    private c: Creneau,
    readonly club: Club,
    readonly lane: number,
  ) {
    this.haut = yLigne(c.h.scene().g, lane) < c.h.scene().g.height / 2;
    this.ecriteau = new Ecriteau(club);
  }

  /** Un point de la ligne : profondeur (S) et côté (largeurs de ligne, positif du côté où l'on repart). */
  point([d, l]: [number, number]): [number, number] {
    const { g, S } = this.c.h.scene(), cote = this.c.cote;
    return [xEau(g, cote) - cote * d * S, yLigne(g, this.lane) - cote * l * g.laneH];
  }

  poser(n: Nageur) {
    this.places.push(n);
    this.ranger();
  }

  ranger() {
    this.places.forEach((n, i) => (n.but = this.point(PLACES[Math.min(i, PLACES.length - 1)])));
    this.profondeur = PLACES[Math.min(this.places.length, PLACES.length - 1)][0];
  }

  peutPlonger(n: Nageur) {
    return this.c.peutPlonger(this, n);
  }

  touche() {
    this.touches++;
  }

  /** La file avance d'un rang. */
  avancer() {
    const { g, S } = this.c.h.scene(), sens = this.haut ? 1 : -1;
    this.file.forEach((n, i) => {
      n.etat = "marche";
      n.apres = "attendre";
      n.chemin = [[n.x, yLigne(g, this.lane) - sens * i * 0.46 * S]];
    });
  }
}

interface Note {
  x: number;
  y: number;
  vie: number;
  max: number;
  double: boolean;
  couleur: string;
  h: number;
}

type Phase = "libere" | "entree" | "nage" | "repos" | "depart" | "cours" | "course" | "bravo" | "sortie" | "fin";

export class Creneau {
  fini = false;
  equipes: Equipe[];
  coach: Entraineur | null = null;
  private phase: Phase = "libere";
  private t = 0; // s dans cette phase
  private heure = 0; // s depuis le début
  private series: Serie[] = [];
  private iSerie = 0;
  private repliques: Repliques;
  private dites = new Set<string>();
  private silence = 0; // s avant que le coach puisse reparler
  private pret: Nageur | null = null; // il s'est tourné vers le large, il va partir
  private tPret = 0;
  private pousse: Nageur | null = null; // il vient de partir
  private repris = 9; // s depuis le dernier départ, ou la dernière sortie
  private cri = -1; // s depuis que le groupe crie
  private annonce = false;
  private alpha = 0;
  private notes: Note[] = [];
  private ordrePas: PasGym[] = [];
  private pasDit = -1;
  private gagnant: Equipe | null = null;

  constructor(
    readonly sorte: SorteCreneau,
    readonly h: HoteCreneau,
    private vue: Vue,
    readonly cote: Cote,
    lane: number,
    combien: number,
    parle: boolean,
    vite: boolean,
    invite: IdClub,
  ) {
    const club: IdClub = sorte === "ecole" ? "requins" : sorte === "aquagym" ? "aquagym" : sorte === "invites" ? invite : "eswim";
    this.repliques = REPLIQUES[club];
    const clubs: IdClub[] = sorte === "relais" ? (Math.random() < 0.5 ? ["eswim", invite] : [invite, "eswim"]) : [club];
    this.equipes = clubs.map((id, i) => new Equipe(this, CLUBS[id], lane + i));
    if (sorte === "relais") {
      // les deux files partent chacune de son côté
      this.equipes[0].haut = true;
      this.equipes[1].haut = false;
    }
    this.combien = combien;
    this.series = sorte === "ecole" ? [SERIE_ECOLE] : [ECHAUFFEMENT, ...melanger(SERIES).slice(0, 2)];
    if (sorte === "aquagym") this.ordrePas = melanger(PAS);

    for (const e of this.equipes) h.reserver(e.lane, e.club, vite);
    if (parle) {
      const s = h.scene();
      this.coach = new Entraineur(sorte === "aquagym" ? "gym" : "eswim", s, cote, yCoach(s, cote, lane, clubs.length), sorte === "invites" ? TENUES[invite] : undefined);
      this.coach.prefere = cote < 0 ? -1 : 1; // sa bulle va à l'opposé de la ligne
      if (vite) this.coach.installer();
    }
    if (vite) this.installer();
  }

  private combien: number;

  get lignes() {
    return this.equipes.map((e) => e.lane);
  }

  adapter(s: Scene) {
    this.coach?.adapter(s);
  }

  // ---------- Le groupe ----------

  private membre(i: number, e: Equipe): Membre {
    if (this.sorte === "ecole") return { taille: rand(0.68, 0.78), femme: Math.random() < 0.5, brassards: i % 5 !== 1, maillot: pick(["#1f6bff", "#db2777", "#16a34a", "#f97316"]) };
    if (this.sorte === "aquagym") return { femme: Math.random() < 0.85, bonnet: BONNETS_GYM[i % 6], maillot: FLEURIS[i % 6], graine: i };
    return this.sorte === "relais" ? { duHaut: e.haut } : {};
  }

  private equiper(n: Nageur, i: number, s: Serie) {
    n.nages = s.nages;
    n.nage = s.nages[0];
    n.duree = s.duree;
    n.aFaire = 2;
    n.faites = 0;
    if (s.outil === "planche") n.c1 = rgb(PLANCHES_ESWIM[i % PLANCHES_ESWIM.length]);
    else if (s.outil === "plaquettes") n.c1 = rgb("#ff7a14");
    else {
      n.c1 = rgb(this.equipes[0].club.c2);
      n.c2 = s.outil === "palmes" ? rgb("#0f2f6b") : rgb("#ffd23f");
    }
  }

  /** L'entraînement est déjà lancé : tout le monde nage en file. */
  private installer() {
    const { g, S } = this.h.scene(), e = this.equipes[0], L = g.width - 2 * g.wall;
    this.iSerie = pick([0, 1]);
    const s = this.series[this.iSerie];
    let ou = Math.min(1.72 * L, 0.35 * L + this.combien * 3.1 * S);
    for (let i = 0; i < this.combien && ou > 0.12 * L; i++, ou -= rand(2.8, 3.3) * S) {
      const retour = ou > L, d = retour ? 2 * L - ou : ou;
      const dir = (retour ? this.cote : -this.cote) as 1 | -1;
      const n = this.h.installer(e, e.lane, dir, xEau(g, this.cote) - this.cote * Math.max(0.8 * S, Math.min(L - 0.8 * S, d)), this.membre(i, e));
      this.equiper(n, i, s);
      n.cote = this.cote;
      n.aFaire = retour ? 1 : 2;
      n.outil = s.outil;
      n.outilA = s.outil ? 1 : 0;
      e.membres.push(n);
    }
    this.alpha = 1;
    this.changer("nage");
    this.silence = rand(2, 4);
  }

  private changer(p: Phase) {
    this.phase = p;
    this.t = 0;
    this.annonce = false;
  }

  /** Il est sur le plot : l'eau est-elle libre devant lui, et le précédent est-il assez loin ? */
  peutPlonger(e: Equipe, n: Nageur): boolean {
    const { g, S } = this.h.scene(), mur = xEau(g, this.cote);
    if (this.sorte === "relais") {
      if (!e.touches && e.membres[0] === n) return this.phase === "course" && this.t > 0.7;
      // le relais : il se met en position pendant que son copain finit, pour partir quand il touche
      const avant = e.membres[e.membres.indexOf(n) - 1];
      if (!avant || avant.partant) return true;
      return avant.etat === "nage" && avant.aFaire <= 1 && avant.dir === this.cote && Math.abs(avant.x - mur) < 0.95 * S + 1.25 * avant.vitesse;
    }
    if (this.heure - e.dernier < 2.7) return false;
    return !this.h.nageurs().some((m) => m !== n && m.lane === e.lane && Math.abs(m.x - mur) < 2.3 * S && m.etat !== "marche" && m.etat !== "plot" && m.etat !== "attente" && m.etat !== "sortie");
  }

  // ---------- À chaque image ----------

  update(dt: number) {
    this.t += dt;
    this.heure += dt;
    this.repris += dt;
    this.silence -= dt;
    if (this.cri >= 0) this.cri += dt;
    for (const e of this.equipes) {
      e.membres = e.membres.filter((n) => !n.parti);
      if (e.devant && (e.devant.etat === "plongeon" || e.devant.etat === "coulee")) {
        e.devant = null;
        e.dernier = this.heure;
      }
    }

    switch (this.phase) {
      case "libere":
        this.liberer();
        break;
      case "entree":
        this.entrer();
        break;
      case "nage":
        this.nager();
        break;
      case "repos":
        this.reposer(dt);
        break;
      case "depart":
        this.partir(dt);
        break;
      case "cours":
        this.danser();
        break;
      case "course":
        this.courir(dt);
        break;
      case "bravo":
        this.feter(dt);
        break;
      case "sortie":
        this.sortir();
        break;
      case "fin":
        this.finir();
    }

    // l'écriteau s'efface quand une carte passe devant, ou quand tout est fini
    const vu = this.phase !== "fin" && this.equipes.every((e) => this.largeurVue(e) > 60);
    this.alpha = clamp01(this.alpha + (vu ? 2.2 : -2.5) * dt);
    this.coach?.regarder(this.cible());
    this.coach?.update(dt);
    for (const q of this.notes) q.vie += dt;
    if (this.notes.length) this.notes = this.notes.filter((q) => q.vie < q.max);
  }

  /** Le coach regarde le nageur du groupe le plus proche. */
  private cible(): { x: number; y: number } | null {
    const c = this.coach!, { g } = this.h.scene();
    let proche: Nageur | null = null, dMin = Infinity;
    for (const e of this.equipes) {
      for (const n of e.membres) {
        if (n.partant || n.y < 0 || n.y > g.height) continue;
        const d = Math.hypot(n.x - c.x, n.y - c.y);
        if (d < dMin) [dMin, proche] = [d, n];
      }
    }
    return proche && { x: proche.x, y: proche.y };
  }

  /** La ligne se vide ; le groupe arrive quand elle est presque libre. */
  private liberer() {
    if (this.t > 1 && !this.annonce && this.coach?.etat === "bord") this.annonce = this.dire(this.repliques.libere);
    const reste = this.equipes.reduce((s, e) => s + this.h.occupants(e.lane), 0);
    if (this.t < 5 || (reste > 1 && this.t < 24)) return;
    for (const e of this.equipes) {
      for (let i = 0; i < this.combien; i++) {
        const n = this.h.membre(e, e.lane, this.cote, i, this.membre(i, e));
        this.equiper(n, i, this.series[0]);
        if (this.sorte === "relais") {
          n.finit = "sortie";
          n.nages = ["crawl"];
          n.duree = rand(9.3, 11);
        }
        e.membres.push(n);
        e.file.push(n);
      }
    }
    this.changer("entree");
  }

  /** L'un après l'autre : sur le plot, ou au bord pour sauter. */
  private entrer() {
    const saute = this.sorte === "ecole" || this.sorte === "aquagym";
    const reste = this.equipes.reduce((s, e) => s + this.h.occupants(e.lane), 0);
    for (const e of this.equipes) {
      const n = e.file[0];
      if (!reste && n && !e.devant && n.etat === "attente") {
        e.file.shift();
        e.devant = n;
        if (saute) this.auBord(e, n);
        else this.h.monterAuPlot(n);
        e.avancer();
      }
      const d = e.devant;
      if (saute && d?.etat === "attente" && d.t > 0.25 && Math.abs(angle(d.capBut - d.cap)) < 0.25 && this.heure - e.dernier > 1.2) {
        const rang = e.membres.indexOf(d);
        d.but = e.point((this.sorte === "aquagym" ? COURS : RONDE)[rang] ?? PLACES[0]);
        this.h.sauter(d);
        e.dernier = this.heure;
        e.devant = null;
      }
    }
    if (this.sorte === "relais") {
      // les deux premiers sont prêts : à vos marques
      const prets = this.equipes.every((e) => e.devant?.etat === "plot" && e.devant.t > 0.8);
      if (!this.annonce && this.t > 3) this.annonce = this.dire(RELAIS.avant);
      if (prets && !this.coach?.parle) {
        this.dire([RELAIS.marques]);
        this.changer("course");
      }
      return;
    }
    if (!this.annonce && this.t > 5) this.annonce = this.dire(this.repliques.entree);
    else if (this.annonce && this.silence < -5) this.dire(this.repliques.entree);

    const e = this.equipes[0];
    if (e.file.length || e.devant) {
      // les premiers sont déjà revenus (petit bassin) : les retardataires regarderont la prochaine fois
      if (e.places.length && this.heure - e.dernier > 9) {
        for (const n of [...e.file, ...(e.devant && e.devant.etat !== "saut" ? [e.devant] : [])]) this.h.renvoyer(n);
        e.membres = e.membres.filter((n) => !n.partant);
        e.file = [];
        e.devant = null;
      }
      return;
    }
    if (!saute) return this.changer("nage");
    // tous dans l'eau
    if (e.membres.every((n) => n.etat === "repos" && n.t > 1.2)) {
      if (this.sorte === "aquagym") this.changer("cours");
      else {
        // chacun prend la place la plus proche, sans se croiser
        const libres = [...e.membres];
        e.places = PLACES.slice(0, libres.length).map((p) => {
          const [x, y] = e.point(p), loin = (n: Nageur) => Math.abs(n.x - x) + 2.5 * Math.abs(n.y - y);
          return libres.splice(libres.indexOf(libres.reduce((a, b) => (loin(b) < loin(a) ? b : a))), 1)[0];
        });
        e.ranger();
        this.iSerie = -1;
        this.changer("repos");
      }
    }
  }

  /** Il va au bord de l'eau, à côté du plot, et se tourne vers le bassin. */
  private auBord(e: Equipe, n: Nageur) {
    const { g, S } = this.h.scene(), y = e.point(PLACE_SORTIE)[1];
    n.etat = "marche";
    n.apres = "attendre";
    n.capBut = this.cote < 0 ? 0 : Math.PI;
    n.chemin = [[n.x, y], [xEau(g, this.cote) + this.cote * 0.2 * S, y]];
  }

  private nager() {
    const e = this.equipes[0], c = this.coach;
    if (c && this.silence < -2.5) {
      // il parle quand quelqu'un passe près de lui
      const { S } = this.h.scene();
      if (e.membres.some((n) => n.etat === "nage" && Math.abs(n.x - c.x) < 4 * S) && this.dire(this.repliques.nage)) this.silence += rand(1, 4);
    }
    if (e.membres.length && e.places.length >= e.membres.length) this.changer("repos");
    else if (!e.membres.length) this.changer("fin");
  }

  /** Au mur : le coach annonce la suite, chacun prend son matériel. */
  private reposer(dt: number) {
    const e = this.equipes[0], suite = this.series[this.iSerie + 1];
    if (!suite) return this.changer("bravo");
    if (this.t > 0.9 && !this.annonce) {
      this.annonce = true;
      this.dire([suite.annonce || pick(this.repliques.repos)], true);
    }
    e.places.forEach((n, i) => {
      const t = this.t - 1.6 - 0.3 * i;
      if (n.outil && n.outil !== suite.outil) {
        n.outilA -= dt * 3;
        if (n.outilA <= 0) n.outil = null;
      } else if (t > 0 && suite.outil) {
        if (!n.outil) this.equiper(n, i, suite);
        n.outil = suite.outil;
        n.outilA = clamp01(n.outilA + dt * 2.5);
      }
      // les petits mettent la tête sous l'eau en attendant
      if (this.sorte === "ecole") n.apnee = lisse(3.6, 4, this.t) * (1 - lisse(5 + 0.25 * i, 5.4 + 0.25 * i, this.t));
    });
    if (this.t < (this.sorte === "ecole" ? 7.2 : 5.6)) return;
    this.iSerie++;
    e.places.forEach((n, i) => {
      this.equiper(n, i, suite);
      n.apnee = 0;
    });
    this.changer("depart");
  }

  /** Les départs, un toutes les trois secondes : il se tourne vers le large, puis pousse. */
  private partir(dt: number) {
    const e = this.equipes[0];
    if (this.pret) {
      this.tPret += dt;
      if (this.tPret > 0.75 && Math.abs(angle(this.pret.capBut - this.pret.cap)) < 0.4) {
        this.h.pousser(this.pret);
        this.pousse = this.pret;
        this.pret = null;
        this.repris = 0;
      }
      return;
    }
    if (this.pousse) {
      // les autres avancent d'une place quand il est assez loin
      const { g, S } = this.h.scene();
      if (Math.abs(this.pousse.x - xEau(g, this.cote)) < 1.15 * S) return;
      this.pousse = null;
      e.ranger();
    }
    const n = e.places[0];
    if (!n) return this.changer("nage");
    const [x, y] = n.but, S = this.h.scene().S;
    if (this.repris < 2 || Math.hypot(n.x - x, n.y - y) > 0.16 * S) return;
    e.places.shift();
    n.capBut = this.cote < 0 ? 0 : Math.PI;
    this.pret = n;
    this.tPret = 0;
    if (!this.annonce) this.annonce = this.dire([bi("!Top !", "!Go!")], true);
    else if (this.silence < 0) this.dire([pick([bi("!Hop !", "!Hup!"), bi("!Suivant !", "!Next!"), bi("!Et… top !", "!And… go!")])]);
  }

  /** Le cours : tout le monde fait le même pas, en même temps que la prof. */
  private danser() {
    const e = this.equipes[0], i = Math.floor(this.t / (TEMPS * REPETE));
    const pas = this.ordrePas[i];
    if (!pas) {
      for (const n of e.membres) n.gym = null;
      this.coach?.danser(null);
      return this.changer("bravo");
    }
    if (i !== this.pasDit) {
      this.pasDit = i;
      this.dire([pick(DIT_PAS[pas])], true);
    } else if (this.silence < -1.2 && this.t % (TEMPS * REPETE) < TEMPS * REPETE - 2.5) this.dire(this.repliques.nage);
    const u = (this.t / TEMPS) % 1;
    if (this.coach?.etat === "bord") this.coach.danser({ pas, u });
    for (const n of e.membres) {
      // chacun a son petit retard
      n.gym = { pas, u: (u + 1 - 0.018 * (n.graine % 6)) % 1 };
      n.outil = "halteres";
      n.c1 = rgb(BONNETS_GYM[(n.graine + 1) % 6]);
      n.outilA += ((pas === "halteres" ? 1 : 0) - n.outilA) * 0.12;
    }
    // la musique
    const { g, S } = this.h.scene();
    if (this.notes.length < 9 && Math.random() < 0.028) {
      const x = this.coach ? this.coach.x - this.cote * 0.35 * S : xEau(g, this.cote);
      const y = this.coach ? this.coach.y + rand(-0.3, 0.3) * S : yLigne(g, e.lane) + rand(-0.5, 0.5) * g.laneH;
      this.notes.push({ x, y, vie: 0, max: rand(2.4, 3.6), double: Math.random() < 0.5, couleur: pick(["#ffffff", "#ffe06b", "#ff9ec7", "#9be7ff"]), h: rand(0.2, 0.28) * S });
    }
  }

  /** Le relais : chacun plonge quand son copain touche ; les autres encouragent. */
  private courir(dt: number) {
    const { g, S } = this.h.scene(), mur = xEau(g, this.cote);
    if (!this.annonce && this.t > 1.8) this.annonce = this.dire([bi("!Partez !", "!Go!")], true);
    else if (this.annonce && this.silence < -2 && this.dire(RELAIS.pendant)) this.silence += rand(1, 3);
    for (const e of this.equipes) {
      const n = e.file[0];
      if (n && !e.devant && n.etat === "attente") {
        e.file.shift();
        e.devant = n;
        this.h.monterAuPlot(n);
        e.avancer();
      }
      const nage = e.membres.find((m) => m.etat === "nage" && Math.abs(m.x - mur) < 6 * S);
      for (const m of e.file) m.joie += ((nage ? 1 : 0) - m.joie) * Math.min(1, dt * 5);
      if (e.devant) e.devant.joie += -e.devant.joie * Math.min(1, dt * 8);
      if (e.touches >= this.combien && !this.gagnant) {
        this.gagnant = e;
        this.cri = 0;
        this.dire(e.club.id === "eswim" ? RELAIS.gagne : RELAIS.perdu, true);
      }
    }
    if (this.equipes.every((e) => e.touches >= this.combien && e.membres.every((n) => n.partant))) this.changer("sortie");
  }

  /** « C'est qui, les requins ? » « C'est nous ! » */
  private feter(dt: number) {
    const e = this.equipes[0];
    for (const n of e.membres) if (n.outil) {
      n.outilA -= dt * 3;
      if (n.outilA <= 0) n.outil = null;
    }
    if (!this.annonce) {
      this.annonce = true;
      this.dire([this.repliques.appel], true);
    }
    const debut = this.coach ? 1.9 : 0.4, duree = 2.6;
    if (this.t > debut && this.cri < 0) this.cri = 0;
    const joie = lisse(debut, debut + 0.35, this.t) * (1 - lisse(debut + duree - 0.5, debut + duree, this.t));
    for (const n of e.membres) n.joie = joie;
    if (this.t > debut + duree) {
      for (const n of e.membres) n.joie = 0;
      e.places = [];
      this.repris = 9;
      this.changer("sortie");
    }
  }

  /** Ils sortent l'un après l'autre, à côté du plot. */
  private sortir() {
    const e = this.equipes[0];
    if (!this.annonce && this.t > 2 && this.sorte !== "relais") this.annonce = this.dire(this.repliques.fin);
    const dans = e.membres.filter((n) => n.etat === "repos");
    if (dans.length && this.sorte !== "relais") {
      const [x, y] = e.point(PLACE_SORTIE), S = this.h.scene().S;
      const loin = (n: Nageur) => Math.hypot(n.x - x, n.y - y);
      this.pret ??= dans.reduce((a, b) => (loin(b) < loin(a) ? b : a));
      if (this.repris > 1.1) this.pret.but = [x, y];
      if (this.repris > 1.9 && loin(this.pret) < 0.12 * S && Math.abs(angle(this.pret.capBut - this.pret.cap)) < 0.3) {
        this.h.sortir(this.pret);
        this.pret = null;
        this.repris = 0;
      }
      return;
    }
    if (this.equipes.some((q) => q.membres.some((n) => n.etat === "sortie"))) return;
    for (const q of this.equipes) this.h.liberer(q.lane);
    this.changer("fin");
  }

  private finir() {
    const c = this.coach;
    if (c && c.etat === "bord") {
      if (this.sorte !== "relais" && !this.annonce && !this.dites.has("fin")) this.annonce = this.dire(this.repliques.fin);
      if (!c.parle && this.t > 1) c.partir();
    }
    if ((!c || c.etat === "fini") && this.equipes.every((e) => !e.membres.length)) this.fini = true;
  }

  // ---------- La parole ----------

  /** Une réplique pas encore entendue ; vrai s'il l'a dite. vite : il se coupe la parole. */
  private dire(choix: readonly string[], vite = false): boolean {
    const c = this.coach;
    if (!c || c.etat !== "bord") return !c;
    if ((c.parle || this.silence > 0) && !vite) return false;
    const neuves = choix.filter((x) => !this.dites.has(x));
    if (!neuves.length && !vite) return true;
    const p = pick(neuves.length ? neuves : choix);
    if (!this.vue.lisible(this.cote, c.y)) return false;
    this.dites.add(p);
    if (choix === this.repliques.fin) this.dites.add("fin");
    const crie = p.startsWith("!"), texte = crie ? p.slice(1) : p;
    c.dire(texte, crie ? "crie" : "parle");
    this.silence = clamp(1.8 + 0.06 * texte.length, 2.5, 6) + 1;
    return true;
  }

  // ---------- Dessin ----------

  /** De combien l'écriteau peut s'étaler sur la ligne d'eau, depuis le mur, sans passer sous une carte (px). */
  private largeurVue(e: Equipe) {
    if (this.heure < e.revoir) return e.vue;
    e.revoir = this.heure + 0.4;
    const { g } = this.h.scene(), y = this.yEcriteau(e), x0 = xEau(g, this.cote);
    e.vue = 0;
    if (y < 0 || y > g.height) return 0;
    while (e.vue < 260 && [-8, 8].every((dy) => this.vue.voit(x0 - this.cote * (e.vue + 14), y + dy))) e.vue += 12;
    return e.vue;
  }

  /** Sur la ligne d'eau, du côté opposé au coach ; pour un relais, chacun de son côté. */
  private yEcriteau(e: Equipe) {
    const { g } = this.h.scene();
    const dessus = this.sorte === "relais" ? e === this.equipes[0] : this.cote < 0;
    return yLigne(g, e.lane) + (dessus ? -0.5 : 0.5) * g.laneH;
  }

  private texte(e: Equipe): string[] {
    if (this.sorte === "relais") {
      if (this.gagnant === e) return [bi("Vainqueur !", "Winner!"), bi("1er", "1st")];
      if (this.phase === "course") return [`${bi("Relayeur", "Swimmer")} ${Math.min(this.combien, e.touches + 1)} / ${this.combien}`, `${Math.min(this.combien, e.touches + 1)} / ${this.combien}`];
      return [bi("Relais 4 × 50", "4 × 50 relay"), bi("Relais", "Relay")];
    }
    if (this.phase === "libere" || this.phase === "entree") return [bi("Ligne réservée", "Lane reserved"), bi("Réservé", "Reserved")];
    if (this.phase === "bravo" || this.phase === "sortie") return [bi("Fin de séance", "Workout over"), bi("Fini", "Done")];
    if (this.sorte === "aquagym") return [bi("Le cours", "Class"), ""];
    if (this.phase === "repos") return [bi("Récupération", "Recovery"), bi("Repos", "Rest")];
    return this.series[Math.max(0, this.iSerie)].texte;
  }

  dessinerPlage(ctx: CanvasRenderingContext2D) {
    this.coach?.dessiner(ctx);
  }

  dessinerAir(ctx: CanvasRenderingContext2D, nuit: number) {
    const s = this.h.scene(), { g, S } = s;
    for (const e of this.equipes) {
      const place = e.vue;
      if (place > 60) e.ecriteau.ecrire(this.texte(e), place - 8, s);
      const x = xEau(g, this.cote), w = e.ecriteau.w;
      e.ecriteau.dessiner(ctx, this.cote < 0 ? x + 8 : x - 8 - w, this.yEcriteau(e) - e.ecriteau.h / 2, this.alpha, nuit);
    }
    for (const q of this.notes) {
      const u = q.vie / q.max;
      ctx.save();
      ctx.globalAlpha = lisse(0, 0.12, u) * (1 - lisse(0.6, 1, u)) * 0.95;
      ctx.translate(q.x - this.cote * u * 1.5 * S, q.y + Math.sin(q.vie * 3 + q.h) * 0.12 * S - 0.3 * u * S);
      ctx.rotate(0.22 * Math.sin(q.vie * 4));
      ctx.shadowColor = "rgba(4, 34, 54, 0.45)";
      ctx.shadowBlur = 3 * s.dpr;
      note(ctx, q.h, q.double, q.couleur);
      ctx.restore();
    }
    if (this.cri >= 0 && this.cri < 2.6) this.dessinerCri(ctx, s);
    this.coach?.dessinerBulle(ctx, nuit);
  }

  /** Le cri du groupe, lettre par lettre, au-dessus de l'eau. */
  private dessinerCri(ctx: CanvasRenderingContext2D, s: Scene) {
    const { g, S } = s, e = this.gagnant ?? this.equipes[0];
    const texte = this.sorte === "relais" ? (e.club.id === "eswim" ? bi("ALLEZ ESWIM !", "GO ESWIM!") : bi("BRAVO !", "BRAVO!")) : this.repliques.cri;
    const place = e.vue;
    if (place < 80) return;
    let corps = clamp(0.4 * S, 20, 34);
    const police = () => `700 ${corps}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.save();
    ctx.font = police();
    const large = ctx.measureText(texte).width;
    if (large > place - 14) corps *= (place - 14) / large;
    ctx.font = police();
    const w = ctx.measureText(texte).width;
    // du côté du coach, à l'opposé de l'écriteau
    const y = 2 * yLigne(g, e.lane) - this.yEcriteau(e);
    let x = xEau(g, this.cote) + (this.cote < 0 ? 10 : -10 - w);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.lineJoin = "round";
    const t = this.cri, fin = 1 - lisse(2.1, 2.6, t);
    [...texte].forEach((lettre, i) => {
      const l = ctx.measureText(lettre).width, a = clamp01((t - i * 0.05) / 0.22);
      if (a > 0) {
        const k = a < 1 ? 1.5 - 0.5 * a * a : 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 2) * fin;
        ctx.translate(x + l / 2, y - 3 * Math.abs(Math.sin(t * 7 + i * 0.7)));
        ctx.rotate(0.05 * Math.sin(t * 9 + i));
        ctx.scale(k, k);
        ctx.lineWidth = corps * 0.24;
        ctx.strokeStyle = "#063049";
        ctx.strokeText(lettre, -l / 2, 0);
        ctx.fillStyle = e.club.id === "manchots" ? "#ffffff" : e.club.id === "eswim" ? "#ffffff" : e.club.c1;
        ctx.fillText(lettre, -l / 2, 0);
        ctx.restore();
      }
      x += l;
    });
    ctx.restore();
  }
}

/** Le coach se tient juste à côté de la ligne, au bout de la voisine, là où personne ne sort de l'eau pour ce créneau. */
export function yCoach(s: Scene, cote: Cote, lane: number, lignes: number) {
  const k = cote < 0 ? lane + lignes : lane - 1;
  return yLigne(s.g, k) + cote * 0.8 * pxm(s.g);
}

const melanger = <T,>(a: readonly T[]): T[] => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

/**
 * Où mettre ce créneau : le côté et la ligne où l'on verra le mieux le groupe au repos, le coach et sa bulle, là où
 * il y a le moins de monde à faire sortir. Rien si l'eau ne se voit nulle part.
 */
export function placerCreneau(
  sorte: SorteCreneau, h: HoteCreneau, vue: Vue, cotes: readonly Cote[], vite: boolean, recents: readonly string[], etroit = false,
): Creneau | null {
  const s = h.scene(), { g, S } = s, lignes = sorte === "relais" ? 2 : 1;
  let mieux: { cote: Cote; lane: number; parle: boolean; note: number } | null = null;
  const prises = new Set(h.nageurs().filter((n) => n.champion).map((n) => n.lane));
  for (const cote of cotes) {
    for (let k = 0; k + lignes <= g.lanes; k++) {
      let note = Math.random(), pris = false;
      for (let i = 0; i < lignes; i++) {
        const y = yLigne(g, k + i);
        if (prises.has(k + i) || (!etroit && (y < 0.12 * g.height || y > 0.88 * g.height))) pris = true;
        note -= 1.2 * h.occupants(k + i);
        // l'eau près du mur, là où ils se reposent, et le bout de la ligne sur la plage
        let vus = 0;
        for (const d of [0.4, 1, 1.6]) for (const dy of [-0.25, 0.25]) if (vue.voit(xEau(g, cote) - cote * d * S, y + dy * g.laneH)) vus++;
        if (etroit) {
          // sur un petit écran, on ne voit que des bandes d'eau entre les cartes : on veut au moins voir passer la file
          let passe = 0;
          for (let j = 0; j < 9; j++) if (vue.voit(g.wall + ((j + 0.5) / 9) * (g.width - 2 * g.wall), y - 0.2 * g.laneH)) passe++;
          if (passe < 7) pris = true;
        } else if (vus < 4) pris = true;
        note += vus;
        if (h.couvert(cote, y)) note -= 4;
        // là où ils sortent de l'eau, et la file qui attend dans l'allée
        if (h.couvert(cote, y + cote * PLACE_SORTIE[1] * -g.laneH)) note -= 2;
        for (const d of [0.7, 1.4]) if (h.couvert(cote, y + (y < g.height / 2 ? -d : d) * S)) note -= 1;
      }
      if (pris) continue;
      const y = yCoach(s, cote, k, lignes);
      const parle = y > 0.17 * g.height && y < 0.86 * g.height && !h.couvert(cote, y) && vue.voit(xPlage(g, cote, 0.6), y) && vue.lisible(cote, y);
      if (parle) note += 8;
      if (h.encombre(cote, k) || h.encombre(cote, cote < 0 ? k + lignes : k - 1)) note -= 1.5;
      if (!mieux || note > mieux.note) mieux = { cote, lane: k, parle, note };
    }
  }
  // sans la prof, pas de cours ; et l'école a besoin de son maître-nageur
  if (!mieux && !etroit && (sorte === "club" || sorte === "invites")) return placerCreneau(sorte, h, vue, cotes, vite, recents, true);
  if (!mieux || (!mieux.parle && (sorte === "aquagym" || sorte === "ecole"))) return null;
  const L = (g.width - 2 * g.wall) / S;
  const combien = sorte === "relais" ? 4 : sorte === "aquagym" ? 6 : sorte === "ecole" ? 5 : clamp(Math.floor(L / 2.4), 3, 6);
  const neufs = INVITES.filter((id) => !recents.includes(id));
  return new Creneau(sorte, h, vue, mieux.cote, mieux.lane, combien, mieux.parle, vite, pick(neufs.length ? neufs : INVITES));
}
