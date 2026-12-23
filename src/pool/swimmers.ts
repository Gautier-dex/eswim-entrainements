// Lignes d'eau, nageurs vus du dessus et écume, dessinés en canvas 2D au-dessus de l'eau.
//
// Chaque nageur est un petit squelette en 3D : tronc, tête, bras et jambes. À chaque image,
// on place les articulations selon la nage (crawl, dos, brasse, papillon), on tourne le corps
// (cap, roulis, tangage), puis on le regarde d'en haut. Ce qui est sous l'eau prend la couleur
// de l'eau, ce qui en sort grossit un peu. C'est ce qui permet une vraie culbute au mur :
// la tête plonge, le nageur s'enroule, les jambes passent par-dessus, les pieds se posent au mur,
// il pousse sur le dos, puis se remet sur le ventre pendant la coulée (le dos reste sur le dos).
// En brasse et en papillon, comme le veut le règlement, le virage se fait en touchant le mur
// des deux mains : le nageur ramène les genoux, pivote sur le côté, un bras repasse par-dessus
// l'eau, l'autre par-dessous, puis il pousse sur le côté et se remet sur le ventre.
//
// La piscine a ses plages (voir plage.ts). De temps en temps, un nageur sort par le mur : mains sur le bord,
// il se hisse, pose un genou, se relève et s'en va par l'allée en laissant des traces de pas mouillées.
// D'autres arrivent par l'allée, montent sur un plot, attendent que la ligne soit libre, se mettent
// en position et plongent.
//
// Dans une ligne, un nageur plus rapide double : il se décale vers le milieu, accélère, passe à côté, puis se rabat.
// Celui qu'il double se serre contre la ligne d'eau. S'il n'a pas la place (quelqu'un arrive en face, ou le mur est
// trop près), il patiente dans les pieds de celui de devant.
//
// De temps en temps aussi, le requin d'ESWIM (voir requin.ts) vient croquer un nageur, là où l'eau se voit
// entre les cartes. Le nageur s'enfonce dans sa gueule, son bonnet reste à flotter, et un autre plongera
// plus tard pour le remplacer.
//
// Certaines lignes sont parfois réservées à un club (creneaux.ts) : les autres nageurs en sortent, et tout un groupe
// s'y entraîne avec son coach. Le groupe attend en file sur la plage, plonge l'un après l'autre, se repose au mur
// entre deux séries (debout dans l'eau, une main au bord), repart, et finit par sortir. Il peut aussi sauter du bord
// (les petits) et danser sur place (l'aquagym).
//
// Des champions olympiques viennent aussi faire quelques longueurs, plus vite que tout le monde. C'est le chef
// d'orchestre (evenements.ts) qui les invite, avec leurs entraîneurs et les surprises de la saison ; le décor (decor.ts)
// et les poissons (poissons.ts) ont chacun leur fichier.
//
// Repère du corps, en longueurs de nageur (S) : x vers la tête, y sur le côté, z vers le dos.

import { Plages, allee, pxm, xEau, xPlage, yLigne, PLOT_AVANCE, PLOT_L, PLOT_P, type Cote } from "./plage";
import { Requin } from "./requin";
import { Decor } from "./decor";
import { Poissons } from "./poissons";
import { Evenements, type OptionsEvenements } from "./evenements";
import { motifBonnet, type Champion } from "./champions";
import { haltere, housse, planche, pullBuoy, type Club, type Outil } from "./clubs";
import type { PasGym } from "./entraineurs";
import { calque, css, melange, type Corps, type Scene } from "./scene";
import type { Saison } from "./saison";

export type Nage = "crawl" | "dos" | "brasse" | "papillon";
type Etat = "nage" | "culbute" | "touche" | "coulee" | "sortie" | "marche" | "plot" | "plongeon" | "mange" | "repos" | "attente" | "saut";
type V3 = [number, number, number];
type RGB = [number, number, number];
/** Point de passage d'une main : moment du cycle (0 à 1), puis x, y, z dans le repère du corps. */
type Cle = [number, number, number, number];

interface Pose {
  roulis: number; // rotation autour de l'axe du corps (0 : sur le ventre, π : sur le dos)
  tangage: number; // rotation de la roulade (0 à π pendant la culbute)
  zc: number; // profondeur du centre du corps (négatif : sous l'eau)
  tete: V3;
  teteRoulis: number; // la tête tourne en plus du corps pour respirer en crawl
  mains: V3[];
  coudes: V3[];
  genoux: V3[];
  chevilles: V3[];
  orteils: V3[];
  ondulation: [number, number]; // le haut et le bas du tronc montent ou descendent (papillon, brasse)
}

/** Articulations une fois le corps tourné, en px autour du centre du nageur (z : hauteur par rapport à la surface). */
interface Monde {
  ex: V3;
  ey: V3;
  ez: V3;
  tronc: V3;
  cou: V3;
  tete: V3;
  epaules: V3[];
  coudes: V3[];
  mains: V3[];
  hanches: V3[];
  genoux: V3[];
  chevilles: V3[];
  orteils: V3[];
}

interface Repere {
  cr: number;
  sr: number;
  ct: number;
  st: number;
  ch: number;
  sh: number;
  zc: number;
}

/** Des champions qui s'attendent sur les plots pour partir ensemble (une finale). */
export interface Course {
  membres: Nageur[];
  arrives: number; // combien ont touché le mur à la fin
}

/** Ceux qui viennent ensemble dans une ligne réservée. Le créneau (creneaux.ts) les dirige, le bassin les fait nager. */
export interface Groupe {
  club: Club;
  /** À quelle distance du mur (en S) se posera le prochain qui finit sa série. */
  profondeur: number;
  /** Il arrive au mur, sa série est finie : le créneau lui donne sa place (« but »). */
  poser(n: Nageur): void;
  /** Sur le plot : est-ce son tour ? */
  peutPlonger(n: Nageur): boolean;
  /** Il touche le mur et sort de l'eau (le relais suivant peut partir). */
  touche(n: Nageur): void;
}

export interface Nageur {
  lane: number;
  dir: 1 | -1;
  x: number;
  y: number;
  cap: number; // direction de la tête sur l'écran (0 = vers la droite)
  lat: number; // place dans la ligne, en largeurs de ligne : LAT au repos (à droite), près de 0 au milieu
  double: Nageur | null; // celui qu'il est en train de doubler
  doubleFin: number; // s avant de renoncer à doubler
  serre: boolean; // on le double, ou l'on double en face : il se serre contre la ligne d'eau
  elan: number; // accélération passagère (1 : son allure)
  forme: number; // plus ou moins rapide que les autres
  presse: boolean; // un champion : il double même si quelqu'un arrive en face (il y a tout juste la place à trois)
  nage: Nage;
  vitesse: number; // px/s en nage
  cadence: number; // cycles de bras par seconde
  phase: number; // 0..1
  etat: Etat;
  t: number; // avancement du virage (0..1) ou temps passé en coulée (s)
  xDepart: number;
  yDepart: number;
  yCible: number;
  roulisCulbute: number;
  roulisDebut: number; // roulis au début de la coulée (π après une culbute, sur le côté après un virage à deux mains)
  roulisFin: number;
  sens: 1 | -1; // virage à deux mains : sens dans lequel le nageur pivote
  capDepart: number;
  xMur: number;
  dDepart: number;
  couleeTotal: number;
  couleeReste: number;
  coups: number;
  longueurs: number; // longueurs à faire avant de changer de nage
  motif: number; // respiration tous les 2 ou 3 mouvements de bras (crawl), tous les 1 ou 2 cycles (papillon)
  respBras: number; // crawl : bras du côté où l'on respire (-1 : aucun)
  respire: boolean; // papillon : ce cycle-ci, on lève la tête
  pose: Pose;
  depuis: Pose | null; // pose de départ pendant un fondu entre deux mouvements
  fondu: number;
  fonduDuree: number;
  rep: Repere;
  monde: Monde;
  mainsZ: number[];
  piedsDehors: boolean;
  alpha: number;
  peau: RGB;
  maillot: RGB;
  bonnet: RGB;
  unePiece: boolean;
  img: HTMLCanvasElement;
  ix: CanvasRenderingContext2D;
  sil: HTMLCanvasElement;
  sx: CanvasRenderingContext2D;
  peint: boolean; // son calque est à jour (à une image près)
  cache: boolean; // une carte le couvre en entier
  ombre: boolean; // son ombre vient d'être repeinte
  // hors de l'eau
  cote: Cote; // plage où il marche, ou mur par lequel il sort
  chemin: [number, number][]; // marche : points de passage
  apres: "plot" | "partir" | "attendre"; // au bout du chemin : monter sur le plot, sortir de l'écran, ou rester là
  sol: number; // hauteur du sol sous ses pieds, au-dessus de l'eau (en S)
  amp: number; // amplitude de la marche (0 à l'arrêt)
  pret: number; // sur le plot : temps depuis « à vos marques » (-1 : il attend)
  mouille: number; // pas mouillés qu'il lui reste à laisser
  sortira: boolean; // sortira de l'eau au bout de cette longueur
  partant: boolean; // il sort de l'eau et s'en va
  parti: boolean;
  // croqué par le requin
  figee: Pose | null; // sa pose au moment où il est attrapé
  efface: number; // 1 : visible, 0 : avalé
  attache: [number, number]; // sa place par rapport à la gueule, dans le repère de la tête du requin
  capRel: number;
  bonnetLache: boolean;
  // un champion olympique en visite
  champion: Champion | null;
  faites: number; // longueurs déjà nagées
  aFaire: number; // longueurs qu'il lui reste
  course: Course | null;
  rang: number; // sa place à l'arrivée d'une finale (0 : pas encore arrivé)
  booste: number; // s pendant lesquelles il accélère (son entraîneur vient de crier)
  lisere: RGB | null; // sa combinaison de course
  lutin: boolean; // à Noël, un bonnet rouge à pompon
  taille: number; // 1 : un adulte ; les petits de l'école de natation, et quelques champions, sont plus petits ou plus grands
  // dans une ligne réservée
  groupe: Groupe | null;
  duree: number; // s pour une longueur
  nages: Nage[]; // une par longueur, en boucle
  finit: "repos" | "sortie"; // au bout de la série : il se repose au mur, ou il sort
  but: [number, number]; // au repos : sa place dans l'eau
  capBut: number; // au repos, ou en attente sur la plage : où il regarde
  gym: { pas: PasGym; u: number } | null; // il suit le cours d'aquagym
  joie: number; // 0 → 1 : bras en l'air
  apnee: number; // 0 → 1 : la tête sous l'eau
  outil: Outil | null;
  outilA: number; // 0 → 1 : le matériel apparaît
  c1: RGB; // les couleurs de son matériel
  c2: RGB;
  brassards: boolean;
  graine: number; // pour varier les fleurs des bonnets
  glisse: number; // sortie depuis le repos : ce qui reste à rattraper, en px
  corps: Corps;
}

/** Une ligne réservée : ses flotteurs et son plot prennent les couleurs du club, en fondu. */
interface Reserve {
  club: Club;
  a: number;
  ouverte: boolean; // le créneau est fini : les couleurs s'effacent
  housse: HTMLCanvasElement | null;
}

/** Ce qu'on choisit pour un nageur qui vient avec son groupe. */
export interface Membre {
  taille?: number;
  femme?: boolean;
  bonnet?: string;
  maillot?: string;
  brassards?: boolean;
  graine?: number;
  /** Il arrive par le haut de l'écran (sinon par le bas) ; sans réponse, par le plus proche. */
  duHaut?: boolean;
}

/** Le bonnet d'un nageur croqué, qui flotte quelques secondes. */
interface Bonnet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  c: RGB;
  vie: number;
  max: number;
}

/** Réglages du requin : souvent (pour le montrer), et visible(x, y) : l'eau se voit-elle là, entre les cartes ? */
export interface OptionsRequin {
  souvent?: boolean;
  visible?: (x: number, y: number) => boolean;
}

interface Trace {
  x: number;
  y: number;
  ang: number;
  vie: number;
  max: number;
  force: number;
}

interface Ecume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vie: number;
  max: number;
  haut?: boolean; // éclaboussure dessinée par-dessus les nageurs et le requin
}

export interface Geometrie {
  width: number;
  height: number;
  laneH: number;
  top: number;
  wall: number;
  lanes: number;
  leger: boolean; // téléphone : des nageurs plus grands, moins d'écume, un dessin plus simple
}

const BONNETS = ["#e63946", "#ffd23f", "#1d4ed8", "#ffffff", "#141b2d", "#f97316", "#16a34a", "#db2777", "#7c3aed"];
const PEAUX = ["#efc09b", "#d79a6e", "#b27650", "#8a573a", "#f3cdb0", "#6e4630"];
const MAILLOTS = ["#0f1c33", "#1e3a8a", "#7f1d1d", "#14243a", "#134e4a", "#3b0764"];
const NAGES: Nage[] = ["crawl", "dos", "brasse", "papillon"];
const ENCRE: RGB = [70, 74, 92]; // un bras tatoué
const BRASSARD: RGB = [255, 122, 20];
const EAU: RGB = [96, 198, 220];
const EAU_NUIT: RGB = [34, 104, 138]; // l'eau de nuit, éclairée par les projecteurs

const TAU = Math.PI * 2;
const DECLENCHE = 0.61; // distance du centre du nageur au mur (en S) où la culbute commence
const DERIVE = 0.12; // ce que le nageur avance encore pendant la roulade (en S)
const DUREE_CULBUTE = 1; // s
const DECLENCHE_TOUCHE = 0.75; // brasse et papillon : distance où l'on allonge les bras vers le mur
const DUREE_TOUCHE = 1.25; // s

const BANDES = 24; // moments de la houle des lignes d'eau, préparés à l'avance
const LAT = 0.2; // on nage à droite de la ligne, à cette distance du milieu (en largeurs de ligne)
const LAT_DOUBLE = -0.07; // pour doubler, on passe un peu au-delà du milieu
const LAT_SERRE = 0.29; // celui qu'on double se serre contre la ligne d'eau
const COUP_DE_REIN = 1.24; // on accélère un peu pour doubler

// l'allure d'un champion dans chaque nage, par rapport au crawl
const ALLURE: Record<Nage, number> = { crawl: 1, papillon: 1.05, dos: 1.1, brasse: 1.22 };
const CADENCE: Record<Nage, number> = { crawl: 1.25, papillon: 1.02, dos: 1.05, brasse: 0.95 };

const CHANCE_SORTIE = 0.07; // à chaque longueur, la chance de sortir de l'eau au bout
const DUREE_SORTIE = 2.8; // s
const DUREE_MARQUES = 0.75; // s, de debout sur le plot à la position de départ
const DUREE_PLONGEON = 1.1; // s
const SOL = 0.03; // hauteur de la plage au-dessus de l'eau (en S)
const HAUT_PLOT = 0.42; // hauteur du dessus du plot (en S)
const DEBOUT = 0.62; // hauteur du centre du corps au-dessus du sol, debout
const MARCHE = 0.72; // vitesse de marche (S/s)
const DUREE_SAUT = 0.95; // s
const T_REPOS = 0.34; // la sortie par le mur commence là quand on était déjà debout contre lui
const B_PLOT = -0.22; // où l'on se tient sur le plot, par rapport au bord de l'eau (en S, positif vers l'eau)

// Sortie par le mur : t, distance au mur (a, en S, positive sur la plage), hauteur du centre, tangage,
// puis la jambe droite (flexion de hanche, de genou) et la gauche. La première distance est celle d'arrivée.
const SORTIE = [
  [0, -0.75, 0, 0, 0.05, 0.25, 0.05, 0.25],
  [0.2, -0.62, 0, -0.08, 0.1, 0.3, 0.1, 0.3],
  [0.45, -0.3, 0.2, -1.1, 0.12, 0.35, 0.08, 0.3],
  [0.66, 0, 0.33, -0.8, 1.6, 2.3, 0.35, 0.55],
  [0.84, 0.24, 0.5, -1.25, 0.8, 1.1, 0.45, 0.6],
  [1, 0.36, SOL + DEBOUT, -1.5, 0.04, 0.08, 0.04, 0.08],
];

// « À vos marques » sur le plot : avancement, position (b, en S, vers l'eau), hauteur au-dessus du plot, tangage, jambes.
// En position, le dos est à plat, la tête plus bas que les hanches et les épaules au-dessus de l'eau :
// la jambe droite devant (genou replié vers la poitrine, pied au bord du plot), la gauche derrière, sur la cale.
const MARQUES = [
  [0, B_PLOT, DEBOUT, -1.5, 0.04, 0.08, 0.04, 0.08],
  [0.5, -0.09, 0.48, -0.55, 1.5, 0.7, 0.9, 0.6],
  [1, 0.07, 0.31, 0.35, 2.5, 0.6, 1.5, 0.6],
];

// Le plongeon : t, position (b), hauteur du centre, tangage, jambes, puis les bras (0 : mains au plot, 1 : en flèche).
const PLONGEON = [
  [0, 0.07, HAUT_PLOT + 0.31, 0.35, 2.5, 0.6, 1.5, 0.6, 0],
  [0.16, 0.3, HAUT_PLOT + 0.4, 0.1, 1.1, 0.35, 0.7, 0.4, 0.55],
  [0.32, 0.6, HAUT_PLOT + 0.42, -0.08, 0.05, 0.05, 0.1, 0.1, 1],
  [0.55, 1.08, HAUT_PLOT + 0.18, 0.28, 0, 0, 0, 0, 1],
  [0.78, 1.58, 0, 0.58, 0, 0, 0, 0, 1],
  [1, 1.98, -0.3, 0.12, 0.05, 0.05, 0.05, 0.05, 1],
];

// Le saut du bord, en boule : t, position (b, en S, vers l'eau), hauteur du centre, flexion des hanches, des genoux.
const SAUT = [
  [0, -0.2, SOL + DEBOUT, 0.04, 0.08],
  [0.2, -0.14, SOL + DEBOUT - 0.12, 0.7, 1.15],
  [0.45, 0.22, SOL + DEBOUT + 0.24, 1.75, 2.1],
  [0.72, 0.62, 0.12, 1.9, 2.2],
  [1, 0.72, -0.5, 0.8, 1.2],
];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bosse = (a: number, b: number, x: number) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)));
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const dansLEau = (n: Nageur) => n.etat === "nage" || n.etat === "culbute" || n.etat === "touche" || n.etat === "coulee";
/** Angle ramené entre -π et π. */
const angle = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** Valeurs d'une suite de poses clés (première colonne : le temps), lissées par une spline de Catmull-Rom. */
function courbe(tab: number[][], t: number): number[] {
  const n = tab.length;
  let i = 0;
  while (i < n - 2 && t > tab[i + 1][0]) i++;
  const a = tab[i], b = tab[i + 1], p0 = tab[Math.max(0, i - 1)], p3 = tab[Math.min(n - 1, i + 2)];
  const u = clamp01((t - a[0]) / (b[0] - a[0]));
  const u2 = u * u, u3 = u2 * u;
  return a.map((v1, c) =>
    c === 0 ? t : 0.5 * (2 * v1 + (b[c] - p0[c]) * u + (2 * p0[c] - 5 * v1 + 4 * b[c] - p3[c]) * u2 + (3 * v1 - p0[c] - 3 * b[c] + p3[c]) * u3),
  );
}

// ---------- Trajets des mains, un cycle de bras (y est donné pour le bras droit, s = 1) ----------

const CRAWL: Cle[] = [
  [0.0, 0.6, 0.12, -0.02], // entrée devant l'épaule
  [0.12, 0.6, 0.12, -0.13], // allongement, prise d'appui
  [0.28, 0.32, 0.06, -0.3], // traction sous la poitrine
  [0.45, 0.0, 0.08, -0.24], // poussée
  [0.55, -0.16, 0.15, -0.05], // fin de poussée à la cuisse
  [0.62, -0.13, 0.18, 0.08], // sortie
  [0.78, 0.1, 0.23, 0.15], // retour coude haut
  [0.92, 0.42, 0.16, 0.07],
];

// Sur le dos, z vers le dos du corps pointe vers le fond : le retour du bras se fait en z négatif.
const DOS: Cle[] = [
  [0.0, 0.6, 0.17, 0.02], // entrée derrière la tête
  [0.12, 0.52, 0.26, 0.15],
  [0.3, 0.22, 0.33, 0.18], // traction coude plié, sur le côté
  [0.47, -0.1, 0.22, 0.14], // poussée vers la cuisse
  [0.55, -0.18, 0.16, 0.02],
  [0.66, -0.08, 0.26, -0.25], // retour bras tendu
  [0.76, 0.21, 0.33, -0.34], // bras à la verticale au-dessus de l'épaule (le corps est roulé)
  [0.88, 0.48, 0.28, -0.22],
];

const BRASSE: Cle[] = [
  [0.0, 0.62, 0.05, -0.06], // glisse, bras tendus
  [0.1, 0.58, 0.19, -0.08], // écartement
  [0.2, 0.46, 0.29, -0.12],
  [0.3, 0.3, 0.21, -0.22], // ramené, coudes hauts
  [0.38, 0.25, 0.06, -0.15], // mains jointes sous le menton
  [0.48, 0.47, 0.04, -0.07], // les bras repartent devant
  [0.56, 0.62, 0.05, -0.05],
  [0.8, 0.62, 0.05, -0.06],
];

const PAPILLON: Cle[] = [
  [0.0, 0.58, 0.16, -0.02], // entrée des deux mains, largeur d'épaules
  [0.1, 0.56, 0.22, -0.14],
  [0.25, 0.32, 0.12, -0.3], // traction en trou de serrure
  [0.4, 0.02, 0.07, -0.25],
  [0.5, -0.16, 0.17, -0.06], // fin de poussée aux hanches
  [0.57, -0.15, 0.25, 0.07], // sortie
  [0.7, -0.02, 0.44, 0.13], // retour large, au ras de l'eau
  [0.85, 0.3, 0.42, 0.12],
  [0.95, 0.52, 0.25, 0.05],
];

/** Spline de Catmull-Rom entre a et b (p0 et p3 donnent les tangentes). */
function catmull(p0: Cle, a: Cle, b: Cle, p3: Cle, t: number, s: number): V3 {
  const r: V3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const v0 = p0[c + 1], v1 = a[c + 1], v2 = b[c + 1], v3 = p3[c + 1];
    r[c] = 0.5 * (2 * v1 + (v2 - v0) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (3 * v1 - v0 - 3 * v2 + v3) * t * t * t);
  }
  r[1] *= s;
  return r;
}

/** Position sur un trajet bouclé (un cycle de bras). */
function chemin(cles: Cle[], u: number, s: number): V3 {
  const n = cles.length;
  let i = 0;
  for (let k = 0; k < n; k++) if (cles[k][0] <= u) i = k;
  const a = cles[i];
  const b = cles[(i + 1) % n];
  const ub = i + 1 < n ? b[0] : b[0] + 1;
  return catmull(cles[(i - 1 + n) % n], a, b, cles[(i + 2) % n], clamp01((u - a[0]) / (ub - a[0])), s);
}

/** Position sur un trajet qui ne boucle pas (un virage). */
function trajet(cles: Cle[], u: number, s: number): V3 {
  const n = cles.length;
  let i = 0;
  for (let k = 0; k < n - 1; k++) if (cles[k][0] <= u) i = k;
  const a = cles[i], b = cles[i + 1];
  return catmull(cles[Math.max(i - 1, 0)], a, b, cles[Math.min(i + 2, n - 1)], clamp01((u - a[0]) / (b[0] - a[0])), s);
}

// Virage à deux mains : les deux mains touchent le mur, puis l'une repasse par-dessus l'eau
// (le corps est sur le côté, ce côté-là est en haut), l'autre par-dessous, et les bras se rejoignent devant.
const TOUCHE_HAUT: Cle[] = [
  [0, 0.6, 0.12, 0],
  [0.3, 0.6, 0.12, 0],
  [0.48, 0.32, 0.24, 0.06],
  [0.66, 0.28, 0.36, 0.04],
  [0.84, 0.5, 0.16, -0.02],
  [1, 0.55, 0.07, -0.06],
];
const TOUCHE_BAS: Cle[] = [
  [0, 0.6, 0.12, 0],
  [0.25, 0.6, 0.12, 0],
  [0.42, 0.2, 0.2, -0.1],
  [0.62, 0.02, 0.17, -0.14],
  [0.84, 0.42, 0.1, -0.08],
  [1, 0.55, 0.07, -0.06],
];

const epaule = (s: number): V3 => [0.21, s * 0.13, 0];
const hanche = (s: number): V3 => [-0.2, s * 0.05, 0];

/** Bras de deux segments égaux : on place le coude du côté indiqué par « pole ». */
function bras(ep: V3, cible: V3, pole: V3): [V3, V3] {
  const L = 0.2;
  const dx = cible[0] - ep[0], dy = cible[1] - ep[1], dz = cible[2] - ep[2];
  const d = Math.hypot(dx, dy, dz) || 1e-4;
  const ux = dx / d, uy = dy / d, uz = dz / d;
  const dd = Math.min(d, 2 * L * 0.995);
  const h = Math.sqrt(Math.max(0, L * L - (dd / 2) * (dd / 2)));
  const pd = pole[0] * ux + pole[1] * uy + pole[2] * uz;
  let px = pole[0] - pd * ux, py = pole[1] - pd * uy, pz = pole[2] - pd * uz;
  const pn = Math.hypot(px, py, pz) || 1;
  px /= pn;
  py /= pn;
  pz /= pn;
  const coude: V3 = [ep[0] + (ux * dd) / 2 + px * h, ep[1] + (uy * dd) / 2 + py * h, ep[2] + (uz * dd) / 2 + pz * h];
  const main: V3 = [ep[0] + ux * dd, ep[1] + uy * dd, ep[2] + uz * dd];
  return [coude, main];
}

/**
 * Jambe donnée par ses angles : alpha plie la hanche (la cuisse part vers le ventre),
 * beta plie le genou (le talon remonte vers les fesses), pied tourne la cheville.
 */
function jambe(s: number, alpha: number, beta: number, ecartCuisse: number, ecartPied: number, pied: number, piedCote: number): V3[] {
  const dir = (a: number, lat: number): V3 => {
    const v: V3 = [-Math.cos(a), s * lat, -Math.sin(a)];
    const m = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / m, v[1] / m, v[2] / m];
  };
  const h = hanche(s);
  const dc = dir(alpha, ecartCuisse);
  const genou: V3 = [h[0] + dc[0] * 0.2, h[1] + dc[1] * 0.2, h[2] + dc[2] * 0.2];
  const dj = dir(alpha - beta, ecartPied);
  const cheville: V3 = [genou[0] + dj[0] * 0.2, genou[1] + dj[1] * 0.2, genou[2] + dj[2] * 0.2];
  const dp = dir(alpha - beta - pied, ecartPied + piedCote);
  const orteil: V3 = [cheville[0] + dp[0] * 0.075, cheville[1] + dp[1] * 0.075, cheville[2] + dp[2] * 0.075];
  return [genou, cheville, orteil];
}

/** Rotation de cheville qui garde le pied à plat sur le sol (pointe devant), quel que soit le tangage du corps. */
const piedAPlat = (alpha: number, beta: number, tangage: number) => alpha - beta - Math.PI - tangage;

function profilBrasse(u: number) {
  // poussée après le ciseau de jambes, petite relance pendant les bras
  const ciseau = Math.exp(-Math.pow((u - 0.68) / 0.12, 2));
  const tirage = Math.exp(-Math.pow((u - 0.2) / 0.1, 2));
  return 0.45 + 1.05 * ciseau + 0.45 * tirage;
}

function profilPapillon(u: number) {
  // le corps accélère pendant la traction des deux bras
  return (0.7 + 0.6 * bosse(0.12, 0.55, u)) / 0.85;
}

function copier(p: Pose): Pose {
  const c = (l: V3[]) => l.map((v) => [v[0], v[1], v[2]] as V3);
  return {
    ...p,
    tete: [p.tete[0], p.tete[1], p.tete[2]],
    mains: c(p.mains),
    coudes: c(p.coudes),
    genoux: c(p.genoux),
    chevilles: c(p.chevilles),
    orteils: c(p.orteils),
    ondulation: [p.ondulation[0], p.ondulation[1]],
  };
}

function melanger(a: Pose, b: Pose, t: number): Pose {
  const l = (x: V3[], y: V3[]) => x.map((v, i) => lerp3(v, y[i], t));
  return {
    roulis: lerp(a.roulis, b.roulis, t),
    tangage: lerp(a.tangage, b.tangage, t),
    zc: lerp(a.zc, b.zc, t),
    tete: lerp3(a.tete, b.tete, t),
    teteRoulis: lerp(a.teteRoulis, b.teteRoulis, t),
    mains: l(a.mains, b.mains),
    coudes: l(a.coudes, b.coudes),
    genoux: l(a.genoux, b.genoux),
    chevilles: l(a.chevilles, b.chevilles),
    orteils: l(a.orteils, b.orteils),
    ondulation: [lerp(a.ondulation[0], b.ondulation[0], t), lerp(a.ondulation[1], b.ondulation[1], t)],
  };
}

// Le tronc, du cou aux fesses : position sur l'axe du corps, demi-largeur, demi-épaisseur (en S).
const TRONC: [number, number, number][] = [
  [0.29, 0.05, 0.04],
  [0.255, 0.105, 0.055],
  [0.21, 0.14, 0.065], // épaules
  [0.15, 0.135, 0.068],
  [0.08, 0.112, 0.066],
  [0.01, 0.094, 0.062],
  [-0.05, 0.087, 0.058], // taille
  [-0.11, 0.092, 0.062],
  [-0.17, 0.099, 0.066], // bassin
  [-0.22, 0.092, 0.062],
  [-0.255, 0.068, 0.05],
  [-0.28, 0.03, 0.03],
];
/** Le même, avec une section sur deux : sur un téléphone, la différence ne se voit pas. */
const TRONC_SIMPLE = TRONC.filter((_, i) => i === 1 || i === TRONC.length - 2 || i % 2 === 0);

/** Largeur et épaisseur du tronc à une position donnée sur l'axe du corps. */
function profil(x: number): [number, number] {
  for (let i = 0; i < TRONC.length - 1; i++) {
    const a = TRONC[i], b = TRONC[i + 1];
    if (x <= a[0] && x >= b[0]) {
      const t = (a[0] - x) / (a[0] - b[0]);
      return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    }
  }
  return x > TRONC[0][0] ? [TRONC[0][1], TRONC[0][2]] : [TRONC[TRONC.length - 1][1], TRONC[TRONC.length - 1][2]];
}

export class Bassin {
  private ctx: CanvasRenderingContext2D;
  private g!: Geometrie;
  private nageurs: Nageur[] = [];
  private ecume: Ecume[] = [];
  private S = 80; // longueur d'un nageur en px
  private cote = 160; // taille du calque de chaque nageur, en px
  private flotteurs: Record<string, HTMLCanvasElement> = {};
  private bandes = new Map<string, HTMLCanvasElement>(); // les lignes d'eau toutes prêtes, à chaque moment de la houle
  private ombreLigne: HTMLCanvasElement | null = null;
  private bulleBlanche: HTMLCanvasElement | null = null; // un rond d'écume
  private image = 0;
  private caches: (() => readonly [number, number, number, number][]) | null = null;
  private couvert: readonly [number, number, number, number][] = [];
  /** Appareil à la peine : les nageurs tranquilles sont repeints moins souvent. */
  sobre = false;
  private dpr = 1;
  private eau: RGB = EAU;
  private plages = new Plages();
  private traces: Trace[] = [];
  private cible = 0; // nombre de nageurs voulus dans l'eau
  private attente = 0; // s avant qu'un nouveau nageur arrive au plot
  private requin: Requin | null = null;
  private proie: Nageur | null = null;
  private optRequin: OptionsRequin | null = null;
  private requinAttente = 60; // s avant le prochain passage du requin
  private bonnets: Bonnet[] = [];
  private scene!: Scene;
  private decor: Decor;
  private poissons = new Poissons();
  private evenements: Evenements;
  private corps: Corps[] = []; // tout ce qui remue l'eau en ce moment
  private corpsRequin: Corps = { x: 0, y: 0, vx: 0, vy: 0, danger: true };
  private reserves = new Map<number, Reserve>();
  private chasses = 0; // nageurs qui ont dû quitter la ligne réservée : on ne les remplace pas ailleurs

  constructor(private canvas: HTMLCanvasElement, saison: Saison) {
    this.ctx = canvas.getContext("2d")!;
    this.decor = new Decor(saison);
    this.plages.decor = this.decor;
    this.evenements = new Evenements(saison, {
      scene: () => this.scene,
      nageurs: () => this.nageurs,
      inviter: (c, lane, cote, course) => this.inviter(c, lane, cote, course),
      placesLibres: (cote) => this.placesLibres(cote),
      gerbe: (x, y, n, force) => this.gerbe(x, y, n, force),
      couvert: (cote, y) => this.decor.couvert(cote, y),
      encombre: (cote, lane) => this.decor.occupe(cote, lane),
      reserver: (lane, club, vite) => this.reserver(lane, club, vite),
      liberer: (lane) => this.rendre(lane),
      occupants: (lane) => this.nageurs.filter((n) => n.lane === lane && !n.groupe && !n.partant).length,
      membre: (groupe, lane, cote, rang, o) => this.arrivant(groupe, lane, cote, rang, o),
      installer: (groupe, lane, dir, x, o) => this.installer(groupe, lane, dir, x, o),
      monterAuPlot: (n) => this.monterAuPlot(n),
      sauter: (n) => this.commencerSaut(n),
      pousser: (n) => this.pousser(n),
      sortir: (n) => this.sortirDuMur(n),
      renvoyer: (n) => this.renvoyer(n),
    });
  }

  resize(g: Geometrie, dpr: number, garderNageurs: boolean) {
    this.g = g;
    this.dpr = dpr;
    this.canvas.width = Math.round(g.width * dpr);
    this.canvas.height = Math.round(g.height * dpr);
    const poolW = g.width - 2 * g.wall;
    this.S = Math.max(g.leger ? 70 : 40, Math.min(104, poolW * 0.07, g.laneH * 0.8));
    this.cote = Math.ceil(this.S * 1.9);
    this.scene = { g, S: this.S, dpr };
    this.decor.preparer(this.scene, !garderNageurs);
    this.poissons.preparer(this.scene, !garderNageurs);
    this.evenements.preparer(!garderNageurs);
    this.preparerFlotteurs();
    this.plages.preparer(g, dpr, !garderNageurs);
    if (!garderNageurs) {
      this.requin = null;
      this.proie = null;
      this.bonnets = [];
      this.reserves.clear();
      this.chasses = 0;
      this.peupler();
    } else {
      for (const n of this.nageurs) this.calques(n);
      for (const r of this.reserves.values()) r.housse = null;
      this.requin?.calques(dpr);
    }
  }

  /** Repeint les plages (quand la police des numéros des plots est chargée). */
  repeindrePlages() {
    if (this.g) this.plages.peindre();
  }

  /** Positions des nageurs (outil de mise au point). */
  positions() {
    return this.nageurs.map((n) => ({ x: n.x, y: n.y, nage: n.nage, etat: n.etat, lane: n.lane, t: n.t }));
  }

  /** Mise au point : le prochain nageur qui arrive à un mur sortira de l'eau. */
  forcerSortie() {
    for (const n of this.nageurs) if (n.etat === "nage") n.sortira = true;
  }

  /** Mise au point : un nageur arrive tout de suite au plot. */
  forcerArrivee() {
    this.arrivee();
  }

  /** Le requin d'ESWIM passe de temps en temps ; null : jamais (par exemple quand on réduit les animations). */
  requinPasse(options: OptionsRequin | null) {
    this.optRequin = options;
    this.requin = null;
    this.proie = null;
    if (options) this.requinAttente = options.souvent ? 2.5 : rand(40, 80);
  }

  /** Champions, entraîneurs et surprises de la saison ; null : plus personne ne vient (fond figé). */
  evenementsPassent(options: OptionsEvenements | null) {
    this.evenements.regler(options);
  }

  /** Mise au point : lance tout de suite un événement (« champion », « finale », « lucas », « traineau »…). */
  forcerEvenement(nom: string) {
    return this.evenements.lancer(nom);
  }

  /** Mise au point : le requin arrive dès qu'il trouve un nageur visible. */
  forcerRequin() {
    this.optRequin ??= {};
    this.requinAttente = 0;
  }

  /** Mise au point : où en est le requin. */
  etatRequin() {
    const r = this.requin;
    if (!r) return { attente: this.requinAttente };
    const [bx, by] = r.bouche();
    return { etat: r.etat, t: r.t, bouche: [bx, by], proie: this.proie ? { x: this.proie.x, y: this.proie.y } : null };
  }

  // ---------- Population ----------

  private peupler() {
    const { lanes, width, wall } = this.g;
    this.nageurs = [];
    this.ecume = [];
    this.traces = [];
    const poolW = width - 2 * wall;
    for (let k = 0; k < lanes; k++) {
      // sur un grand bassin, assez de monde pour que ça se double
      const r = Math.random();
      const combien = poolW > 10 * this.S ? (r < 0.06 ? 0 : r < 0.32 ? 1 : r < 0.74 ? 2 : 3) : r < 0.15 ? 0 : r < 0.7 ? 1 : 2;
      const depart = Math.random();
      // le plus souvent bien répartis ; parfois l'un derrière l'autre, le plus rapide derrière : il va doubler
      const ecart = combien === 2 && Math.random() < 0.6 ? -rand(2.4, 4) * (this.S / (2 * poolW)) : 1 / Math.max(1, combien);
      const formes = combien === 2 && ecart < 0 ? [rand(0.78, 0.92), rand(1.1, 1.28)] : null;
      for (let i = 0; i < combien; i++) {
        // à plusieurs dans une ligne : bien espacés, chacun dans sa nage
        const pos = (depart + i * ecart + 1) % 1;
        const dir: 1 | -1 = pos < 0.5 ? 1 : -1;
        const u = pos < 0.5 ? pos * 2 : (pos - 0.5) * 2;
        const marge = this.S * 0.7;
        const x = dir === 1 ? wall + marge + u * (poolW - 2 * marge) : width - wall - marge - u * (poolW - 2 * marge);
        const n = this.creer(k, dir, x, this.yCote(k, dir), pick(NAGES));
        if (formes) {
          n.forme = formes[i];
          this.allure(n, n.nage);
        }
        n.sortira = Math.random() < CHANCE_SORTIE;
        this.nageurs.push(n);
      }
    }
    // un nageur de moins au départ : le premier à arriver plongera dans quelques secondes
    this.cible = this.nageurs.length;
    if (this.nageurs.length > 1) this.nageurs.splice(Math.floor(Math.random() * this.nageurs.length), 1);
    this.attente = rand(1.5, 3.5);
  }

  private creer(lane: number, dir: 1 | -1, x: number, y: number, nage: Nage, champion: Champion | null = null): Nageur {
    const n: Nageur = {
      lane,
      dir,
      x,
      y,
      cap: dir === 1 ? 0 : Math.PI,
      lat: LAT,
      double: null,
      doubleFin: 0,
      serre: false,
      elan: 1,
      forme: rand(0.78, 1.28),
      presse: false,
      nage,
      vitesse: 0,
      cadence: 1,
      phase: Math.random(),
      etat: "nage",
      t: 0,
      xDepart: x,
      yDepart: y,
      yCible: y,
      roulisCulbute: 0,
      roulisDebut: Math.PI,
      roulisFin: 0,
      sens: 1,
      capDepart: 0,
      xMur: 0,
      dDepart: DECLENCHE_TOUCHE,
      couleeTotal: 1,
      couleeReste: 0,
      coups: 0,
      longueurs: 1,
      motif: 2,
      respBras: -1,
      respire: true,
      pose: null as unknown as Pose,
      depuis: null,
      fondu: 0,
      fonduDuree: 0.3,
      rep: { cr: 1, sr: 0, ct: 1, st: 0, ch: 1, sh: 0, zc: 0 },
      monde: null as unknown as Monde,
      mainsZ: [0, 0],
      piedsDehors: false,
      alpha: 1,
      peau: rgb(pick(PEAUX)),
      maillot: rgb(pick(MAILLOTS)),
      bonnet: rgb(pick(BONNETS)),
      unePiece: Math.random() < 0.45,
      img: null as unknown as HTMLCanvasElement,
      ix: null as unknown as CanvasRenderingContext2D,
      sil: null as unknown as HTMLCanvasElement,
      sx: null as unknown as CanvasRenderingContext2D,
      peint: false,
      cache: false,
      ombre: false,
      cote: dir === 1 ? 1 : -1,
      chemin: [],
      apres: "partir",
      sol: SOL,
      amp: 0,
      pret: -1,
      mouille: 0,
      sortira: false,
      partant: false,
      parti: false,
      figee: null,
      efface: 1,
      attache: [0, 0],
      capRel: 0,
      bonnetLache: false,
      champion,
      faites: 0,
      aFaire: champion?.longueurs ?? 0,
      course: null,
      rang: 0,
      booste: 0,
      lisere: champion ? rgb(champion.lisere) : null,
      lutin: !champion && this.decor.saison === "noel" && Math.random() < 0.4,
      taille: champion?.taille ?? 1,
      groupe: null,
      duree: 14,
      nages: [nage],
      finit: "repos",
      but: [x, y],
      capBut: 0,
      gym: null,
      joie: 0,
      apnee: 0,
      outil: null,
      outilA: 0,
      c1: [255, 210, 63],
      c2: [31, 107, 255],
      brassards: false,
      graine: Math.floor(Math.random() * 5),
      glisse: 0,
      corps: { x, y, vx: 0, vy: 0 },
    };
    if (champion) {
      n.peau = rgb(champion.peau);
      n.bonnet = rgb(champion.bonnet);
      n.maillot = rgb(champion.maillot);
      n.unePiece = champion.femme;
      n.presse = true;
    } else if (n.lutin) n.bonnet = [205, 32, 44];
    this.allure(n, nage);
    n.pose = this.poseNage(n);
    this.projeter(n);
    n.mainsZ = n.monde.mains.map((m) => m[2]);
    this.calques(n);
    return n;
  }

  /**
   * Un nouveau nageur arrive par l'allée, du haut ou du bas de l'écran, et va au plot d'une ligne
   * où il y a peu de monde. Il plongera quand la ligne sera libre.
   */
  private arrivee() {
    const cote: Cote = Math.random() < 0.5 ? -1 : 1;
    for (const c of [cote, -cote as Cote]) {
      const libres = this.placesLibres(c).filter((p) => p.monde < (this.g.width > 12 * this.S ? 3 : 2));
      if (!libres.length) continue;
      const moins = Math.min(...libres.map((p) => p.monde));
      this.faireVenir(pick(libres.filter((p) => p.monde === moins)).lane, c, null);
      return;
    }
  }

  /** Les lignes bien visibles à l'écran dont le plot est libre de ce côté, et combien de monde y nage. */
  private placesLibres(cote: Cote): { lane: number; monde: number }[] {
    const g = this.g, libres: { lane: number; monde: number }[] = [];
    // un groupe attend en file dans l'allée : on ne le bouscule pas
    if (this.nageurs.some((n) => n.groupe && !n.partant && n.cote === cote && (n.etat === "marche" || n.etat === "attente"))) return libres;
    for (let k = 0; k < g.lanes; k++) {
      if (this.reserves.has(k)) continue;
      const y = yLigne(g, k);
      if (y < g.laneH * 0.6 || y > g.height - g.laneH * 0.6) continue;
      let monde = 0, plotPris = false;
      for (const n of this.nageurs) {
        if (n.lane !== k || n.partant) continue;
        monde++;
        if (n.cote === cote && (n.etat === "plot" || n.etat === "plongeon" || (n.etat === "marche" && n.apres === "plot"))) plotPris = true;
      }
      if (!plotPris) libres.push({ lane: k, monde });
    }
    return libres;
  }

  /** Un champion vient nager dans cette ligne. */
  private inviter(champion: Champion, lane: number, cote: Cote, course: Course | null): Nageur {
    const n = this.faireVenir(lane, cote, champion);
    n.course = course;
    course?.membres.push(n);
    return n;
  }

  /** Quelqu'un arrive par l'allée et va au plot de cette ligne. */
  private faireVenir(lane: number, cote: Cote, champion: Champion | null, sens?: boolean): Nageur {
    const g = this.g, S = this.S, m = pxm(g);
    const yL = yLigne(g, lane);
    const duHaut = sens ?? yL < g.height / 2;
    // dans l'allée, on marche à droite
    const xA = allee(g, cote) + (duHaut ? -1 : 1) * 0.12 * m;
    const y0 = duHaut ? -0.7 * S : g.height + 0.7 * S;
    const n = this.creer(lane, (-cote) as 1 | -1, xA, y0, pick(["crawl", "brasse", "papillon"] as Nage[]), champion);
    n.cote = cote;
    n.etat = "marche";
    n.cap = duHaut ? Math.PI / 2 : -Math.PI / 2;
    n.cadence = 0;
    n.phase = 0;
    n.chemin = [
      [xA, yL],
      [xEau(g, cote) - cote * B_PLOT * S, yL],
    ];
    n.apres = "plot";
    n.pose = this.poseDebout(n, 0, 0);
    this.projeter(n);
    this.nageurs.push(n);
    return n;
  }

  // ---------- Les lignes réservées ----------

  /** La ligne prend les couleurs du club, et ceux qui y nageaient sortent au prochain mur ; vite : elle l'est déjà. */
  private reserver(lane: number, club: Club, vite: boolean) {
    this.reserves.set(lane, { club, a: vite ? 1 : 0, ouverte: false, housse: null });
    const la = this.nageurs.filter((n) => n.lane === lane && !n.champion && !n.partant);
    this.chasses += la.length;
    if (vite) this.nageurs = this.nageurs.filter((n) => !la.includes(n));
  }

  private rendre(lane: number) {
    const r = this.reserves.get(lane);
    if (r) r.ouverte = true;
    this.chasses = 0; // les nageurs du club reviennent un par un
  }

  private majReserves(dt: number) {
    if (!this.reserves.size) return;
    for (const [k, r] of this.reserves) {
      r.a = clamp01(r.a + (r.ouverte ? -0.6 : 0.8) * dt);
      if (r.ouverte && r.a <= 0) this.reserves.delete(k);
    }
    for (const n of this.nageurs) {
      if (n.groupe || n.champion || n.partant || n === this.proie) continue;
      const r = this.reserves.get(n.lane);
      if (!r || r.ouverte) continue;
      if (dansLEau(n)) {
        n.sortira = true;
        n.booste = Math.max(n.booste, 0.3); // on se dépêche un peu
      } else if ((n.etat === "plot" && n.pret < 0) || (n.etat === "marche" && n.apres === "plot")) this.renvoyer(n);
    }
  }

  /** Il fait demi-tour sur la plage et s'en va par l'allée. */
  private renvoyer(n: Nageur) {
    const g = this.g, haut = n.y < g.height / 2;
    const xA = allee(g, n.cote) + (haut ? 1 : -1) * 0.12 * pxm(g);
    n.etat = "marche";
    n.partant = true;
    n.apres = "partir";
    n.chemin = [[xA, n.y], [xA, haut ? -0.8 * this.S : g.height + 0.8 * this.S]];
  }

  private habiller(n: Nageur, groupe: Groupe, o: Membre) {
    n.groupe = groupe;
    n.bonnet = rgb(o.bonnet ?? groupe.club.bonnet);
    n.maillot = rgb(o.maillot ?? groupe.club.maillot);
    n.unePiece = o.femme ?? Math.random() < 0.5;
    n.taille = o.taille ?? 1;
    n.brassards = !!o.brassards;
    n.graine = o.graine ?? n.graine;
    n.lutin = false;
    n.forme = 1;
    n.sortira = false;
  }

  /** Quelqu'un du groupe arrive par l'allée et prend sa place dans la file (rang 0 : derrière le plot). */
  private arrivant(groupe: Groupe, lane: number, cote: Cote, rang: number, o: Membre): Nageur {
    const n = this.faireVenir(lane, cote, null, o.duHaut);
    this.habiller(n, groupe, o);
    const sens = Math.sign(yLigne(this.g, lane) - n.y) || 1; // la file remonte vers là d'où ils viennent
    n.y -= sens * rang * 0.5 * this.S;
    n.apres = "attendre";
    n.capBut = n.cap;
    n.chemin = [[n.x, yLigne(this.g, lane) - sens * rang * 0.46 * this.S]];
    return n;
  }

  /** Quelqu'un du groupe qui nage déjà (la page s'ouvre au milieu de l'entraînement). */
  private installer(groupe: Groupe, lane: number, dir: 1 | -1, x: number, o: Membre): Nageur {
    const n = this.creer(lane, dir, x, this.yCote(lane, dir), "crawl");
    this.habiller(n, groupe, o);
    n.cote = dir === 1 ? -1 : 1;
    this.allure(n, n.nage);
    this.nageurs.push(n);
    return n;
  }

  private monterAuPlot(n: Nageur) {
    const g = this.g, yL = yLigne(g, n.lane);
    n.etat = "marche";
    n.apres = "plot";
    n.chemin = [[n.x, yL], [xEau(g, n.cote) - n.cote * B_PLOT * this.S, yL]];
  }

  /** Il saute dans l'eau depuis le bord, juste devant lui, puis rejoint sa place. */
  private commencerSaut(n: Nageur) {
    n.etat = "saut";
    n.t = 0;
    n.cap = n.cote < 0 ? 0 : Math.PI;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.2;
  }

  private avancerSaut(n: Nageur, dt: number) {
    const S = this.S, t0 = n.t;
    n.t = Math.min(1, n.t + dt / DUREE_SAUT);
    n.x = xEau(this.g, n.cote) - n.cote * courbe(SAUT, n.t)[1] * S;
    if (t0 < 0.74 && n.t >= 0.74) this.gerbe(n.x, n.y, 26, 1.5 * Math.sqrt(n.taille));
    if (t0 < 0.84 && n.t >= 0.84) this.gerbe(n.x, n.y, 12, 1);
    if (n.t >= 1) this.seReposer(n, 0.6);
  }

  /** Debout dans l'eau. */
  private seReposer(n: Nageur, fondu: number) {
    n.etat = "repos";
    n.t = 0;
    n.double = null;
    n.cadence = 0.5;
    n.depuis = copier(n.pose);
    n.depuis.roulis -= TAU * Math.round(n.depuis.roulis / TAU);
    n.fondu = 0;
    n.fonduDuree = fondu;
    n.capBut = n.cote < 0 ? Math.PI : 0; // vers le mur, et le coach
  }

  private avancerRepos(n: Nageur, dt: number) {
    const S = this.S, m = n.gym;
    let [bx, by] = n.but, cap = n.capBut;
    if (m) {
      if (m.pas === "cote") by += 0.2 * S * Math.sin(TAU * m.u);
      else if (m.pas === "twist") cap += 0.6 * Math.sin(TAU * m.u);
      else if (m.pas === "tour") cap += TAU * lisse(0, 1, m.u);
    }
    const dx = bx - n.x, dy = by - n.y, d = Math.hypot(dx, dy);
    const v = m ? Math.min(1.6 * S, 9 * d) : Math.min(1.05 * S, 2.2 * d);
    if (d > 0.01) {
      n.x += (dx / d) * Math.min(d, v * dt);
      n.y += (dy / d) * Math.min(d, v * dt);
    }
    n.cap += angle(cap - n.cap) * (1 - Math.exp(-(m ? 12 : 4) * dt));
    n.t += dt;
  }

  /** Il pousse sur le mur et repart ; il s'est déjà tourné vers le large. */
  private pousser(n: Nageur) {
    const g = this.g;
    n.dir = (-n.cote) as 1 | -1;
    n.lat = Math.max(-0.1, Math.min(0.34, (n.dir * (n.y - yLigne(g, n.lane))) / g.laneH));
    n.cap = n.dir === 1 ? 0 : Math.PI;
    n.etat = "coulee";
    n.t = 0;
    n.faites = 0;
    n.nage = n.nages[0];
    n.couleeTotal = n.couleeReste = (g.width - 2 * g.wall) * rand(0.06, 0.09);
    n.roulisDebut = 0;
    n.roulisFin = n.nage === "dos" ? Math.PI : 0;
    this.allure(n, n.nage);
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.4;
  }

  /** Du repos, il se hisse sur la plage à l'endroit où il est. */
  private sortirDuMur(n: Nageur) {
    const g = this.g, S = this.S;
    n.dir = n.cote as 1 | -1;
    n.etat = "sortie";
    n.t = T_REPOS;
    n.dDepart = DECLENCHE_TOUCHE;
    n.xMur = xEau(g, n.cote);
    n.yDepart = n.yCible = n.y;
    n.glisse = n.x - (n.xMur + n.dir * courbe(this.tableSortie(n), n.t)[1] * S);
    n.cap = n.dir === 1 ? 0 : Math.PI;
    n.partant = true;
    n.gym = null;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.45;
    this.gerbe(n.xMur - n.dir * 0.25 * S, n.y, 6, 0.7);
  }

  /** Personne n'est en train de sortir au même endroit. */
  private bordLibre(n: Nageur) {
    return !this.nageurs.some((m) => m !== n && m.lane === n.lane && m.etat === "sortie" && m.t < 0.9 && m.cote === n.dir);
  }

  /** Personne près du mur dans cette ligne : on peut plonger. Un champion est moins patient. */
  private ligneLibre(n: Nageur) {
    const xMur = xEau(this.g, n.cote);
    const marge = (n.champion ? Math.max(2.4, 4 - 0.2 * n.t) : 5) * this.S;
    for (const m of this.nageurs) {
      if (m === n || m.lane !== n.lane) continue;
      if (m.etat === "marche" || m.etat === "plot" || m.etat === "attente") continue;
      if (Math.abs(m.x - xMur) < marge) return false;
    }
    return true;
  }

  /** Sur le plot : est-ce le moment de plonger ? Pour une finale, tout le monde part en même temps. */
  private peutPartir(n: Nageur) {
    if (n.groupe) return n.t > 0.35 && n.groupe.peutPlonger(n);
    if (!n.course) return n.t > (n.champion ? 2.2 : 1.4) && this.ligneLibre(n);
    const c = n.course.membres;
    return c.every((m) => m.pret >= 0 || m.etat === "plongeon" || (m.etat === "plot" && m.t > 2.2 && this.ligneLibre(m)));
  }

  /** Allure propre à chaque nage : temps pour une longueur, cadence des bras, rythme de respiration. */
  private allure(n: Nageur, nage: Nage) {
    const poolW = this.g.width - 2 * this.g.wall;
    if (n.groupe) {
      // tout le groupe nage à la même allure ; avec une planche ou un pull-buoy, on va moins vite, et avec des palmes, plus vite
      n.nage = nage;
      n.vitesse = (poolW / n.duree) * n.forme * (nage === "brasse" ? 1 / 0.75 : 1);
      n.cadence = CADENCE[nage] * (n.outil === "planche" ? 0.62 : n.outil === "palmes" ? 0.82 : 0.76) * rand(0.96, 1.04);
      n.motif = nage === "papillon" ? 2 : 3;
      n.coups = 0;
      n.respire = true;
      n.respBras = -1;
      return;
    }
    if (n.champion) {
      const nages = n.champion.nages;
      n.nage = nages[n.faites % nages.length];
      const duree = (n.champion.duree * ALLURE[n.nage]) / Math.min(...nages.map((x) => ALLURE[x]));
      n.vitesse = (poolW / duree) * rand(0.98, 1.02) * (n.nage === "brasse" ? 1 / 0.75 : 1);
      n.cadence = CADENCE[n.nage] * rand(0.97, 1.03);
      n.motif = 2;
      n.coups = 0;
      n.respire = true;
      n.respBras = -1;
      return;
    }
    const duree = nage === "crawl" ? rand(13, 19) : nage === "dos" ? rand(16, 21) : nage === "papillon" ? rand(15, 20) : rand(20, 26);
    n.nage = nage;
    n.vitesse = (poolW / duree) * n.forme;
    n.cadence =
      nage === "crawl" ? rand(0.75, 0.95) : nage === "dos" ? rand(0.6, 0.75) : nage === "papillon" ? rand(0.7, 0.85) : rand(0.6, 0.72);
    n.motif = nage === "papillon" ? (Math.random() < 0.5 ? 1 : 2) : Math.random() < 0.5 ? 2 : 3;
    n.coups = 0;
    n.respire = true;
    n.respBras = -1;
    n.longueurs = 1 + Math.floor(Math.random() * 4);
  }

  /** Au mur, le nageur garde sa nage quelques longueurs (1 à 4, au hasard), puis en prend une autre au hasard. */
  private prochaineNage(n: Nageur) {
    if (n.groupe) {
      n.faites++;
      n.aFaire--;
      this.allure(n, n.nages[n.faites % n.nages.length]);
      return;
    }
    if (n.champion) {
      n.faites++;
      n.aFaire--;
      this.allure(n, n.nage);
      return;
    }
    n.longueurs--;
    if (n.longueurs > 0) return;
    this.allure(n, pick(NAGES.filter((x) => x !== n.nage)));
  }

  /** Derrière un nageur plus lent, on se cale dans ses pieds ; sauf si l'on est décalé sur le côté, pour le doubler. */
  private sillage(n: Nageur, v: number) {
    const S = this.S;
    for (const m of this.nageurs) {
      if (m === n || m.lane !== n.lane || m.dir !== n.dir || !dansLEau(m)) continue;
      const ecart = (m.x - n.x) * n.dir;
      if (ecart <= 0 || ecart >= 3 * S) continue;
      if (Math.abs(m.lat - n.lat) > 0.19) continue; // il passe à côté
      if (ecart > S && m.etat === "nage" && this.moyenne(m) > this.moyenne(n)) continue; // devant, il s'éloigne
      v = Math.min(v, Math.max(0, (m.vitesse * (ecart - 1.15 * S)) / (0.65 * S)));
    }
    return v;
  }

  // ---------- Doubler ----------

  /** Vitesse moyenne sur un cycle de bras (la brasse avance par à-coups). */
  private moyenne(n: Nageur) {
    return n.vitesse * n.elan * (n.nage === "brasse" ? 0.75 : 1);
  }

  private majDepassements(dt: number) {
    const S = this.S;
    for (const n of this.nageurs) n.serre = false;
    for (const n of this.nageurs) {
      if (n.double) {
        const m = n.double, avance = (n.x - m.x) * n.dir;
        n.doubleFin -= dt;
        // doublé d'une bonne longueur, ou l'autre n'est plus là (il a viré, il est sorti, le requin est passé) : on se rabat
        if (avance > 1.3 * S || n.doubleFin < 0 || n.etat !== "nage" || m.dir !== n.dir || !dansLEau(m) || m.parti) n.double = null;
      } else if (n.etat === "nage" && n !== this.proie) {
        this.tenterDeDoubler(n);
      }
      if (!n.double) continue;
      // les autres lui laissent la place, dans son sens comme en face
      for (const m of this.nageurs) {
        if (m === n || m.lane !== n.lane || !dansLEau(m)) continue;
        const d = (m.x - n.x) * n.dir;
        if (d > -1.4 * S && d < (m.dir === n.dir ? 1.9 : 4) * S) m.serre = !m.double;
      }
    }
  }

  /** Quelqu'un de plus lent juste devant : a-t-on la place de le doubler avant le mur, sans personne en face ? */
  private tenterDeDoubler(n: Nageur) {
    const S = this.S, g = this.g;
    const reste = n.dir === 1 ? g.width - g.wall - n.x : n.x - g.wall;
    if (reste < 3.5 * S || (n.sortira && !n.champion) || n.groupe) return;
    // celui de devant, et ceux qui le suivent de trop près pour qu'on se rabatte entre eux
    let devant: Nageur | null = null, loin = 0;
    for (let suite = true; suite; ) {
      suite = false;
      for (const m of this.nageurs) {
        if (m === n || m.lane !== n.lane || m.dir !== n.dir || !dansLEau(m)) continue;
        const d = (m.x - n.x) * n.dir;
        if (d <= loin || d > loin + 2.5 * S) continue;
        if (!devant && d > 2.1 * S) continue;
        if (m.etat !== "nage" || m.double || m === this.proie) return;
        devant = m;
        loin = d;
        suite = true;
        break;
      }
    }
    if (!devant) return;
    const va = n.vitesse * COUP_DE_REIN * (n.nage === "brasse" ? 0.75 : 1), vb = this.moyenne(devant);
    if (va < vb * 1.18) return;
    const T = (loin + 1.3 * S) / (va - vb) + 0.6;
    if (va * T > reste - 1.1 * S) return;
    if (!n.presse && this.croise(n, va, T)) return;
    n.double = devant;
    n.doubleFin = T * 1.8 + 1.5;
  }

  /** Pendant les T prochaines secondes, croisera-t-on quelqu'un en face ? Ceux qui vont virer au bout reviennent vers nous. */
  private croise(n: Nageur, va: number, T: number) {
    const g = this.g, S = this.S, L = g.width - 2 * g.wall;
    const place = (m: Nageur) => (n.dir === 1 ? m.x - g.wall : g.width - g.wall - m.x);
    const s0 = place(n);
    for (const m of this.nageurs) {
      if (m === n || m.lane !== n.lane || m.etat === "marche" || m.etat === "attente" || m.etat === "sortie" || m.etat === "mange") continue;
      const v = this.moyenne(m), sm = place(m);
      const vire = m.etat === "culbute" || m.etat === "touche";
      for (let i = 0; i <= 8; i++) {
        const t = (T * i) / 8;
        let s = sm, enFace = m.dir !== n.dir;
        if (vire) {
          enFace = !enFace;
          s += (enFace ? -1 : 1) * v * t;
        } else if (enFace) s -= v * t;
        else {
          s += v * t;
          if (s > L) {
            s = 2 * L - s;
            enFace = true;
          }
        }
        if (enFace && Math.abs(s - (s0 + va * t)) < 1.5 * S) return true;
      }
    }
    return false;
  }

  /** Sa place dans la ligne : à droite, au milieu quand il double, contre la ligne d'eau quand on le double. */
  private tenirSaPlace(n: Nageur, v: number, dt: number) {
    const S = this.S, g = this.g;
    let but = n.double ? LAT_DOUBLE : n.serre ? LAT_SERRE : LAT;
    if (!n.double && n.lat < LAT - 0.12) {
      // il ne se rabat pas sur quelqu'un qui nage encore à côté de lui
      for (const m of this.nageurs) {
        if (m !== n && m.lane === n.lane && m.dir === n.dir && dansLEau(m) && Math.abs(m.x - n.x) < 1.15 * S) but = n.lat;
      }
    }
    const pas = Math.max(-0.26 * dt, Math.min(0.26 * dt, (but - n.lat) * Math.min(1, 2.6 * dt)));
    n.lat += pas;
    n.y = yLigne(g, n.lane) + n.dir * n.lat * g.laneH;
    // le corps pointe là où il va
    const droit = n.dir === 1 ? 0 : Math.PI;
    const biais = dt > 0 ? Math.atan2((pas / dt) * g.laneH, Math.max(v, 0.5 * S)) : 0;
    n.cap = droit + lerp(angle(n.cap - droit), 1.25 * biais, 1 - Math.exp(-6 * dt));
    n.booste = Math.max(0, n.booste - dt);
    const elan = n.double && n.lat < 0.06 ? COUP_DE_REIN : n.booste > 0 ? 1.25 : 1;
    n.elan += (elan - n.elan) * (1 - Math.exp(-2.5 * dt));
  }

  /** Chaque nageur se dessine dans son propre calque, puis on le pose sur la piscine (et son ombre au fond). */
  private calques(n: Nageur) {
    n.peint = false;
    const taille = Math.ceil(this.cote * this.dpr);
    n.img = document.createElement("canvas");
    n.img.width = n.img.height = taille;
    n.ix = n.img.getContext("2d")!;
    n.sil = document.createElement("canvas");
    n.sil.width = n.sil.height = taille;
    n.sx = n.sil.getContext("2d")!;
  }

  /** On nage à droite de la ligne : vers la droite de l'écran = moitié basse. */
  private yCote(lane: number, dir: 1 | -1) {
    const { top, laneH } = this.g;
    const centre = top + (lane + 0.5) * laneH;
    return centre + dir * laneH * LAT;
  }

  // ---------- Simulation ----------

  update(dt: number) {
    dt = Math.max(0, Math.min(dt, 0.05));
    const { width, wall } = this.g;
    const poolW = width - 2 * wall;
    const S = this.S, ecumeAvant = this.ecume.length;

    // quand quelqu'un est sorti de l'eau, un autre finit par arriver au plot
    const presents = this.nageurs.filter((n) => !n.partant && !n.champion && !n.groupe).length;
    if (presents < this.cible - this.chasses) {
      this.attente -= dt;
      if (this.attente <= 0) {
        this.arrivee();
        this.attente = rand(5, 12);
      }
    }

    this.majRequin(dt);
    this.majReserves(dt);
    this.majDepassements(dt);

    for (const n of this.nageurs) {
      const avant = n.phase;
      n.phase = (n.phase + dt * n.cadence) % 1;

      if (n.etat === "nage") {
        this.compterRespiration(n, avant);
        let v = n.vitesse * n.elan;
        if (n.nage === "brasse") v *= profilBrasse(n.phase);
        else if (n.nage === "papillon") v *= profilPapillon(n.phase);
        v = this.sillage(n, v);
        n.x += n.dir * v * dt;
        this.tenirSaPlace(n, v, dt);
        const reste = n.dir === 1 ? width - wall - n.x : n.x - wall;
        const virageMains = n.nage === "brasse" || n.nage === "papillon";
        if (n.sortira && n !== this.proie && reste <= DECLENCHE_TOUCHE * S) {
          if (n.champion || n.groupe || (this.reserves.has(n.lane) ? this.bordLibre(n) : this.peutSortir())) this.commencerSortie(n, reste);
          n.sortira = false;
        }
        if (n.etat !== "nage") {
          // il sort de l'eau
        } else if (n.groupe && n.finit === "repos" && n.aFaire <= 1 && n.dir === n.cote && reste <= (n.groupe.profondeur + 0.5) * S) {
          this.seReposer(n, 0.8);
          n.groupe.poser(n);
        } else if (virageMains && reste <= DECLENCHE_TOUCHE * S) this.commencerTouche(n, reste);
        else if (!virageMains && reste <= DECLENCHE * S) this.commencerCulbute(n);
      } else if (n.etat === "sortie") {
        this.avancerSortie(n, dt);
      } else if (n.etat === "marche") {
        this.avancerMarche(n, dt);
      } else if (n.etat === "plot") {
        this.avancerPlot(n, dt);
      } else if (n.etat === "plongeon") {
        this.avancerPlongeon(n, dt, poolW);
      } else if (n.etat === "mange") {
        this.avancerMange(n, dt);
      } else if (n.etat === "repos") {
        this.avancerRepos(n, dt);
      } else if (n.etat === "saut") {
        this.avancerSaut(n, dt);
      } else if (n.etat === "attente") {
        n.t += dt;
        n.amp += -n.amp * Math.min(1, dt * 6);
        n.cap += angle(n.capBut - n.cap) * Math.min(1, dt * 5);
      } else if (n.etat === "touche") {
        const t0 = n.t;
        n.t = Math.min(1, n.t + dt / DUREE_TOUCHE);
        // on finit d'arriver au mur, mains tendues, puis on ramène le corps en pivotant
        const d = n.t < 0.25 ? lerp(n.dDepart, 0.63, lisse(0, 0.25, n.t)) : lerp(0.63, 0.49, lisse(0.25, 1, n.t));
        n.x = n.xMur - n.dir * d * S;
        n.y = n.yDepart + (n.yCible - n.yDepart) * lisse(0.3, 1, n.t);
        n.cap = n.capDepart + n.sens * Math.PI * lisse(0.35, 0.9, n.t);
        if (t0 < 0.22 && n.t >= 0.22) {
          // les deux mains touchent le mur en même temps
          for (const h of n.monde.mains) this.gerbe(n.x + h[0], n.y + h[1], 5, 0.7);
        }
        if (n.t >= 1) this.finTouche(n, poolW);
      } else if (n.etat === "culbute") {
        const t0 = n.t;
        n.t = Math.min(1, n.t + dt / DUREE_CULBUTE);
        n.x = n.xDepart + n.dir * DERIVE * S * (1 - (1 - n.t) * (1 - n.t));
        n.y = n.yDepart + (n.yCible - n.yDepart) * lisse(0.25, 1, n.t);
        if (t0 < 0.12 && n.t >= 0.12) {
          const m = n.monde;
          this.gerbe(n.x + m.tete[0], n.y + m.tete[1], 6, 0.85);
        }
        if (n.t >= 1) this.retournement(n, poolW);
      } else {
        const t0 = n.t;
        n.t += dt;
        const v = this.sillage(n, n.vitesse * (1.15 + 1.4 * Math.exp(-n.t / 0.45)));
        n.x += n.dir * v * dt;
        this.tenirSaPlace(n, v, dt);
        n.couleeReste -= v * dt;
        if (t0 < 0.05 && n.t >= 0.05) {
          // poussée sur le mur
          const m = n.monde;
          this.gerbe(n.x + (m.orteils[0][0] + m.orteils[1][0]) / 2, n.y + (m.orteils[0][1] + m.orteils[1][1]) / 2, 7, 0.9);
        }
        if (n.couleeReste <= 0 && n.t > 0.6) this.sortieDeCoulee(n);
      }

      let pose = this.poseActuelle(n);
      if (n.depuis) {
        n.fondu += dt / n.fonduDuree;
        if (n.fondu >= 1) n.depuis = null;
        else pose = melanger(n.depuis, pose, lisse(0, 1, n.fondu));
      }
      n.pose = pose;
      this.projeter(n);
      if (n.etat === "mange") n.alpha *= n.efface;
      this.ecumeNageur(n, dt, avant);
      n.corps.vx = dt > 0 ? (n.x - n.corps.x) / dt : 0;
      n.corps.vy = dt > 0 ? (n.y - n.corps.y) / dt : 0;
      n.corps.x = n.x;
      n.corps.y = n.y;
    }

    // les poissons s'écartent, les feuilles et les ballons sont poussés
    this.corps.length = 0;
    for (const n of this.nageurs) if (dansLEau(n) || n.etat === "plongeon" || n.etat === "repos" || n.etat === "saut") this.corps.push(n.corps);
    if (this.requin) {
      const r = this.requin, c = this.corpsRequin;
      c.x = r.x;
      c.y = r.y;
      c.vx = Math.cos(r.cap) * r.v;
      c.vy = Math.sin(r.cap) * r.v;
      this.corps.push(c);
    }
    this.evenements.update(dt, this.corps);
    this.poissons.update(dt, this.corps);
    this.decor.update(dt, this.corps);

    for (const b of this.bonnets) {
      b.vie += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= Math.exp(-0.7 * dt);
      b.vy *= Math.exp(-0.7 * dt);
      b.ang += dt * 0.25;
    }
    if (this.bonnets.length) this.bonnets = this.bonnets.filter((b) => b.vie < b.max);

    // sur un téléphone, une bulle neuve sur deux, un peu plus grosse
    if (this.g.leger) {
      const neuves = this.ecume.splice(ecumeAvant);
      for (const p of neuves) {
        if (Math.random() < 0.5) continue;
        p.r *= 1.25;
        this.ecume.push(p);
      }
    }
    for (const p of this.ecume) {
      p.vie += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.8 * dt;
      p.vy *= 1 - 1.8 * dt;
      p.r += dt * 6;
    }
    this.ecume = this.ecume.filter((p) => p.vie < p.max);
    if (this.ecume.length > 900) this.ecume.splice(0, this.ecume.length - 900);
    for (const p of this.traces) p.vie += dt;
    this.traces = this.traces.filter((p) => p.vie < p.max);
    if (this.nageurs.some((n) => n.parti)) this.nageurs = this.nageurs.filter((n) => !n.parti);
  }

  private poseActuelle(n: Nageur): Pose {
    switch (n.etat) {
      case "nage":
        return this.poseNage(n);
      case "culbute":
        return this.poseCulbute(n);
      case "touche":
        return this.poseTouche(n);
      case "coulee":
        return this.poseCoulee(n);
      case "sortie":
        return this.poseSortie(n);
      case "marche":
        return this.poseDebout(n, n.phase, n.amp);
      case "plot":
        return this.posePlot(n);
      case "plongeon":
        return this.posePlongeon(n);
      case "mange":
        return this.poseMange(n);
      case "repos":
        return this.poseRepos(n);
      case "attente":
        return this.poseDebout(n, 0, n.amp);
      case "saut":
        return this.poseSaut(n);
    }
  }

  // ---------- Le requin ----------

  /**
   * Le requin choisit un nageur qui nage tout droit, sans personne juste derrière lui, et un moment
   * (dans 3,5 à 6,5 s) où ce nageur sera là où l'eau se voit bien, entre les cartes : au-dessus du
   * catalogue, ou le long d'un mur sur un grand écran. Il arrive du bord de l'écran le plus proche.
   */
  private lancerRequin() {
    const g = this.g, S = this.S, L = 2.1 * S;
    const voit = this.optRequin?.visible ?? (() => true);
    const x0 = g.wall + 0.35 * L, x1 = g.width - g.wall - 0.35 * L;
    // l'endroit de la morsure doit se voir sur une bonne surface, pas seulement par une fente entre deux cartes :
    // toute la ligne du nageur (ou presque), et au moins une partie de l'eau de part et d'autre
    const surface = (x: number, y: number) => {
      if (!voit(x, y)) return 0;
      let ligne = 0, autour = 0;
      for (const dx of [-0.5, -0.25, 0.25, 0.5]) if (voit(x + dx * S, y)) ligne++;
      if (ligne < 3) return 0;
      for (const dy of [-0.2, 0.2]) for (const dx of [-0.5, -0.25, 0, 0.25, 0.5]) if (voit(x + dx * S, y + dy * S)) autour++;
      return autour >= 6 ? 1 + ligne + autour : 0;
    };
    const choix: [Nageur, number, number, number][] = [];
    for (const n of this.nageurs) {
      if (n.etat !== "nage" || n.partant || n.sortira || n.champion || n.groupe || n.double) continue; // ni les champions, ni un groupe qui s'entraîne
      if (n.y < 0.7 * S || n.y > g.height - 0.7 * S) continue;
      const suivi = this.nageurs.some(
        (m) => m !== n && m.lane === n.lane && dansLEau(m) && Math.abs(m.y - n.y) < 0.3 * S && (n.x - m.x) * n.dir > 0 && (n.x - m.x) * n.dir < 3.2 * S,
      );
      if (suivi) continue;
      const reste = n.dir === 1 ? g.width - g.wall - n.x : n.x - g.wall;
      const moyenne = n.nage === "brasse" ? 0.75 : 1; // la brasse avance par à-coups
      let meilleur = 0, tMeilleur = 0, xMeilleur = 0;
      for (let T = 3.5; T <= 6.5; T += 0.5) {
        // il doit encore nager tout droit quand le requin mord (une demi-seconde après la fin de l'approche)
        if (reste < n.vitesse * (T + 0.8) + 1.0 * S) break;
        const xb = n.x + n.dir * n.vitesse * moyenne * (T + 0.5);
        const derriere = xb - n.dir * (0.6 * S + 0.55 * L);
        if (derriere < x0 || derriere > x1) continue;
        const vus = surface(xb, n.y);
        if (vus > meilleur) [meilleur, tMeilleur, xMeilleur] = [vus, T, xb];
      }
      if (meilleur > 0) choix.push([n, tMeilleur, xMeilleur, meilleur]);
    }
    if (!choix.length) return false;
    // parmi les endroits les mieux dégagés
    const top = Math.max(...choix.map((c) => c[3]));
    const [n, T, xb] = pick(choix.filter((c) => c[3] >= top - 2));
    const duHaut = n.y < g.height / 2;
    const depart: [number, number] = [
      Math.min(x1, Math.max(x0, xb - n.dir * rand(1.2, 2.4) * L)),
      duHaut ? -0.8 * L : g.height + 0.8 * L,
    ];
    // il finit son approche juste derrière le nageur, dans son sillage
    this.requin = new Requin(L, S, this.dpr, depart, duHaut ? 1 : -1, T, 0);
    this.proie = n;
    n.sortira = false;
    return true;
  }

  private majRequin(dt: number) {
    if (!this.optRequin) return;
    const r = this.requin;
    if (!r) {
      this.requinAttente -= dt;
      if (this.requinAttente <= 0) {
        const souvent = !!this.optRequin.souvent;
        this.requinAttente = this.lancerRequin() ? (souvent ? rand(14, 20) : rand(120, 240)) : 3;
      }
      return;
    }
    const g = this.g, S = this.S, f = S / 80;
    const n = this.proie;
    const cible = n && n.etat === "nage" ? { x: n.x, y: n.y, dir: n.dir, vitesse: n.vitesse } : null;
    const bornes = { x0: g.wall + 0.35 * r.L, x1: g.width - g.wall - 0.35 * r.L, h: g.height };
    if (r.avancer(dt, cible, bornes) === "croque" && n) this.croquer(n, r);
    if (n && n.etat !== "mange" && r.etat === "depart") this.proie = null; // il a renoncé

    // l'aileron fend l'eau : un sillage en V
    const a = r.aileron();
    if (a.dehors && (r.etat === "approche" || r.etat === "attaque") && Math.random() < dt * 50) {
      const cx = Math.cos(r.cap), cy = Math.sin(r.cap);
      const sg = Math.random() < 0.5 ? 1 : -1, v = rand(8, 24) * f;
      this.ecume.push({ x: a.x, y: a.y, vx: -cy * sg * v - cx * rand(2, 8), vy: cx * sg * v - cy * rand(2, 8), r: rand(1.2, 2.6) * f, vie: 0, max: rand(0.6, 1.2) });
    }
    if (r.etat === "festin" && r.t < 0.9 && Math.random() < dt * 40) {
      // il se débat dans la gueule
      const [bx, by] = r.bouche();
      const ang = Math.random() * TAU, v = rand(10, 30) * f;
      this.ecume.push({ x: bx + rand(-0.25, 0.25) * S, y: by + rand(-0.25, 0.25) * S, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, r: rand(1.4, 3) * f, vie: 0, max: rand(0.4, 0.9), haut: true });
    }
    if (r.etat === "depart" && r.prof < 0.8 && Math.random() < dt * 8) this.bulle(r.x, r.y);
    if (r.etat === "fini") {
      this.requin = null;
      this.proie = null;
    }
  }

  /** Le requin referme la gueule sur le nageur : grande gerbe, et le nageur suit désormais sa tête. */
  private croquer(n: Nageur, r: Requin) {
    const [bx, by] = r.bouche();
    n.etat = "mange";
    n.t = 0;
    n.partant = true;
    n.sortira = false;
    n.depuis = null;
    n.figee = copier(n.pose);
    n.efface = 1;
    n.xDepart = n.x;
    n.yDepart = n.y;
    const a = r.capTete, dx = n.x - bx, dy = n.y - by;
    n.attache = [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)];
    n.capRel = n.cap - a;
    n.bonnetLache = false;
    const f = this.S / 80;
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * TAU, v = rand(14, 60) * f;
      this.ecume.push({ x: bx + rand(-0.15, 0.15) * this.S, y: by + rand(-0.15, 0.15) * this.S, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, r: rand(1.6, 3.6) * f, vie: 0, max: rand(0.6, 1.3), haut: true });
    }
  }

  /** Dans la gueule : il suit la tête du requin qui le secoue, s'enfonce, puis disparaît. Son bonnet remonte. */
  private avancerMange(n: Nageur, dt: number) {
    const r = this.requin;
    n.t = Math.min(1, n.t + dt / 1.1);
    if (r) {
      const [bx, by] = r.bouche();
      const a = r.capTete;
      const k = 1 - lisse(0.25, 1, n.t);
      const ax = n.attache[0] * k, ay = n.attache[1] * k;
      const px = bx + ax * Math.cos(a) - ay * Math.sin(a), py = by + ax * Math.sin(a) + ay * Math.cos(a);
      const [fx, fy] = r.en(0.24, 0);
      const avale = 0.6 * lisse(0.3, 1, n.t);
      n.x = lerp(px, fx, avale);
      n.y = lerp(py, fy, avale);
      n.cap = n.capRel + a;
    }
    n.efface = 1 - lisse(0.45, 1, n.t);
    if (!n.bonnetLache && n.t > 0.5) {
      n.bonnetLache = true;
      this.bonnets.push({ x: n.xDepart, y: n.yDepart, vx: rand(-6, 6), vy: rand(-6, 6), ang: Math.random() * TAU, c: n.bonnet, vie: 0, max: 9 });
    }
    if (n.t >= 1) n.parti = true;
  }

  /** Il se débat, puis s'enfonce. */
  private poseMange(n: Nageur): Pose {
    const f = n.figee ?? n.pose;
    const p = copier(f);
    p.zc = lerp(f.zc, -0.55, lisse(0.1, 0.9, n.t));
    p.roulis = f.roulis + Math.sin(n.t * 30) * 0.4 * (1 - n.t);
    return p;
  }

  // ---------- Sortir de l'eau, marcher, plonger ----------

  /** Pas plus de deux personnes à la fois qui s'en vont, et toujours du monde dans l'eau. */
  private peutSortir() {
    let partants = 0, dedans = 0;
    for (const n of this.nageurs) {
      if (n.groupe) continue;
      if (n.partant) partants++;
      else if (dansLEau(n)) dedans++;
    }
    return partants < 2 && dedans > 1;
  }

  private commencerSortie(n: Nageur, reste: number) {
    const g = this.g;
    n.etat = "sortie";
    n.t = 0;
    n.dDepart = reste / this.S;
    n.xMur = n.dir === 1 ? g.width - g.wall : g.wall;
    n.yDepart = n.y;
    // on sort à côté du plot, du côté de la ligne où l'on nageait
    const yc = yLigne(g, n.lane);
    n.yCible = yc + n.dir * 0.68 * pxm(g);
    n.cote = n.dir === 1 ? 1 : -1;
    n.partant = true;
    n.double = null;
    if (n.course) n.rang = ++n.course.arrives;
    n.groupe?.touche(n);
    n.glisse = 0;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = n.nage === "dos" ? 0.6 : 0.35;
  }

  private avancerSortie(n: Nageur, dt: number) {
    const S = this.S, t0 = n.t;
    n.t = Math.min(1, n.t + dt / DUREE_SORTIE);
    const a = courbe(this.tableSortie(n), n.t)[1];
    n.x = n.xMur + n.dir * a * S + n.glisse * (1 - lisse(T_REPOS, 0.56, n.t));
    n.y = lerp(n.yDepart, n.yCible, lisse(0, 0.4, n.t));
    if (t0 < 0.3 && n.t >= 0.3) this.gerbe(n.xMur - n.dir * 0.25 * S, n.y, 9, 0.9); // le corps sort de l'eau
    if (t0 < 0.62 && n.t >= 0.62) this.gerbe(n.xMur - n.dir * 0.1 * S, n.y, 6, 0.7); // les jambes suivent
    if (n.t < 1) return;
    // debout sur la plage : il s'en va par l'allée, vers le bord de l'écran le plus proche
    const g = this.g, m = pxm(g);
    const versLeHaut = n.y < g.height / 2;
    // pendant un relais, il passe entre les plots et la file de ceux qui attendent
    const xA = n.groupe && n.finit === "sortie" ? xPlage(g, n.cote, 1.24) : allee(g, n.cote) + (versLeHaut ? 1 : -1) * 0.12 * m;
    n.etat = "marche";
    n.chemin = [
      [xA, n.y],
      [xA, versLeHaut ? -0.8 * S : g.height + 0.8 * S],
    ];
    n.apres = "partir";
    n.sol = SOL;
    n.cadence = 0;
    n.phase = 0;
    n.amp = 0;
    n.mouille = 14;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.3;
  }

  private tableSortie(n: Nageur) {
    return SORTIE.map((r, i) => (i === 0 ? [r[0], -n.dDepart, ...r.slice(2)] : r));
  }

  private avancerMarche(n: Nageur, dt: number) {
    const S = this.S;
    const [tx, ty] = n.chemin[0];
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d < 0.03 * S) {
      n.chemin.shift();
      if (n.chemin.length) return;
      if (n.apres === "partir") {
        n.parti = true;
        return;
      }
      if (n.apres === "attendre") {
        n.etat = "attente";
        n.t = 0;
        return;
      }
      n.etat = "plot";
      n.t = 0;
      n.pret = -1;
      n.depuis = copier(n.pose);
      n.fondu = 0;
      n.fonduDuree = 0.4;
      return;
    }
    // on se tourne vers le prochain point, et l'on marche quand on lui fait à peu près face
    const ecart = angle(Math.atan2(dy, dx) - n.cap);
    n.cap += Math.max(-5 * dt, Math.min(5 * dt, ecart));
    const marche = MARCHE * (n.champion ? 1.4 : 1) * S;
    const v = marche * clamp01(Math.cos(ecart) * 1.3 - 0.3);
    const pas = Math.min(d, v * dt);
    n.x += (dx / d) * pas;
    n.y += (dy / d) * pas;
    n.amp += (v / marche - n.amp) * Math.min(1, dt * 6);
    const avant = n.phase;
    n.phase = (n.phase + dt * (n.champion ? 1.2 : 0.95) * Math.max(n.amp, 0.25)) % 1;
    n.sol += (SOL - n.sol) * Math.min(1, dt * 8);
    // les pieds mouillés laissent des traces sur la plage
    if (n.mouille > 0 && n.amp > 0.3) {
      for (const [i, u] of [[0, 0.25], [1, 0.75]]) {
        const passe = avant <= n.phase ? avant < u && u <= n.phase : u > avant || u <= n.phase;
        if (passe) {
          const m = n.monde;
          this.traces.push({
            x: n.x + (m.chevilles[i][0] + m.orteils[i][0]) / 2,
            y: n.y + (m.chevilles[i][1] + m.orteils[i][1]) / 2,
            ang: n.cap,
            vie: 0,
            max: rand(7, 10),
            force: Math.min(1, n.mouille / 8),
          });
          n.mouille--;
        }
      }
    }
  }

  private avancerPlot(n: Nageur, dt: number) {
    n.t += dt;
    n.sol += (HAUT_PLOT - n.sol) * Math.min(1, dt * 7);
    n.cap += angle((n.cote < 0 ? 0 : Math.PI) - n.cap) * Math.min(1, dt * 6);
    if (n.pret < 0) {
      // debout sur le plot, il attend que personne ne soit près du mur dans sa ligne
      if (n.pret < 0 && this.peutPartir(n)) for (const m of n.course?.membres ?? [n]) if (m.etat === "plot" && m.pret < 0) m.pret = 0;
    } else {
      n.pret += dt;
      const k = courbe(MARQUES, lisse(0, DUREE_MARQUES, n.pret));
      n.x = xEau(this.g, n.cote) - n.cote * k[1] * this.S;
      if (n.pret >= DUREE_MARQUES + 0.5) {
        n.etat = "plongeon";
        n.t = 0;
        n.yDepart = n.y;
        n.yCible = this.yCote(n.lane, n.dir);
        n.cap = n.cote < 0 ? 0 : Math.PI;
      }
    }
  }

  private avancerPlongeon(n: Nageur, dt: number, poolW: number) {
    const S = this.S, t0 = n.t;
    n.t = Math.min(1, n.t + dt / DUREE_PLONGEON);
    const v = courbe(PLONGEON, n.t);
    n.x = xEau(this.g, n.cote) - n.cote * v[1] * S;
    n.y = lerp(n.yDepart, n.yCible, lisse(0.15, 1, n.t));
    if (t0 < 0.74 && n.t >= 0.74) {
      const mn = n.monde.mains;
      this.gerbe(n.x + (mn[0][0] + mn[1][0]) / 2, n.y + (mn[0][1] + mn[1][1]) / 2, 10, 1.1);
    }
    if (t0 < 0.86 && n.t >= 0.86) this.gerbe(n.x, n.y, 16, 1.45);
    if (n.t < 1) return;
    // sous l'eau, en flèche : la coulée, comme après un virage
    n.lat = LAT;
    n.etat = "coulee";
    n.t = 0.4;
    n.roulisDebut = 0;
    n.roulisFin = 0;
    n.couleeTotal = n.couleeReste = poolW * rand(0.05, 0.09);
    this.allure(n, n.nage);
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.25;
  }

  private compterRespiration(n: Nageur, avant: number) {
    if (n.nage === "crawl") {
      for (const i of [0, 1]) {
        const a = (avant + i * 0.5) % 1, b = (n.phase + i * 0.5) % 1;
        if (a < 0.6 && b >= 0.6) {
          n.coups++;
          if (n.coups % n.motif === 0) n.respBras = i;
          else if (n.respBras === i) n.respBras = -1;
        }
      }
    } else if (n.nage === "papillon" && n.phase < avant) {
      n.coups++;
      n.respire = n.coups % n.motif === 0;
    }
  }

  private commencerCulbute(n: Nageur) {
    n.etat = "culbute";
    n.t = 0;
    n.xDepart = n.x;
    n.yDepart = n.y;
    n.yCible = this.yCote(n.lane, (n.dir * -1) as 1 | -1);
    // on part sur le ventre (le nageur de dos se retourne pendant son dernier mouvement)
    n.roulisCulbute = Math.round(n.pose.roulis / TAU) * TAU;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = n.nage === "dos" ? 0.45 : 0.28;
    n.piedsDehors = false;
  }

  private commencerTouche(n: Nageur, reste: number) {
    n.etat = "touche";
    n.t = 0;
    n.dDepart = reste / this.S;
    n.xMur = n.dir === 1 ? this.g.width - this.g.wall : this.g.wall;
    n.yDepart = n.y;
    n.yCible = this.yCote(n.lane, (n.dir * -1) as 1 | -1);
    n.capDepart = n.cap;
    // la tête passe du côté de la ligne où l'on va repartir
    n.sens = (n.dir * Math.sign(n.yCible - n.yDepart) || 1) as 1 | -1;
    n.depuis = copier(n.pose);
    n.fondu = 0;
    n.fonduDuree = 0.3;
  }

  /** Fin de la roulade : le nageur regarde de l'autre côté, sur le dos, les pieds au mur. */
  private retournement(n: Nageur, poolW: number) {
    n.dir = (n.dir * -1) as 1 | -1;
    n.lat = LAT;
    n.cap = (n.cap + Math.PI) % TAU;
    n.etat = "coulee";
    n.t = 0;
    n.depuis = null;
    n.couleeTotal = n.couleeReste = poolW * rand(0.1, 0.15);
    n.roulisDebut = Math.PI;
    this.prochaineNage(n);
    n.roulisFin = n.nage === "dos" ? Math.PI : Math.random() < 0.5 ? 0 : TAU;
  }

  /** Fin du virage à deux mains : sur le côté, les pieds au mur, les bras devant. */
  private finTouche(n: Nageur, poolW: number) {
    n.dir = (n.dir * -1) as 1 | -1;
    n.lat = LAT;
    n.cap = (((n.capDepart + n.sens * Math.PI) % TAU) + TAU) % TAU;
    n.etat = "coulee";
    n.t = 0;
    n.depuis = null;
    n.couleeTotal = n.couleeReste = poolW * rand(0.08, 0.12);
    n.roulisDebut = (n.sens * Math.PI) / 2;
    this.prochaineNage(n);
    n.roulisFin = n.nage === "dos" ? n.sens * Math.PI : 0;
  }

  private sortieDeCoulee(n: Nageur) {
    const m = n.monde;
    n.etat = "nage";
    n.phase = 0;
    n.respBras = -1;
    n.sortira = n.groupe ? n.finit === "sortie" && n.aFaire <= 1 : n.champion ? n.aFaire <= 1 : Math.random() < CHANCE_SORTIE;
    const p = copier(n.pose);
    const base = n.nage === "dos" ? Math.PI : 0;
    p.roulis -= TAU * Math.round((p.roulis - base) / TAU);
    n.depuis = p;
    n.fondu = 0;
    n.fonduDuree = 0.35;
    this.gerbe(n.x + m.tete[0], n.y + m.tete[1], 8, 1.1);
  }

  // ---------- Poses ----------

  private poseNage(n: Nageur): Pose {
    if (n.outil === "planche") return this.posePlanche(n);
    if (n.nage === "crawl") return this.poseAlternee(n, CRAWL, false);
    if (n.nage === "dos") return this.poseAlternee(n, DOS, true);
    if (n.nage === "brasse") return this.poseBrasse(n);
    return this.posePapillon(n);
  }

  private jambes(f: (s: number, i: number) => V3[]) {
    const j = [f(1, 0), f(-1, 1)];
    return { genoux: [j[0][0], j[1][0]], chevilles: [j[0][1], j[1][1]], orteils: [j[0][2], j[1][2]] };
  }

  /** Crawl et dos : bras alternés, roulis des épaules, battements de jambes. */
  private poseAlternee(n: Nageur, cles: Cle[], dos: boolean): Pose {
    const u = n.phase;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const i of [0, 1]) {
      const s = i === 0 ? 1 : -1;
      const ui = (u + i * 0.5) % 1;
      const retour = dos ? lisse(0.55, 0.62, ui) * (1 - lisse(0.95, 1, ui)) : lisse(0.55, 0.65, ui) * (1 - lisse(0.9, 1, ui));
      const pole = dos ? lerp3([-0.2, s * 0.3, 1], [0, s, 0], retour) : lerp3([0, s, 0.5], [-0.3, s * 0.7, 1], retour);
      const [c, m] = bras(epaule(s), chemin(cles, ui, s), pole);
      coudes.push(c);
      mains.push(m);
    }
    // un pull-buoy entre les cuisses : les jambes ne battent plus ; des palmes : de grands battements
    const batt = n.outil === "pull" ? 0.12 : n.outil === "palmes" ? 1.5 : 1;
    const j = this.jambes((s, i) => {
      const k = Math.sin(TAU * 3 * u + i * Math.PI) * batt;
      return jambe(s, 0.1 * k, 0.2 * Math.min(1, batt) + 0.25 * Math.max(0, k), 0.03, 0.03, 0, 0);
    });
    let teteRoulis = 0;
    if (!dos && n.respBras >= 0) {
      const ur = (u + n.respBras * 0.5) % 1;
      teteRoulis = (n.respBras === 0 ? 1 : -1) * 1.05 * bosse(0.58, 0.97, ur);
    }
    return {
      roulis: dos ? Math.PI + 0.55 * Math.cos(TAU * (u - 0.3)) : 0.6 * Math.cos(TAU * (u - 0.78)),
      tangage: 0,
      zc: 0,
      tete: dos ? [0.36, 0, -0.03] : [0.36, 0, -0.01],
      teteRoulis,
      mains,
      coudes,
      ...j,
      ondulation: [0, 0],
    };
  }

  /** Les bras tendus sur la planche, la tête hors de l'eau, et de grands battements. */
  private posePlanche(n: Nageur): Pose {
    const u = n.phase;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const [c, m] = bras(epaule(s), [0.58, s * 0.075, 0.03], [0, s, 0.2]);
      coudes.push(c);
      mains.push(m);
    }
    const j = this.jambes((s, i) => {
      const k = Math.sin(TAU * 4 * u + i * Math.PI);
      return jambe(s, 0.16 * k, 0.28 + 0.34 * Math.max(0, k), 0.03, 0.04, 0, 0);
    });
    return {
      roulis: 0.05 * Math.sin(TAU * 4 * u),
      tangage: 0,
      zc: 0,
      tete: [0.36, 0, 0.09],
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0.03, 0],
    };
  }

  /**
   * Debout dans l'eau : on se repose au mur, une main au bord, ou l'on fait du sur-place ; on suit le cours d'aquagym ;
   * on lève les bras quand le club crie son nom ; on met la tête sous l'eau.
   */
  private poseRepos(n: Nageur): Pose {
    const S = this.S, u = n.phase, b = Math.sin(TAU * u), m = n.gym;
    const saute = m ? Math.abs(Math.sin(Math.PI * m.u)) * 0.07 : 0.09 * n.joie * Math.abs(Math.sin(n.t * 8));
    const tg = -1.36 + 0.03 * b;
    const zc = -0.3 + 0.015 * b + saute - 0.3 * n.apnee;
    const xMur = xEau(this.g, n.cote);
    const auMur = !m && Math.abs(n.x - xMur) < 0.5 * S ? lisse(0.25, 0.7, n.t) * lisse(0.5, 0.9, Math.cos(n.cap - (n.cote < 0 ? Math.PI : 0))) : 0;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      // de petits cercles des mains sous l'eau, pour se tenir
      let main: V3 = [0.15, s * (0.27 + 0.05 * Math.sin(TAU * 2 * u)), -0.13 - 0.05 * Math.cos(TAU * 2 * u)];
      let pole: V3 = [-1, s * 0.6, 0];
      if (m) {
        main = this.mainGym(m, s);
        pole = [-0.5, s, 0.2];
      } else if (n.outil === "planche" && n.outilA > 0.4) main = [0.2, s * 0.08, -0.25];
      else if (s === n.cote && auMur > 0) {
        const bord = this.versCorps(tg, n.cap, zc, [xMur + n.cote * 0.06 * S - n.x, 0.03 * S, 0.05 * S]);
        main = lerp3(main, bord, auMur);
      }
      if (n.joie > 0) main = lerp3(main, [0.52, s * (0.19 + 0.05 * Math.sin(n.t * 11 + s)), -0.03], n.joie);
      const [c, h] = bras(epaule(s), main, pole);
      coudes.push(c);
      mains.push(h);
    }
    const j = this.jambes((s, i) => {
      const k = Math.sin(TAU * u + i * Math.PI);
      return jambe(s, 0.45 + 0.2 * k, 1 + 0.3 * k, 0.07, 0.12, 0, 0.3);
    });
    return { roulis: 0, tangage: tg, zc, tete: [0.37, 0, -0.01], teteRoulis: 0, mains, coudes, ...j, ondulation: [0, 0] };
  }

  /** Où va une main dans chaque pas du cours (repère du corps debout : x vers le haut, z vers le dos). La prof fait pareil. */
  private mainGym(m: { pas: PasGym; u: number }, s: number): V3 {
    const o = 0.5 - 0.5 * Math.cos(TAU * m.u), w = Math.sin(TAU * m.u);
    switch (m.pas) {
      case "bras":
        return lerp3([0.12, s * 0.42, -0.04], [0.56, s * 0.11, -0.04], o);
      case "ciseaux":
        return lerp3([0.2, -s * 0.07, -0.35], [0.2, s * 0.44, -0.08], o);
      case "twist":
        return [0.2, s * 0.14, -0.25];
      case "cote":
        return [0.2, s * 0.2 + 0.2 * w, -0.24];
      case "halteres": {
        const k = Math.max(0, s * w);
        return lerp3([0.18, s * 0.24, -0.14], [0.5, s * 0.15, -0.2], k);
      }
      case "tour":
        return [0.21, s * 0.43, -0.04];
    }
  }

  /** Le saut du bord, en boule, les bras autour des genoux. */
  private poseSaut(n: Nageur): Pose {
    const [t, , zc, aH, aG] = courbe(SAUT, n.t);
    const boule = lisse(0.28, 0.45, t) * (1 - lisse(0.75, 1, t)), elan = bosse(0.1, 0.45, t);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const libre: V3 = lerp3([-0.15, s * 0.17, 0.02], [0.45, s * 0.2, -0.1], elan);
      const [c, h] = bras(epaule(s), lerp3(libre, [0, s * 0.11, -0.24], boule), [0, s, 0.3]);
      coudes.push(c);
      mains.push(h);
    }
    const j = this.jambes((s) => jambe(s, aH, aG, 0.05, 0.03, 0, 0));
    return { roulis: 0, tangage: -1.45, zc, tete: [0.36, 0, -0.03], teteRoulis: 0, mains, coudes, ...j, ondulation: [0, 0] };
  }

  private poseBrasse(n: Nageur): Pose {
    const u = n.phase;
    const leve = bosse(0.2, 0.5, u);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const [c, m] = bras(epaule(s), chemin(BRASSE, u, s), [0.1, s, 0.6]);
      coudes.push(c);
      mains.push(m);
    }
    // jambes : talons aux fesses, pieds tournés vers l'extérieur, puis le fouet qui ramène les pieds
    const ramene = lisse(0.35, 0.55, u) - lisse(0.55, 0.7, u);
    const fouet = bosse(0.52, 0.72, u);
    const j = this.jambes((s) => jambe(s, 0.45 * ramene, 2 * ramene, 0.04 + 0.12 * ramene, 0.04 + 0.4 * ramene + 0.5 * fouet, -ramene, 0.9 * ramene));
    return {
      roulis: 0,
      tangage: 0,
      zc: 0,
      tete: [0.37 + 0.02 * leve, 0, 0.13 * leve - 0.01],
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0.05 * leve, -0.02 * leve],
    };
  }

  private posePapillon(n: Nageur): Pose {
    const u = n.phase;
    const retour = lisse(0.5, 0.6, u) * (1 - lisse(0.92, 1, u));
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const [c, m] = bras(epaule(s), chemin(PAPILLON, u, s), lerp3([0, s, 0.5], [0, s * 0.4, 1], retour));
      coudes.push(c);
      mains.push(m);
    }
    // deux coups de jambes en dauphin par cycle, le corps ondule
    const k = Math.sin(TAU * 2 * u + 0.6);
    const j = this.jambes((s) => jambe(s, 0.22 * k, 0.35 + 0.35 * Math.max(0, -k), 0.02, 0.02, 0, 0));
    const leve = n.respire ? bosse(0.42, 0.8, u) : 0;
    return {
      roulis: 0,
      tangage: 0,
      zc: 0,
      tete: [0.37 + 0.03 * leve, 0, 0.14 * leve - 0.01],
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0.05 * Math.sin(TAU * u) + 0.04 * leve, 0.05 * Math.sin(TAU * u - 1.8)],
    };
  }

  /** La roulade : la tête plonge, le corps s'enroule et tourne d'un demi-tour vers l'avant. */
  private poseCulbute(n: Nageur): Pose {
    const t = n.t;
    const alpha = t < 0.45 ? 2.2 * Math.sin(((t / 0.45) * Math.PI) / 2) : lerp(2.2, 1.6, (t - 0.45) / 0.55);
    const beta = t < 0.4 ? 2.5 * Math.sin(((t / 0.4) * Math.PI) / 2) : lerp(2.5, 1.75, (t - 0.4) / 0.6);
    const m = lisse(0.4, 1, t);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      // les mains restent aux hanches, puis viennent se placer près de la tête pour la poussée
      const A: V3 = [-0.18, s * 0.15, -0.03], B: V3 = [0.08, s * 0.19, -0.3], C: V3 = [0.55, s * 0.07, -0.06];
      const cible = m < 0.5 ? lerp3(A, B, m * 2) : lerp3(B, C, m * 2 - 1);
      const [c, h] = bras(epaule(s), cible, [0.2, s * 0.4, -1]);
      coudes.push(c);
      mains.push(h);
    }
    const j = this.jambes((s) => jambe(s, alpha, beta, 0.03, 0.02, 0, 0));
    return {
      roulis: n.roulisCulbute,
      tangage: (Math.PI * (1 - Math.cos(Math.PI * t))) / 2,
      zc: -0.3 * Math.sin((Math.min(1, t / 0.6) * Math.PI) / 2),
      tete: [0.33, 0, -0.06],
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [-0.03 * bosse(0, 1, t), 0],
    };
  }

  /** Virage à deux mains (brasse, papillon). */
  private poseTouche(n: Nageur): Pose {
    const t = n.t, sg = n.sens;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const haut = s === sg;
      const [c, h] = bras(epaule(s), trajet(haut ? TOUCHE_HAUT : TOUCHE_BAS, t, s), haut ? [0, s, 0.6] : [0.2, s * 0.4, -1]);
      coudes.push(c);
      mains.push(h);
    }
    // les genoux remontent sous le corps pendant qu'il pivote, puis les pieds se posent au mur
    const repli = lisse(0.3, 0.7, t), serre = bosse(0.35, 0.9, t);
    const j = this.jambes((s) => jambe(s, 1.6 * repli + 0.3 * serre, 1.75 * repli + 0.5 * serre, 0.03, 0.02, 0, 0));
    const leve = bosse(0.1, 0.55, t); // on respire au mur
    return {
      roulis: ((sg * Math.PI) / 2) * lisse(0.35, 0.75, t),
      tangage: 0,
      zc: -0.3 * lisse(0.55, 1, t),
      tete: lerp3([0.37 + 0.02 * leve, 0, 0.13 * leve - 0.01], [0.33, 0, -0.06], lisse(0.6, 1, t)),
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0.04 * leve, -0.02 * leve],
    };
  }

  /** Poussée sur le dos, bras en flèche, ondulations sous l'eau, et l'on se remet sur le ventre. */
  private poseCoulee(n: Nageur): Pose {
    const tau = n.t;
    const p = lisse(0, 0.32, tau);
    const battement = lisse(0.35, 0.6, tau);
    const k = Math.sin(TAU * 2.3 * (tau - 0.35));
    const alpha = lerp(1.6, 0, p) + 0.2 * k * battement;
    const beta = lerp(1.75, 0, p) + 0.3 * Math.max(0, -k) * battement;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const [c, h] = bras(epaule(s), lerp3([0.55, s * 0.07, -0.06], [0.64, s * 0.03, 0], p), [0.2, s * 0.4, -1]);
      coudes.push(c);
      mains.push(h);
    }
    const j = this.jambes((s) => jambe(s, alpha, beta, 0.03, 0.02, 0, 0));
    const avance = 1 - n.couleeReste / n.couleeTotal;
    return {
      roulis: lerp(n.roulisDebut, n.roulisFin, lisse(0.25, 1.2, tau)),
      tangage: 0,
      zc: -0.3 + 0.22 * lisse(0.3, 1, avance),
      tete: lerp3([0.33, 0, -0.06], [0.34, 0, -0.01], p),
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0.03 * k * battement, -0.03 * k * battement],
    };
  }

  /** Debout sur la plage ou sur un plot ; amp : 0 à l'arrêt, 1 en marchant. */
  private poseDebout(n: Nageur, u: number, amp: number): Pose {
    const tg = -Math.PI / 2 + 0.05 + 0.04 * amp;
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      // le bras balance à l'opposé de la jambe du même côté
      const phi = TAU * u + (s === 1 ? 0 : Math.PI);
      // les copains encouragent celui qui nage, bras en l'air
      const cible: V3 = [-0.15, s * 0.17, 0.02 + 0.15 * amp * Math.sin(phi)];
      const [c, h] = bras(epaule(s), n.joie > 0 ? lerp3(cible, [0.5, s * (0.24 + 0.05 * Math.sin(n.t * 10 + s)), -0.05], n.joie) : cible, [0, s * 0.25, 1]);
      coudes.push(c);
      mains.push(h);
    }
    const j = this.jambes((s, i) => {
      const phi = TAU * u + (i ? Math.PI : 0);
      const a = 0.42 * amp * Math.sin(phi);
      const b = 0.06 + amp * (0.05 + 0.6 * Math.max(0, Math.cos(phi)) ** 2);
      return jambe(s, a, b, 0.015, 0.03, piedAPlat(a, b, tg), 0);
    });
    return {
      roulis: 0,
      tangage: tg,
      zc: n.sol + DEBOUT - 0.015 * amp * Math.abs(Math.cos(TAU * u)),
      tete: [0.37, 0, -0.01],
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0, 0],
    };
  }

  /** Sortie par le mur : mains sur le bord, on se hisse, un genou sur la plage, on se relève. */
  private poseSortie(n: Nageur): Pose {
    const t = n.t, S = this.S;
    const [, , zc, tg, aR, bR, aL, bL] = courbe(this.tableSortie(n), t);
    // les mains se posent juste après la grille, puis plus loin sur la plage pour finir de sortir
    const aMain = lerp(0.1, 0.36, lisse(0.55, 0.63, t));
    const zMain = (SOL + 0.015 + 0.1 * bosse(0.55, 0.63, t)) * S;
    const surBord = lisse(0.1, 0.2, t) * (1 - lisse(0.76, 0.92, t));
    const lx = -Math.sin(n.cap), ly = Math.cos(n.cap);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const bord = this.versCorps(tg, n.cap, zc, [
        n.xMur + n.dir * aMain * S + s * lx * 0.2 * S - n.x,
        n.yCible + s * ly * 0.2 * S - n.y,
        zMain,
      ]);
      const libre: V3 = t < 0.5 ? [0.6, s * 0.1, 0.02] : [-0.15, s * 0.17, 0.02];
      const [c, h] = bras(epaule(s), lerp3(libre, bord, surBord), [0, s * 0.45, 1]);
      coudes.push(c);
      mains.push(h);
    }
    const plat = lisse(0.8, 1, t);
    const j = this.jambes((s, i) => {
      const a = i ? aL : aR, b = i ? bL : bR;
      return jambe(s, a, b, 0.03, 0.03, lerp(0, piedAPlat(a, b, tg), plat), 0);
    });
    return { roulis: 0, tangage: tg, zc, tete: [0.36, 0, -0.01], teteRoulis: 0, mains, coudes, ...j, ondulation: [0, 0] };
  }

  /** Où vont les mains au départ : elles tiennent l'avant du plot, rapprochées (repère du corps). */
  private mainAuPlot(n: Nageur, s: number, tg: number, zc: number): V3 {
    const g = this.g, S = this.S;
    const xb = xEau(g, n.cote) - n.cote * PLOT_AVANCE * pxm(g);
    const lx = -Math.sin(n.cap), ly = Math.cos(n.cap);
    return this.versCorps(tg, n.cap, zc, [xb + s * lx * 0.08 * S - n.x, yLigne(g, n.lane) + s * ly * 0.08 * S - n.y, HAUT_PLOT * S]);
  }

  /** Sur le plot : debout, puis « à vos marques », penché vers l'eau, un pied devant, un pied sur la cale. */
  private posePlot(n: Nageur): Pose {
    const k = n.pret < 0 ? 0 : lisse(0, DUREE_MARQUES, n.pret);
    const [, , h, tg, aR, bR, aL, bL] = courbe(MARQUES, k);
    const zc = n.sol + h;
    const surPlot = lisse(0.3, 0.85, k);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      // un champion salue le public en attendant
      const salue = n.champion && s === 1 ? lisse(0.3, 0.7, n.t) * (1 - lisse(0, 0.3, k)) : 0;
      const libre = lerp3([-0.15, s * 0.17, 0.02], [0.42, 0.36, 0.06 + 0.12 * Math.sin(n.t * 9)], salue);
      const cible = surPlot > 0 ? lerp3(libre, this.mainAuPlot(n, s, tg, zc), surPlot) : libre;
      const [c, hd] = bras(epaule(s), cible, [0, s * 0.35, 1]);
      coudes.push(c);
      mains.push(hd);
    }
    const j = this.jambes((s, i) => {
      const a = i ? aL : aR, b = i ? bL : bR;
      return jambe(s, a, b, 0.02, 0.03, piedAPlat(a, b, tg), 0);
    });
    return {
      roulis: 0,
      tangage: tg,
      zc,
      tete: lerp3([0.37, 0, -0.01], [0.35, 0, -0.04], k),
      teteRoulis: 0,
      mains,
      coudes,
      ...j,
      ondulation: [0, 0],
    };
  }

  /** Le plongeon : les jambes poussent, les bras partent devant en flèche, on entre dans l'eau tête la première. */
  private posePlongeon(n: Nageur): Pose {
    const [t, , zc, tg, aR, bR, aL, bL, br] = courbe(PLONGEON, n.t);
    const mains: V3[] = [], coudes: V3[] = [];
    for (const s of [1, -1]) {
      const cible = lerp3(this.mainAuPlot(n, s, tg, zc), [0.64, s * 0.03, 0], clamp01(br));
      const [c, h] = bras(epaule(s), cible, [0, s * 0.5, 0.6]);
      coudes.push(c);
      mains.push(h);
    }
    const tendu = lisse(0.08, 0.3, t);
    const j = this.jambes((s, i) => {
      const a = i ? aL : aR, b = i ? bL : bR;
      return jambe(s, a, b, 0.02, 0.02, lerp(piedAPlat(a, b, tg), 0, tendu), 0);
    });
    return { roulis: 0, tangage: tg, zc, tete: [0.34, 0, -0.04], teteRoulis: 0, mains, coudes, ...j, ondulation: [0, 0] };
  }

  // ---------- Projection : du repère du corps à la piscine vue du dessus ----------

  /**
   * L'inverse de « vers » : un point de la piscine (px autour du nageur, z en px au-dessus de l'eau)
   * ramené dans le repère du corps (en S), pour un corps sans roulis.
   */
  private versCorps(tangage: number, cap: number, zc: number, w: V3): V3 {
    const S = this.S;
    const ch = Math.cos(cap), sh = Math.sin(cap), ct = Math.cos(tangage), st = Math.sin(tangage);
    const Z = w[2] - zc * S;
    const x2 = w[0] * ch + w[1] * sh, y1 = -w[0] * sh + w[1] * ch;
    return [(x2 * ct - Z * st) / S, y1 / S, (x2 * st + Z * ct) / S];
  }

  private vers(r: Repere, v: V3): V3 {
    const S = this.S;
    const y1 = v[1] * r.cr - v[2] * r.sr, z1 = v[1] * r.sr + v[2] * r.cr;
    const x2 = v[0] * r.ct + z1 * r.st, z2 = -v[0] * r.st + z1 * r.ct;
    return [(x2 * r.ch - y1 * r.sh) * S, (x2 * r.sh + y1 * r.ch) * S, z2 * S + r.zc];
  }

  private axe(r: Repere, v: V3): V3 {
    const y1 = v[1] * r.cr - v[2] * r.sr, z1 = v[1] * r.sr + v[2] * r.cr;
    const x2 = v[0] * r.ct + z1 * r.st, z2 = -v[0] * r.st + z1 * r.ct;
    return [x2 * r.ch - y1 * r.sh, x2 * r.sh + y1 * r.ch, z2];
  }

  private projeter(n: Nageur) {
    const p = n.pose, r = n.rep, S = this.S;
    r.cr = Math.cos(p.roulis);
    r.sr = Math.sin(p.roulis);
    r.ct = Math.cos(p.tangage);
    r.st = Math.sin(p.tangage);
    r.ch = Math.cos(n.cap);
    r.sh = Math.sin(n.cap);
    r.zc = p.zc * S;
    const [o1, o2] = p.ondulation;
    const haut = (v: V3): V3 => this.vers(r, [v[0], v[1], v[2] + o1]);
    const bas = (v: V3): V3 => this.vers(r, [v[0], v[1], v[2] + o2]);
    const m: Monde = {
      ex: this.axe(r, [1, 0, 0]),
      ey: this.axe(r, [0, 1, 0]),
      ez: this.axe(r, [0, 0, 1]),
      tronc: this.vers(r, [0, 0, (o1 + o2) / 2]),
      cou: haut([0.27, 0, 0]),
      tete: haut(p.tete),
      epaules: [haut(epaule(1)), haut(epaule(-1))],
      coudes: p.coudes.map(haut),
      mains: p.mains.map(haut),
      hanches: [bas(hanche(1)), bas(hanche(-1))],
      genoux: p.genoux.map(bas),
      chevilles: p.chevilles.map(bas),
      orteils: p.orteils.map(bas),
    };
    n.monde = m;
    // plus le nageur est au fond, plus on voit l'eau à travers lui
    const zmax = Math.max(m.tete[2], m.tronc[2], m.mains[0][2], m.mains[1][2], m.orteils[0][2], m.orteils[1][2]);
    n.alpha = 0.62 + 0.38 * lisse(-0.24 * S, -0.05 * S, zmax);
  }

  // ---------- Écume ----------

  private ecumeNageur(n: Nageur, dt: number, avant: number) {
    const m = n.monde, S = this.S;
    if (n.etat === "repos") {
      // de petits remous autour des épaules ; des bulles quand la tête est sous l'eau
      if (Math.random() < dt * (n.gym || n.joie > 0.3 ? 14 : 2.5)) {
        const a = Math.random() * TAU, R = rand(0.14, 0.26) * S * n.taille;
        this.ecume.push({ x: n.x + R * Math.cos(a), y: n.y + R * Math.sin(a), vx: 9 * Math.cos(a), vy: 9 * Math.sin(a), r: rand(1, 2.1) * (S / 80), vie: 0, max: rand(0.4, 0.9) });
      }
      if (n.joie > 0.6 && Math.random() < dt * 5) this.gerbe(n.x + rand(-0.3, 0.3) * S, n.y + rand(-0.25, 0.25) * S, 6, 0.9);
      if (n.apnee > 0.5 && Math.random() < dt * 16) this.bulle(n.x, n.y);
    }
    for (const i of [0, 1]) {
      const z = m.mains[i][2], z0 = n.mainsZ[i];
      if (n.etat === "nage" || n.etat === "touche" || n.gym) {
        const x = n.x + m.mains[i][0] * n.taille, y = n.y + m.mains[i][1] * n.taille;
        if (z0 >= 0 && z < 0) this.gerbe(x, y, n.nage === "papillon" ? 6 : 5, 0.7); // la main entre dans l'eau
        else if (z0 < 0 && z >= 0) this.gerbe(x, y, 3, 0.45); // elle en sort
      }
      n.mainsZ[i] = z;
    }
    const px = n.x + (n.taille * (m.orteils[0][0] + m.orteils[1][0])) / 2;
    const py = n.y + (n.taille * (m.orteils[0][1] + m.orteils[1][1])) / 2;

    if (n.etat === "nage") {
      const u = n.phase;
      if (n.nage === "crawl" || n.nage === "dos") {
        // battements de jambes : mousse continue aux pieds
        if (Math.random() < dt * (n.outil === "pull" ? 5 : n.outil ? 75 : 40)) {
          this.ecume.push({ x: px, y: py + rand(-0.05, 0.05) * S, vx: -n.dir * rand(4, 14), vy: rand(-10, 10), r: rand(1.2, 2.6) * (S / 80), vie: 0, max: rand(0.6, 1.3) });
        }
      } else if (n.nage === "papillon") {
        if ((avant < 0.05 && u >= 0.05) || (avant < 0.55 && u >= 0.55)) this.gerbe(px, py, 6, 0.85);
      } else if (avant < 0.6 && u >= 0.6) {
        this.gerbe(px, py, 7, 0.8);
      }
      // vague d'étrave devant la tête
      if (Math.random() < dt * 14) {
        const hx = n.x + m.tete[0] + m.ex[0] * S * 0.12, hy = n.y + m.tete[1] + m.ex[1] * S * 0.12;
        this.ecume.push({ x: hx + rand(-0.1, 0.1) * S, y: hy + rand(-0.1, 0.1) * S, vx: rand(-6, 6), vy: rand(-12, 12), r: rand(1, 2) * (S / 80), vie: 0, max: rand(0.4, 0.8) });
      }
    } else if (n.etat === "culbute") {
      // les pieds passent par-dessus l'eau
      let haut = -Infinity;
      for (const i of [0, 1]) {
        const o = m.orteils[i];
        haut = Math.max(haut, o[2]);
        if (o[2] > -0.03 * S && Math.random() < dt * 45) {
          this.ecume.push({ x: n.x + o[0], y: n.y + o[1], vx: rand(-14, 14), vy: rand(-14, 14), r: rand(1.4, 2.8) * (S / 80), vie: 0, max: rand(0.5, 1) });
        }
      }
      const dehors = haut > -0.02 * S;
      if (dehors && !n.piedsDehors) this.gerbe(px, py, 9, 1.05);
      n.piedsDehors = dehors;
      if (Math.random() < 0.3) this.bulle(n.x + m.tete[0], n.y + m.tete[1]);
    } else if (n.etat === "touche") {
      if (n.t > 0.6 && Math.random() < 0.25) this.bulle(n.x + m.tete[0], n.y + m.tete[1]);
    } else if (n.etat === "coulee") {
      if (Math.random() < 0.25) {
        if (Math.random() < 0.5) this.bulle(px, py);
        else this.bulle(n.x + m.tete[0], n.y + m.tete[1]);
      }
    } else if (n.etat === "sortie") {
      // l'eau ruisselle du corps qui sort, contre le mur
      if (n.t > 0.25 && n.t < 0.8 && Math.random() < dt * 30) {
        const x = n.xMur - n.dir * rand(0.02, 0.12) * S, y = n.y + rand(-0.18, 0.18) * S;
        this.ecume.push({ x, y, vx: -n.dir * rand(2, 10), vy: rand(-8, 8), r: rand(1, 2.2) * (S / 80), vie: 0, max: rand(0.5, 1) });
      }
    } else if (n.etat === "plongeon" && n.t > 0.8 && Math.random() < 0.4) {
      this.bulle(n.x + m.tete[0], n.y + m.tete[1]);
    } else if (n.etat === "mange" && n.t < 0.9 && Math.random() < 0.5) {
      this.bulle(n.x + m.tete[0], n.y + m.tete[1]);
    }
  }

  private gerbe(x: number, y: number, n: number, force: number) {
    const f = (this.S / 80) * force;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = rand(10, 34) * f;
      this.ecume.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.2, 3) * f, vie: 0, max: rand(0.5, 1.1) });
    }
  }

  private bulle(x: number, y: number) {
    this.ecume.push({ x: x + rand(-3, 3), y: y + rand(-4, 4), vx: rand(-3, 3), vy: rand(-3, 3), r: rand(0.8, 1.6), vie: 0, max: rand(0.5, 1) });
  }

  // ---------- Rendu ----------

  /** nuit : 0 en plein jour, 1 la nuit (entre les deux pendant le passage de l'un à l'autre). */
  /** Ce qui cache l'eau en ce moment : des rectangles [gauche, haut, droite, bas]. */
  cacher(caches: () => readonly [number, number, number, number][]) {
    this.caches = caches;
  }

  /** Rien de ce qui est à moins de (rx, ry) de ce point ne se voit : une carte le couvre en entier. */
  private estCache(x: number, y: number, rx: number, ry: number) {
    return this.couvert.some(([g, h, d, b]) => x - rx > g && x + rx < d && y - ry > h && y + ry < b);
  }

  /** tout : peindre aussi ce que les cartes cachent (image figée, sur laquelle la page peut défiler). */
  draw(t: number, nuit = 0, tout = false) {
    const { ctx, g } = this;
    this.couvert = tout ? [] : (this.caches?.() ?? []);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, g.width, g.height);
    this.eau = lerp3(EAU, EAU_NUIT, nuit);

    this.plages.dessiner(ctx, nuit);
    this.dessinerHousses(nuit);
    this.dessinerTraces();
    this.dansLeBassin(() => {
      this.poissons.dessiner(ctx, this.eau, nuit);
      this.decor.dessinerEau(ctx, t, nuit);
    });
    // quand il y a du monde, on ne repeint les nageurs qu'une image sur deux (ils avancent quand même à chaque image),
    // sauf dans les gestes rapides, et jamais ceux qui sont hors de l'écran ou cachés par une carte
    this.image++;
    const S0 = this.S, une = this.sobre ? 3 : this.nageurs.length > 10 ? 2 : 1;
    this.nageurs.forEach((n, i) => {
      if (n.y < -S0 || n.y > g.height + S0) return;
      n.cache = this.estCache(n.x, n.y, S0 * n.taille, 0.8 * S0 * n.taille);
      if (n.cache) {
        n.peint = false; // repeint dès qu'il ressort
        return;
      }
      const calme = n.etat === "nage" || n.etat === "marche" || n.etat === "repos" || n.etat === "attente" || (n.etat === "coulee" && n.t > 0.5);
      if (n.peint && calme && !n.champion && (i + this.image) % une) return;
      this.peindre(n);
      n.peint = true;
    });
    // le requin passe sous les lignes d'eau, sauf quand il mord : il est alors par-dessus les nageurs
    const r = this.requin, dessus = !!r && r.enSurface;
    r?.preparer(this.eau);
    // ombres des nageurs sur le fond (sous les lignes d'eau) : plus courtes quand le nageur est près du fond
    const c = this.cote, S = this.S;
    const ombre = 0.11 * (1 - 0.35 * nuit);
    this.evenements.dessinerPlage(ctx, t);
    for (const n of this.nageurs) {
      if (n.cache) continue;
      const k = lerp(0.45, 1, lisse(-0.3 * S, 0, n.monde.tronc[2]));
      ctx.globalAlpha = n.etat === "mange" ? ombre * n.efface : ombre;
      const cn = c * n.taille;
      ctx.drawImage(n.sil, n.x - cn / 2 + S * 0.07 * k, n.y - cn / 2 + S * 0.11 * k, cn, cn);
    }
    ctx.globalAlpha = 1;
    r?.dessinerOmbre(ctx, ombre * 1.2);
    if (r && !dessus) r.dessinerCorps(ctx);
    this.dessinerLignes(t);
    this.dessinerEcume(false);
    if (r && !dessus) r.dessinerAileron(ctx, this.eau);
    this.dessinerBonnets();
    for (const n of this.nageurs) {
      if (n.cache) continue;
      ctx.globalAlpha = n.alpha;
      const cn = c * n.taille;
      ctx.drawImage(n.img, n.x - cn / 2, n.y - cn / 2, cn, cn);
    }
    ctx.globalAlpha = 1;
    this.evenements.dessinerEau(ctx, t);
    if (r && dessus) {
      r.dessinerCorps(ctx);
      r.dessinerAileron(ctx, this.eau);
    }
    this.dessinerEcume(true);

    if (nuit > 0) {
      // la nuit, tout ce qui flotte s'assombrit, sauf près des murs où sont les projecteurs ;
      // sur les plages, les gens restent dans la pénombre
      const grad = ctx.createLinearGradient(0, 0, g.width, 0);
      const plage = g.wall / g.width;
      const bord = Math.min(0.3, (this.S * 4) / g.width);
      const voile = (a: number) => `rgba(3, 18, 38, ${a * nuit})`;
      grad.addColorStop(0, voile(0.42));
      grad.addColorStop(plage, voile(0.2));
      grad.addColorStop(Math.min(0.5, plage + bord), voile(0.5));
      grad.addColorStop(Math.max(0.5, 1 - plage - bord), voile(0.5));
      grad.addColorStop(1 - plage, voile(0.2));
      grad.addColorStop(1, voile(0.42));
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, g.width, g.height);
      ctx.globalCompositeOperation = "source-over";
    }
    this.decor.dessinerAir(ctx, t, nuit);
    this.evenements.dessinerAir(ctx, t, nuit);
  }

  /** Dessine sans déborder sur les plages. */
  private dansLeBassin(dessiner: () => void) {
    const { ctx, g } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.wall, 0, g.width - 2 * g.wall, g.height);
    ctx.clip();
    dessiner();
    ctx.restore();
  }

  /** Les traces de pas mouillées sur la plage, qui sèchent en quelques secondes. */
  private dessinerTraces() {
    const { ctx } = this, S = this.S;
    for (const p of this.traces) {
      const a = (1 - p.vie / p.max) * p.force;
      ctx.fillStyle = `rgba(52, 92, 110, ${(0.3 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, S * 0.065, S * 0.026, p.ang, 0, TAU);
      ctx.fill();
    }
  }

  private preparerFlotteurs() {
    const h = Math.max(7, Math.min(12, this.g.laneH * 0.085));
    const w = Math.max(6, Math.min(11, this.g.laneH * 0.075));
    const couleurs: Record<string, [string, string]> = {
      rouge: ["#ff6b6b", "#b3202c"],
      bleu: ["#4f8df7", "#123f9c"],
      blanc: ["#ffffff", "#b9c9d3"],
      ...this.decor.flotteurs(),
    };
    this.flotteurs = {};
    for (const [nom, [clair, fonce]] of Object.entries(couleurs)) this.flotteurs[nom] = this.flotteur(w, h, clair, fonce);
    this.bandes.clear();
    const [ombre, o] = calque(4, 2 * h, this.dpr);
    const grad = o.createLinearGradient(0, 0, 0, 2 * h);
    grad.addColorStop(0, "rgba(6, 48, 73, 0)");
    grad.addColorStop(0.5, "rgba(6, 48, 73, 0.1)");
    grad.addColorStop(1, "rgba(6, 48, 73, 0)");
    o.fillStyle = grad;
    o.fillRect(0, 0, 4, 2 * h);
    this.ombreLigne = ombre;
  }

  private flotteur(w: number, h: number, clair: string, fonce: string) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * this.dpr);
    c.height = Math.ceil(h * this.dpr);
    const x = c.getContext("2d")!;
    x.scale(this.dpr, this.dpr);
    const grad = x.createRadialGradient(w * 0.4, h * 0.35, 0.5, w / 2, h / 2, h * 0.7);
    grad.addColorStop(0, clair);
    grad.addColorStop(1, fonce);
    x.fillStyle = grad;
    x.beginPath();
    x.roundRect(0.5, 0.5, w - 1, h - 1, Math.min(w, h) * 0.45);
    x.fill();
    return c;
  }

  /**
   * Une ligne d'eau entière (câble et flotteurs), à un moment de la houle. Les flotteurs montent et descendent d'un
   * pixel : au lieu de les poser un par un (plus de mille par image), on garde quelques bandes toutes prêtes,
   * peintes la première fois qu'elles servent. Toutes les lignes partagent les mêmes bandes, chacune à son heure.
   * Une ligne réservée a les siennes, aux couleurs du club, avec moitié moins de moments.
   */
  private bandeLigne(i: number, club: Club | null = null): HTMLCanvasElement {
    if (club) i -= i % 2;
    const cle = `${club?.id ?? ""}${i}`, faite = this.bandes.get(cle);
    if (faite) return faite;
    const { g } = this;
    const fl = this.flotteurs.blanc;
    const w = fl.width / this.dpr, h = fl.height / this.dpr;
    const poolW = g.width - 2 * g.wall, zoneRouge = poolW * 0.2;
    const [cv, c] = calque(poolW, h + 6, this.dpr);
    const y0 = h / 2 + 3, phase = (i / BANDES) * TAU;
    c.strokeStyle = "rgba(20, 40, 60, 0.5)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, y0);
    c.lineTo(poolW, y0);
    c.stroke();
    if (club && !this.flotteurs[club.c1]) {
      for (const teinte of [club.c1, club.c2]) {
        const [clair, fonce] = [melange(rgb(teinte), [255, 255, 255], 0.22), melange(rgb(teinte), [4, 20, 44], 0.42)];
        this.flotteurs[teinte] = this.flotteur(w, h, css(clair), css(fonce));
      }
    }
    let j = 0;
    for (let x = 2; x < poolW - w; x += w + 1.5, j++) {
      const nom = club
        ? j % 8 < 4 ? club.c1 : j % 8 === 4 || j % 8 === 7 ? "blanc" : club.c2
        : Math.min(x, poolW - x) < zoneRouge ? "rouge" : (j >> 1) % 2 ? "blanc" : "bleu";
      c.drawImage(this.flotteurs[nom], x, y0 - h / 2 + Math.sin(x * 0.045 + phase) * 1.1, w, h);
    }
    this.bandes.set(cle, cv);
    return cv;
  }

  /** Le plot d'une ligne réservée, aux couleurs du club. */
  private dessinerHousses(nuit: number) {
    const { ctx, g } = this, m = pxm(g);
    for (const [k, r] of this.reserves) {
      const w = (PLOT_P - 0.07) * m, h = (PLOT_L - 0.07) * m;
      r.housse ??= housse(r.club, w, h, this.dpr);
      ctx.globalAlpha = r.a;
      for (const cote of [-1, 1] as Cote[]) {
        const x = xPlage(g, cote, (PLOT_P - 2 * PLOT_AVANCE) / 2) - w / 2, y = yLigne(g, k) - h / 2;
        ctx.drawImage(r.housse, x, y, w, h);
        if (nuit > 0) {
          // le voile de nuit des plages est peint avec elles : la housse s'assombrit autant
          ctx.fillStyle = `rgba(4, 18, 33, ${(0.4 * nuit).toFixed(3)})`;
          ctx.fillRect(x, y, w, h);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  private dessinerLignes(t: number) {
    const { ctx, g } = this;
    const h = this.flotteurs.blanc.height / this.dpr;
    const poolW = g.width - 2 * g.wall;
    for (let k = 0; k <= g.lanes; k++) {
      const y0 = g.top + k * g.laneH;
      if (y0 < -2 * h || y0 > g.height + h) continue;
      ctx.drawImage(this.ombreLigne!, g.wall, y0 + 0.1 * h, poolW, 2 * h); // son ombre sur le fond
      const phase = (((t * 1.7 + k * 1.3) % TAU) + TAU) % TAU;
      const i = Math.floor((phase / TAU) * BANDES) % BANDES;
      ctx.drawImage(this.bandeLigne(i), g.wall, y0 - h / 2 - 3, poolW, h + 6);
      const r = this.reserves.get(k) ?? this.reserves.get(k - 1);
      if (r) {
        ctx.globalAlpha = r.a;
        ctx.drawImage(this.bandeLigne(i, r.club), g.wall, y0 - h / 2 - 3, poolW, h + 6);
        ctx.globalAlpha = 1;
      }
    }
  }

  /** Le bonnet vide d'un nageur croqué, qui flotte en faisant des ronds dans l'eau, puis s'efface. */
  private dessinerBonnets() {
    const { ctx } = this, S = this.S;
    for (const b of this.bonnets) {
      const a = lisse(0, 0.4, b.vie) * (1 - lisse(b.max - 2.5, b.max, b.vie));
      const rb = 0.1 * S * (1 + 0.05 * Math.sin(b.vie * 3.1));
      for (const decal of [0, 0.8]) {
        const onde = ((b.vie + decal) % 1.6) / 1.6;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * (1 - onde) * a).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, S * 0.012);
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, rb * (1.3 + 2.2 * onde), rb * (1.3 + 2.2 * onde) * 0.92, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.ang);
      ctx.fillStyle = `rgb(${b.c[0]}, ${b.c[1]}, ${b.c[2]})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rb * 1.1, rb * 0.88, 0, 0, TAU);
      ctx.fill();
      ctx.clip();
      // l'ouverture du bonnet, plus sombre, et un reflet
      ctx.fillStyle = "rgba(8, 24, 40, 0.28)";
      ctx.beginPath();
      ctx.ellipse(rb * 0.35, rb * 0.15, rb * 0.75, rb * 0.6, 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.beginPath();
      ctx.ellipse(-rb * 0.4, -rb * 0.35, rb * 0.42, rb * 0.2, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  /** haut : les éclaboussures du requin, par-dessus les nageurs ; sinon toute l'écume ordinaire. */
  private dessinerEcume(haut: boolean) {
    const { ctx } = this;
    if (!this.bulleBlanche) {
      const [cv, c] = calque(32, 32, 1);
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(16, 16, 15.5, 0, TAU);
      c.fill();
      this.bulleBlanche = cv;
    }
    for (const p of this.ecume) {
      if (!!p.haut !== haut || this.estCache(p.x, p.y, p.r, p.r)) continue;
      const a = 1 - p.vie / p.max;
      ctx.globalAlpha = a * a * 0.75;
      ctx.drawImage(this.bulleBlanche, p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Dessin d'un nageur dans son calque ----------

  /** Couleur vue à travers l'eau : plus c'est profond, plus elle tire vers l'eau. */
  private teinte(c: RGB, z: number) {
    const k = clamp01(-z / (0.7 * this.S)) * 0.45;
    const e = this.eau;
    return `rgb(${Math.round(lerp(c[0], e[0], k))},${Math.round(lerp(c[1], e[1], k))},${Math.round(lerp(c[2], e[2], k))})`;
  }

  /** Ce qui est plus près de la surface (ou au-dessus) paraît un peu plus gros. */
  private persp(z: number) {
    return Math.max(0.86, Math.min(1.16, 1 + (0.3 * z) / this.S));
  }

  private peindre(n: Nageur) {
    const c = n.ix, d = this.dpr, S = this.S, m = n.monde;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, n.img.width, n.img.height);
    c.setTransform(d, 0, 0, d, (this.cote * d) / 2, (this.cote * d) / 2);
    c.lineCap = "round";
    c.lineJoin = "round";

    // on dessine du plus profond au plus haut
    const parts: [number, () => void][] = [];
    const ch0 = n.champion, integrale = !!ch0?.integrale;
    const outil = n.outilA > 0.02 ? n.outil : null;
    const manche = integrale ? n.maillot : n.peau; // Ian Thorpe et sa combinaison intégrale
    parts.push([m.tronc[2], () => this.tronc(c, n)]);
    parts.push([m.tete[2] + 0.05 * S, () => this.tete(c, n)]);
    for (const i of [0, 1]) {
      const ep = m.epaules[i], co = m.coudes[i], ma = m.mains[i];
      parts.push([(ep[2] + co[2]) / 2 - 0.015 * S, () => {
        this.membre(c, manche, ep, co, 0.066);
        if (n.brassards) this.membre(c, BRASSARD, lerp3(ep, co, 0.42), lerp3(ep, co, 0.78), 0.125);
        if (ch0?.tatouage && i === 1) this.membre(c, ENCRE, lerp3(ep, co, 0.25), lerp3(ep, co, 0.9), 0.05);
      }]);
      parts.push([
        (co[2] + ma[2]) / 2,
        () => {
          this.membre(c, manche, co, integrale ? lerp3(co, ma, 0.85) : ma, 0.056);
          if (integrale) this.membre(c, n.peau, lerp3(co, ma, 0.9), ma, 0.056);
          if (ch0?.tatouage && i === 1) this.membre(c, ENCRE, lerp3(co, ma, 0.1), lerp3(co, ma, 0.7), 0.04);
          if (outil === "plaquettes") this.membre(c, n.c1, lerp3(co, ma, 0.98), lerp3(co, ma, 1.22), 0.1 * n.outilA);
          else if (outil === "halteres") this.poserOutil(c, n, ma, 1, () => haltere(c, S, n.c1));
          if (ma[2] > 0.02 * S) {
            // gouttes qui tombent de la main hors de l'eau
            c.fillStyle = "rgba(255,255,255,0.8)";
            c.beginPath();
            c.arc(ma[0], ma[1], S * 0.03, 0, TAU);
            c.fill();
          }
        },
      ]);
      const h = m.hanches[i], g = m.genoux[i], ch = m.chevilles[i], o = m.orteils[i];
      parts.push([
        (h[2] + g[2]) / 2 - 0.03 * S,
        () => {
          this.membre(c, n.champion ? n.maillot : n.peau, h, g, 0.086);
          // la combinaison de course s'arrête au genou, avec un liseré
          if (n.lisere && !integrale) this.membre(c, n.lisere, lerp3(h, g, 0.9), g, 0.088);
        },
      ]);
      parts.push([(g[2] + ch[2]) / 2 - 0.02 * S, () => this.membre(c, manche, g, ch, 0.062)]);
      parts.push([(ch[2] + o[2]) / 2 - 0.02 * S, () => {
        if (outil === "palmes") {
          // la voilure s'élargit au bout du pied
          const bout = lerp3(ch, o, 1 + 1.9 * n.outilA);
          this.membre(c, n.c2, ch, lerp3(ch, o, 1.1), 0.066);
          this.membre(c, n.c1, lerp3(ch, bout, 0.42), bout, 0.09 * n.outilA + 0.01);
        } else this.membre(c, n.peau, ch, o, 0.046);
      }]);
    }
    if (outil === "planche") {
      // elle flotte devant lui, sous ses mains
      const ma = lerp3(m.mains[0], m.mains[1], 0.5);
      parts.push([ma[2] - 0.05 * S, () => this.poserOutil(c, n, ma, 1, () => {
        c.translate(0.07 * S, 0);
        planche(c, S, n.c1, "rgba(4, 34, 54, 0.35)");
      })]);
    } else if (outil === "pull") {
      const k = lerp3(lerp3(m.hanches[0], m.hanches[1], 0.5), lerp3(m.genoux[0], m.genoux[1], 0.5), 0.55);
      parts.push([k[2] + 0.12 * S, () => this.poserOutil(c, n, k, 1, () => pullBuoy(c, S, n.c1, n.c2))]);
    }
    parts.sort((a, b) => a[0] - b[0]);
    for (const [, dessiner] of parts) dessiner();

    // silhouette du nageur, pour son ombre au fond du bassin (à peine visible : une fois sur deux suffit sur un téléphone)
    n.ombre = !n.ombre;
    if (this.g.leger && n.peint && !n.ombre) return;
    const sx = n.sx;
    sx.globalCompositeOperation = "copy";
    sx.drawImage(n.img, 0, 0);
    sx.globalCompositeOperation = "source-in";
    sx.fillStyle = "#063049";
    sx.fillRect(0, 0, n.sil.width, n.sil.height);
    sx.globalCompositeOperation = "source-over";
  }

  /** Dessine un objet que le nageur tient, tourné comme lui ; il apparaît en grandissant. */
  private poserOutil(c: CanvasRenderingContext2D, n: Nageur, p: V3, k: number, dessiner: () => void) {
    const a = n.outilA * (2 - n.outilA) * k;
    c.save();
    c.translate(p[0], p[1]);
    c.rotate(n.cap);
    c.scale(a, a);
    dessiner();
    c.restore();
  }

  private membre(c: CanvasRenderingContext2D, couleur: RGB, a: V3, b: V3, w: number) {
    const z = (a[2] + b[2]) / 2;
    c.strokeStyle = this.teinte(couleur, z);
    c.lineWidth = w * this.S * this.persp(z);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  /**
   * Ajoute au chemin courant la partie du tronc comprise entre x0 et x1 (x0 < x1), vue du dessus.
   * Le tronc est une suite de sections elliptiques (largeur sur le côté, épaisseur vers le dos) :
   * on trace chaque section projetée, et entre deux sections le quadrilatère qui relie leurs bords.
   * Ça reste juste quand le corps est à plat, roulé sur le côté ou à la verticale pendant la roulade.
   */
  private ruban(c: CanvasRenderingContext2D, n: Nageur, x0: number, x1: number, gonfle = 1) {
    const m = n.monde, S = this.S;
    const [o1, o2] = n.pose.ondulation;
    const xs = [x1];
    for (const e of this.g.leger ? TRONC_SIMPLE : TRONC) if (e[0] < x1 && e[0] > x0) xs.push(e[0]);
    xs.push(x0);
    // direction perpendiculaire à l'axe du corps, sur l'écran
    const al = Math.hypot(m.ex[0], m.ex[1]);
    const nx = al > 0.12 ? -m.ex[1] / al : 0, ny = al > 0.12 ? m.ex[0] / al : 0;
    let prec: [number, number, number, number] | null = null;
    for (const x of xs) {
      const [b, e] = profil(x);
      const p = this.vers(n.rep, [x, 0, lerp(o1, o2, clamp01((0.21 - x) / 0.43))]);
      const k = S * this.persp(p[2]) * gonfle;
      const Bx = m.ey[0] * b * k, By = m.ey[1] * b * k, Cx = m.ez[0] * e * k, Cy = m.ez[1] * e * k;
      // l'ellipse de la section : demi-diamètres conjugués B et C
      const m11 = Bx * Bx + Cx * Cx, m22 = By * By + Cy * Cy, m12 = Bx * By + Cx * Cy;
      const tr = (m11 + m22) / 2;
      const disc = Math.sqrt(Math.max(0, tr * tr - (m11 * m22 - m12 * m12)));
      const r1 = Math.sqrt(tr + disc), r2 = Math.sqrt(Math.max(1e-6, tr - disc));
      const ang = 0.5 * Math.atan2(2 * m12, m11 - m22);
      c.moveTo(p[0] + r1 * Math.cos(ang), p[1] + r1 * Math.sin(ang));
      c.ellipse(p[0], p[1], r1, r2, ang, 0, TAU);
      if (al <= 0.12) continue;
      // bord de la section le plus loin dans la direction perpendiculaire à l'axe
      const bn = Bx * nx + By * ny, cn = Cx * nx + Cy * ny;
      const l = Math.hypot(bn, cn) || 1;
      const sx = (Bx * bn + Cx * cn) / l, sy = (By * bn + Cy * cn) / l;
      const cur: [number, number, number, number] = [p[0], p[1], sx, sy];
      if (prec) {
        const q = [
          [prec[0] + prec[2], prec[1] + prec[3]],
          [cur[0] + cur[2], cur[1] + cur[3]],
          [cur[0] - cur[2], cur[1] - cur[3]],
          [prec[0] - prec[2], prec[1] - prec[3]],
        ];
        // même sens de parcours que les ellipses, pour que tout s'additionne au remplissage
        let aire = 0;
        for (let i = 0; i < 4; i++) aire += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1];
        if (aire < 0) q.reverse();
        c.moveTo(q[0][0], q[0][1]);
        for (let i = 1; i < 4; i++) c.lineTo(q[i][0], q[i][1]);
        c.closePath();
      }
      prec = cur;
    }
  }

  private tronc(c: CanvasRenderingContext2D, n: Nageur) {
    const m = n.monde, S = this.S, z = m.tronc[2];
    const [o1, o2] = n.pose.ondulation;

    // maillot : short de bain, ou maillot une pièce qui laisse les épaules nues ; la peau ne se peint qu'au-dessus
    const haut = n.champion?.integrale ? 0.27 : n.unePiece ? 0.13 : -0.08;
    c.fillStyle = this.teinte(n.peau, z);
    c.beginPath();
    this.ruban(c, n, haut - 0.04, 0.29);
    c.fill();

    c.fillStyle = this.teinte(n.maillot, z);
    c.beginPath();
    this.ruban(c, n, -0.28, haut, 1.012);
    c.fill();
    if (m.ex[2] > 0.3) {
      // debout ou presque : vu d'en haut, le haut du corps cache le maillot
      c.fillStyle = this.teinte(n.peau, z);
      c.beginPath();
      this.ruban(c, n, haut, 0.29);
      c.fill();
    }

    // de dos, on devine la colonne et les omoplates
    const dos = m.ez[2];
    if (dos > 0.35) {
      const a = (dos - 0.35) / 0.65;
      const p1 = this.vers(n.rep, [0.24, 0, o1 + 0.06]), p2 = this.vers(n.rep, [-0.04, 0, lerp(o1, o2, 0.6) + 0.055]);
      c.strokeStyle = `rgba(60, 25, 10, ${0.14 * a})`;
      c.lineWidth = S * 0.018;
      c.beginPath();
      c.moveTo(p1[0], p1[1]);
      c.lineTo(p2[0], p2[1]);
      c.stroke();
      c.fillStyle = `rgba(255, 255, 255, ${0.16 * a})`;
      for (const s of [1, -1]) {
        const o = this.vers(n.rep, [0.16, s * 0.07, o1 + 0.07]);
        c.beginPath();
        c.ellipse(o[0], o[1], S * 0.055, S * 0.032 * Math.max(0.3, Math.abs(m.ey[1]) + Math.abs(m.ey[0]) * 0.2), Math.atan2(m.ex[1], m.ex[0]), 0, TAU);
        c.fill();
      }
    }
  }

  private tete(c: CanvasRenderingContext2D, n: Nageur) {
    const m = n.monde, p = n.pose, r0 = n.rep, S = this.S;
    this.membre(c, n.peau, m.cou, m.tete, 0.07);
    const h = m.tete;
    const r = 0.082 * S * this.persp(h[2]);

    // où regarde le visage : vers le fond (on ne voit que le bonnet), sur le côté (respiration) ou vers le ciel (dos)
    const rho = p.roulis + p.teteRoulis;
    const y1 = Math.sin(rho), z1 = -Math.cos(rho);
    const x2 = z1 * r0.st;
    const vx = x2 * r0.ch - y1 * r0.sh, vy = x2 * r0.sh + y1 * r0.ch, vz = z1 * r0.ct;
    const pendantRoulade = 1 - Math.abs(r0.st);
    const face = clamp01(vz + 0.35) * pendantRoulade;
    const cote = lisse(-0.6, 0, vz) * pendantRoulade;
    const fn = Math.hypot(m.ex[0], m.ex[1]) || 1;
    const fx = m.ex[0] / fn, fy = m.ex[1] / fn;
    const bx = h[0] + fx * r * 1.25 * face - vx * r * 0.85 * cote;
    const by = h[1] + fy * r * 1.25 * face - vy * r * 0.85 * cote;

    c.save();
    c.beginPath();
    c.arc(h[0], h[1], r, 0, TAU);
    c.fillStyle = this.teinte(n.peau, h[2]);
    c.fill();
    c.clip();
    c.fillStyle = this.teinte(n.bonnet, h[2]);
    c.beginPath();
    c.arc(bx, by, r * 1.02, 0, TAU);
    c.fill();
    if (n.champion) {
      c.save();
      c.clip();
      c.translate(bx, by);
      c.rotate(Math.atan2(fy, fx));
      motifBonnet(c, n.champion, r * 1.02);
      c.restore();
    } else if (n.groupe) {
      c.save();
      c.clip();
      c.translate(bx, by);
      c.rotate(Math.atan2(fy, fx));
      n.groupe.club.motif(c, r * 1.02);
      c.restore();
    }
    if (vz > 0.45 && pendantRoulade > 0.5) {
      // sur le dos : les lunettes
      const ln = Math.hypot(m.ey[0], m.ey[1]) || 1;
      const lx = m.ey[0] / ln, ly = m.ey[1] / ln;
      c.fillStyle = "rgba(20, 36, 58, 0.85)";
      for (const s of [1, -1]) {
        c.beginPath();
        c.arc(h[0] - fx * r * 0.02 + lx * s * r * 0.36, h[1] - fy * r * 0.02 + ly * s * r * 0.36, r * 0.16, 0, TAU);
        c.fill();
      }
    }
    // reflet sur le bonnet
    c.beginPath();
    c.arc(bx, by, r * 1.02, 0, TAU);
    c.clip();
    c.fillStyle = "rgba(255,255,255,0.35)";
    c.beginPath();
    c.ellipse(bx + fx * r * 0.2 + fy * r * 0.3, by + fy * r * 0.2 - fx * r * 0.3, r * 0.4, r * 0.22, Math.atan2(fy, fx), 0, TAU);
    c.fill();
    c.restore();
    const relief = n.groupe?.club.relief;
    if (relief && cote < 0.6) {
      // le bec, les yeux ou les fleurs du bonnet dépassent de la tête
      c.save();
      c.globalAlpha *= 1 - cote / 0.6;
      c.translate(bx, by);
      c.rotate(Math.atan2(fy, fx));
      relief(c, r, n.graine);
      c.restore();
    }
    if (n.lutin) {
      // le bonnet du Père Noël : la fourrure blanche, et le pompon qui retombe sur la nuque
      c.strokeStyle = this.teinte([250, 250, 250], h[2]);
      c.lineWidth = r * 0.34;
      c.beginPath();
      c.arc(h[0], h[1], r * 0.98, Math.atan2(fy, fx) - 1.25, Math.atan2(fy, fx) + 1.25);
      c.stroke();
      c.fillStyle = this.teinte([255, 255, 255], h[2]);
      c.beginPath();
      c.arc(h[0] - fx * r * 1.05 + fy * r * 0.25, h[1] - fy * r * 1.05 - fx * r * 0.25, r * 0.4, 0, TAU);
      c.fill();
    }
  }
}
