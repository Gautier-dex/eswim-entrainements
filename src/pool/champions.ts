// Les champions olympiques qui viennent nager de temps en temps, et tout ce qui permet de les reconnaître.
//
// Vu du dessus, un nageur n'est qu'un bonnet de 14 px, deux bras et du remous : on ne reconnaît personne à son visage.
// Alors on fait comme à la télévision : un bonnet aux couleurs de l'équipe nationale (celui que chacun portait aux Jeux,
// avec son drapeau agrandi pour rester lisible), et une étiquette qui suit le nageur, avec drapeau, nom et titres
// olympiques. Ici, on dessine ces signes ; c'est le bassin (swimmers.ts) qui fait nager le champion et pose l'étiquette.
//
// Palmarès : titres olympiques en natation, relais compris, jusqu'aux Jeux de Paris 2024. Zéro titre, zéro médaille
// dessinée : le site est public, on n'invente rien. Un champion du monde sans titre olympique porte un petit globe.

import { TAU, calque, clamp, type P2, type Scene } from "./scene";

export type Nage = "crawl" | "dos" | "brasse" | "papillon";
export type Pays = "FRA" | "CAN" | "USA" | "GBR" | "SWE" | "AUS" | "CHN" | "HUN";

export interface Champion {
  /** Aussi la valeur de ?evenement=marchand dans l'adresse. */
  id: string;
  prenom: string;
  nom: string;
  pays: Pays;
  /** Médailles d'or olympiques. */
  ors: number;
  /** Sans titre olympique, mais champion du monde : un petit globe à la place des médailles. */
  mondial?: boolean;
  /** Une nage par longueur, dans l'ordre, puis on recommence. */
  nages: Nage[];
  /** Secondes pour une longueur dans sa nage la plus rapide (un nageur ordinaire met 13 à 26 s). */
  duree: number;
  /** Combien de longueurs avant de repartir. */
  longueurs: number;
  /** Gabarit, 1 = nageur ordinaire. */
  taille: number;
  femme: boolean;
  peau: string;
  /** Couleur de fond du bonnet ; le drapeau vient par-dessus (motifBonnet). */
  bonnet: string;
  /** Combinaison de course, et son liseré. */
  maillot: string;
  lisere: string;
  /** Combinaison intégrale, des poignets aux chevilles (Ian Thorpe à Sydney). */
  integrale?: boolean;
  tatouage?: "brasGauche";
  entraineur?: "lucas" | "bowman";
}

// les bonnets des équipes nationales
const MARINE = "#16244f"; // France, Paris 2024
const BLANC = "#f7f9fb"; // France jusqu'à Londres 2012, États-Unis
const NOIR = "#15181f"; // Canada, Hongrie, États-Unis
const JAUNE = "#ffd21c"; // Australie, Suède
const ROUGE = "#d9202f"; // Grande-Bretagne, Chine

export const CHAMPIONS: Champion[] = [
  {
    id: "marchand", prenom: "Léon", nom: "Marchand", pays: "FRA", ors: 4,
    nages: ["papillon", "dos", "brasse", "crawl"], duree: 7.2, longueurs: 4, taille: 1.04, femme: false,
    peau: "#ecbd98", bonnet: MARINE, maillot: "#131d3d", lisere: "#e0323f", entraineur: "bowman",
  },
  {
    id: "florent-manaudou", prenom: "Florent", nom: "Manaudou", pays: "FRA", ors: 1,
    nages: ["crawl"], duree: 6.5, longueurs: 2, taille: 1.12, femme: false,
    peau: "#dba67e", bonnet: MARINE, maillot: "#10141f", lisere: "#3f7be0",
  },
  {
    id: "laure-manaudou", prenom: "Laure", nom: "Manaudou", pays: "FRA", ors: 1,
    nages: ["crawl"], duree: 7.8, longueurs: 4, taille: 1, femme: true,
    peau: "#e6b48e", bonnet: BLANC, maillot: "#12161f", lisere: "#3f7be0", entraineur: "lucas",
  },
  {
    id: "mcintosh", prenom: "Summer", nom: "McIntosh", pays: "CAN", ors: 3,
    nages: ["papillon", "papillon", "dos", "brasse", "crawl"], duree: 7.6, longueurs: 5, taille: 0.98, femme: true,
    peau: "#f3cdb0", bonnet: NOIR, maillot: "#17181d", lisere: "#e0323f", entraineur: "bowman",
  },
  {
    id: "phelps", prenom: "Michael", nom: "Phelps", pays: "USA", ors: 23,
    nages: ["papillon"], duree: 7, longueurs: 4, taille: 1.08, femme: false,
    peau: "#e4b18a", bonnet: BLANC, maillot: "#14203f", lisere: "#d23140", entraineur: "bowman",
  },
  {
    id: "ledecky", prenom: "Katie", nom: "Ledecky", pays: "USA", ors: 9,
    nages: ["crawl"], duree: 7.6, longueurs: 6, taille: 1.02, femme: true,
    peau: "#f1c8a8", bonnet: NOIR, maillot: "#1b2c62", lisere: "#d23140",
  },
  {
    id: "dressel", prenom: "Caeleb", nom: "Dressel", pays: "USA", ors: 9,
    nages: ["crawl", "papillon"], duree: 6.6, longueurs: 4, taille: 1.06, femme: false,
    peau: "#dfa981", bonnet: NOIR, maillot: "#14181f", lisere: "#e8edf2", tatouage: "brasGauche",
  },
  {
    id: "peaty", prenom: "Adam", nom: "Peaty", pays: "GBR", ors: 3,
    nages: ["brasse"], duree: 8.4, longueurs: 2, taille: 1.06, femme: false,
    peau: "#e9b792", bonnet: ROUGE, maillot: "#14224a", lisere: "#e0323f",
  },
  {
    id: "sjostrom", prenom: "Sarah", nom: "Sjöström", pays: "SWE", ors: 3,
    nages: ["papillon", "crawl"], duree: 7.3, longueurs: 4, taille: 1.02, femme: true,
    peau: "#f0c6a6", bonnet: JAUNE, maillot: "#1560ab", lisere: "#ffd21c",
  },
  {
    id: "thorpe", prenom: "Ian", nom: "Thorpe", pays: "AUS", ors: 5,
    nages: ["crawl"], duree: 7.1, longueurs: 4, taille: 1.1, femme: false,
    peau: "#e6b48e", bonnet: JAUNE, maillot: "#11141a", lisere: "#39414e", integrale: true,
  },
  {
    id: "bernard", prenom: "Alain", nom: "Bernard", pays: "FRA", ors: 2,
    nages: ["crawl"], duree: 6.7, longueurs: 2, taille: 1.11, femme: false,
    peau: "#e0ab84", bonnet: BLANC, maillot: "#13161d", lisere: "#8f9baa",
  },
  {
    id: "lacourt", prenom: "Camille", nom: "Lacourt", pays: "FRA", ors: 0, mondial: true,
    nages: ["dos"], duree: 7.6, longueurs: 4, taille: 1.12, femme: false,
    peau: "#dca67d", bonnet: BLANC, maillot: "#14203f", lisere: "#e8edf2",
  },
  {
    id: "pan", prenom: "Zhanle", nom: "Pan", pays: "CHN", ors: 2,
    nages: ["crawl"], duree: 6.5, longueurs: 2, taille: 1.06, femme: false,
    peau: "#ecc096", bonnet: ROUGE, maillot: "#191a21", lisere: "#e0323f",
  },
  {
    id: "mckeown", prenom: "Kaylee", nom: "McKeown", pays: "AUS", ors: 5,
    nages: ["dos"], duree: 7.8, longueurs: 4, taille: 0.99, femme: true,
    peau: "#f0c6a6", bonnet: JAUNE, maillot: "#14463c", lisere: "#ffd21c",
  },
  {
    id: "milak", prenom: "Kristóf", nom: "Milák", pays: "HUN", ors: 2,
    nages: ["papillon"], duree: 7, longueurs: 4, taille: 1.07, femme: false,
    peau: "#e9b792", bonnet: NOIR, maillot: "#14181f", lisere: "#3f9b62",
  },
  {
    id: "grousset", prenom: "Maxime", nom: "Grousset", pays: "FRA", ors: 0, mondial: true,
    nages: ["papillon", "crawl"], duree: 6.8, longueurs: 2, taille: 1.08, femme: false,
    peau: "#dca67d", bonnet: MARINE, maillot: "#131d3d", lisere: "#e8edf2",
  },
];

// ---------- Les drapeaux ----------

/** La moitié gauche de la feuille d'érable, de la tige à la pointe (rayon 1, pointe en haut) ; l'autre est son reflet. */
const ERABLE: P2[] = [
  [-0.045, 1.01], [-0.022, 0.584], [-0.078, 0.535], [-0.508, 0.61], [-0.45, 0.45], [-0.46, 0.414], [-0.93, 0.033],
  [-0.824, -0.017], [-0.807, -0.057], [-0.9, -0.343], [-0.629, -0.285], [-0.593, -0.304], [-0.54, -0.428],
  [-0.329, -0.2], [-0.273, -0.229], [-0.375, -0.755], [-0.212, -0.66], [-0.166, -0.674], [0, -1],
];

/** La feuille d'érable de rayon r. `epais` la grossit d'autant de px : toute petite, ses dents et sa tige disparaîtraient. */
function erable(c: CanvasRenderingContext2D, x: number, y: number, r: number, couleur: string, epais = 0) {
  c.beginPath();
  for (let i = 0; i < ERABLE.length; i++) c.lineTo(x + ERABLE[i][0] * r, y + ERABLE[i][1] * r);
  for (let i = ERABLE.length - 2; i >= 0; i--) c.lineTo(x - ERABLE[i][0] * r, y + ERABLE[i][1] * r);
  c.closePath();
  c.fillStyle = couleur;
  c.fill();
  if (epais > 0) {
    c.strokeStyle = couleur;
    c.lineJoin = "round";
    c.lineWidth = epais * 2;
    c.stroke();
  }
}

/** Une étoile à `n` branches de rayon r, une pointe vers `ang` (vers le haut par défaut). */
function etoile(c: CanvasRenderingContext2D, x: number, y: number, r: number, n = 5, ang = -Math.PI / 2, creux = 0.42) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = ang + (i * Math.PI) / n, k = i % 2 ? r * creux : r;
    c.lineTo(x + k * Math.cos(a), y + k * Math.sin(a));
  }
  c.closePath();
  c.fill();
}

/**
 * L'Union Jack, simplifié : les diagonales rouges ne sont pas décalées, à cette taille ça ne se verrait pas.
 * Sur le bonnet, on les laisse même de côté (`fin` à faux) : elles se mélangeraient au blanc.
 */
function unionJack(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fin = true) {
  const mx = x + w / 2, my = y + h / 2;
  c.fillStyle = "#1b2f74";
  c.fillRect(x, y, w, h);
  c.lineCap = "butt";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y + h);
  c.moveTo(x + w, y);
  c.lineTo(x, y + h);
  c.strokeStyle = "#ffffff";
  c.lineWidth = h * (fin ? 0.24 : 0.17);
  c.stroke();
  if (fin) {
    c.strokeStyle = "#cf1f33";
    c.lineWidth = h * 0.09;
    c.stroke();
  }
  const croix = (couleur: string, e: number) => {
    c.fillStyle = couleur;
    c.fillRect(x, my - e / 2, w, e);
    c.fillRect(mx - e / 2, y, e, h);
  };
  croix("#ffffff", h * (fin ? 0.36 : 0.44));
  croix("#cf1f33", h * (fin ? 0.2 : 0.24));
}

/** Le drapeau du pays, dessiné au canvas (les emojis drapeaux ne s'affichent pas sous Windows). */
export function drapeau(c: CanvasRenderingContext2D, pays: Pays, x: number, y: number, w: number, h: number): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const plein = (couleur: string, x0: number, y0: number, l: number, H: number) => {
    c.fillStyle = couleur;
    c.fillRect(x + x0 * w, y + y0 * h, l * w, H * h);
  };
  switch (pays) {
    case "FRA":
      plein("#ffffff", 0, 0, 1, 1);
      plein("#1f3f9e", 0, 0, 1 / 3, 1);
      plein("#e1303c", 2 / 3, 0, 1 / 3, 1);
      break;
    case "CAN": {
      // les bandes rouges un peu plus étroites que sur le vrai (1/4) : la feuille gagne de la place
      plein("#ffffff", 0, 0, 1, 1);
      plein("#d9202f", 0, 0, 0.22, 1);
      plein("#d9202f", 0.78, 0, 0.22, 1);
      const r = Math.min(w * 0.27, h * 0.4);
      erable(c, x + w / 2, y + h * 0.5, r, "#d9202f", r * 0.05);
      break;
    }
    case "USA": {
      // 7 bandes au lieu de 13 : à 2 px la bande, on les compte encore
      for (let i = 0; i < 7; i++) plein(i % 2 ? "#ffffff" : "#c9283a", 0, i / 7, 1, 1 / 7 + 0.002);
      plein("#22356f", 0, 0, 0.46, 4 / 7);
      c.fillStyle = "#ffffff";
      const r = Math.max(h * 0.042, 0.45);
      for (let l = 0; l < 3; l++) {
        for (let k = 0; k < (l % 2 ? 2 : 3); k++) {
          c.beginPath();
          c.arc(x + w * (0.09 + 0.14 * k + (l % 2 ? 0.07 : 0)), y + h * (0.115 + 0.171 * l), r, 0, TAU);
          c.fill();
        }
      }
      break;
    }
    case "GBR":
      unionJack(c, x, y, w, h);
      break;
    case "SWE":
      plein("#1464ab", 0, 0, 1, 1);
      plein("#ffcf1f", 0, 0.39, 1, 0.22);
      c.fillRect(x + w * 0.3, y, h * 0.22, h);
      break;
    case "AUS":
      plein("#1b2f74", 0, 0, 1, 1);
      unionJack(c, x, y, w * 0.5, h * 0.5);
      c.fillStyle = "#ffffff";
      etoile(c, x + w * 0.25, y + h * 0.76, h * 0.15, 7, -Math.PI / 2, 0.5);
      for (const [u, v] of [[0.75, 0.17], [0.62, 0.45], [0.88, 0.4], [0.75, 0.82]]) etoile(c, x + w * u, y + h * v, h * 0.095, 7, -Math.PI / 2, 0.5);
      break;
    case "CHN":
      plein("#de2430", 0, 0, 1, 1);
      c.fillStyle = "#ffde2e";
      etoile(c, x + w * 0.27, y + h * 0.42, h * 0.27);
      for (const [u, v] of [[0.52, 0.17], [0.62, 0.34], [0.62, 0.55], [0.52, 0.72]]) etoile(c, x + w * u, y + h * v, h * 0.085);
      break;
    case "HUN":
      plein("#ffffff", 0, 0, 1, 1);
      plein("#cf3345", 0, 0, 1, 1 / 3);
      plein("#3f7a50", 0, 2 / 3, 1, 1 / 3);
      break;
  }
  c.restore();
}

// ---------- Le bonnet ----------

/**
 * Les motifs du bonnet, vus du dessus. Le contexte est déjà découpé au rond de la tête ; origine au centre du bonnet,
 * x vers le sommet du crâne (sens de la nage), rayon r (≈ 7 px à l'écran). Sur le vrai bonnet, le drapeau est un écusson
 * sur le côté : ici il occupe presque toute la tête, en deux ou trois aplats, pour se lire à 14 px.
 */
export function motifBonnet(c: CanvasRenderingContext2D, champion: Champion, r: number): void {
  c.save();
  switch (champion.pays) {
    case "FRA": {
      // les trois bandes en travers de la tête, sur bonnet marine ou blanc
      const fonce = champion.bonnet === MARINE;
      const l = r * 0.5, h = r * (fonce ? 1.24 : 1.5);
      c.fillStyle = fonce ? "#2f62d9" : "#1f3f9e";
      c.fillRect(-1.5 * l, -h / 2, l, h);
      c.fillStyle = "#ffffff";
      c.fillRect(-0.5 * l, -h / 2, l, h);
      c.fillStyle = "#e6303d";
      c.fillRect(0.5 * l, -h / 2, l, h);
      break;
    }
    case "CAN":
      // rouge, blanc, rouge, et la feuille pointe vers l'avant ; le carré blanc est agrandi pour elle
      c.fillStyle = "#e0202f";
      c.fillRect(-0.92 * r, -0.62 * r, 1.84 * r, 1.24 * r);
      c.fillStyle = "#ffffff";
      c.fillRect(-0.55 * r, -0.62 * r, 1.1 * r, 1.24 * r);
      c.rotate(Math.PI / 2);
      erable(c, 0, 0, r * 0.47, "#e0202f", r * 0.035);
      break;
    case "USA": {
      // la bannière étoilée enroulée autour de la tête : bandes d'un côté, étoiles de l'autre
      c.fillStyle = "#ffffff";
      c.fillRect(-0.78 * r, -0.62 * r, 1.56 * r, 1.24 * r);
      c.fillStyle = "#d42c3c";
      for (let i = 0; i < 3; i++) c.fillRect(-0.78 * r, (-0.62 + i * 0.496) * r, 1.56 * r, 0.248 * r);
      c.fillStyle = "#23408f";
      c.fillRect(-0.78 * r, -0.62 * r, 0.78 * r, 0.744 * r);
      c.fillStyle = "#ffffff";
      for (const [u, v] of [[-0.58, -0.42], [-0.2, -0.42], [-0.39, -0.25], [-0.58, -0.07], [-0.2, -0.07]]) {
        c.fillRect((u - 0.065) * r, (v - 0.065) * r, 0.13 * r, 0.13 * r);
      }
      break;
    }
    case "GBR":
      unionJack(c, -0.82 * r, -0.6 * r, 1.64 * r, 1.2 * r, false);
      break;
    case "SWE":
      c.fillStyle = "#1464ab";
      c.fillRect(-0.8 * r, -0.55 * r, 1.6 * r, 1.1 * r);
      c.fillStyle = JAUNE;
      c.fillRect(-0.8 * r, -0.16 * r, 1.6 * r, 0.32 * r);
      c.fillRect(-0.36 * r, -0.55 * r, 0.32 * r, 1.1 * r);
      break;
    case "AUS":
      // jaune et vert, les couleurs de l'équipe (son drapeau est bleu)
      c.fillStyle = "#0b7a4b";
      c.fillRect(-r * 1.1, -0.3 * r, r * 2.2, 0.6 * r);
      c.fillStyle = JAUNE;
      etoile(c, 0.02 * r, 0, r * 0.3, 7, 0, 0.5);
      break;
    case "CHN":
      c.fillStyle = "#ffde2e";
      etoile(c, -0.08 * r, 0, r * 0.62, 5, 0);
      break;
    case "HUN":
      c.fillStyle = "#e23a4c";
      c.fillRect(-0.75 * r, -0.6 * r, 1.5 * r, 0.4 * r);
      c.fillStyle = "#ffffff";
      c.fillRect(-0.75 * r, -0.2 * r, 1.5 * r, 0.4 * r);
      c.fillStyle = "#2f9a57";
      c.fillRect(-0.75 * r, 0.2 * r, 1.5 * r, 0.4 * r);
      break;
  }
  if (champion.bonnet === MARINE || champion.bonnet === NOIR) {
    // un bord clair : la nuit, un bonnet sombre se perdrait dans l'eau et il ne resterait qu'un drapeau carré
    c.strokeStyle = "rgba(214, 236, 246, 0.3)";
    c.lineWidth = r * 0.13;
    c.beginPath();
    c.arc(0, 0, r * 0.93, 0, TAU);
    c.stroke();
  }
  c.restore();
}

// ---------- L'étiquette ----------

const POLICE = '"Barlow Condensed", "Arial Narrow", sans-serif';
const MARGE = 6; // px autour de l'étiquette dans son sprite, pour l'ombre portée
const LARGEUR_MAX = 185; // px, pour 24 px de haut : au-delà, l'étiquette déborderait de l'eau qu'on voit à côté du catalogue
const PERIODE_REFLET = 7; // s entre deux reflets
const DUREE_REFLET = 0.9; // s
const OR = { clair: "#ffe9a3", plein: "#f2c043", sombre: "#a8730f" };

/** Une médaille d'or et son ruban ; (x, y) est le centre du disque, de rayon r. */
function medaille(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = "#4f8fd6";
  c.beginPath();
  c.moveTo(x - r * 0.95, y - r * 2.1);
  c.lineTo(x - r * 0.1, y - r * 2.1);
  c.lineTo(x + r * 0.5, y - r * 0.6);
  c.lineTo(x - r * 0.3, y - r * 0.6);
  c.closePath();
  c.fill();
  c.fillStyle = "#e8f1f8";
  c.beginPath();
  c.moveTo(x + r * 0.95, y - r * 2.1);
  c.lineTo(x + r * 0.1, y - r * 2.1);
  c.lineTo(x - r * 0.5, y - r * 0.6);
  c.lineTo(x + r * 0.3, y - r * 0.6);
  c.closePath();
  c.fill();
  const or = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  or.addColorStop(0, OR.clair);
  or.addColorStop(0.55, OR.plein);
  or.addColorStop(1, "#d69a22");
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = or;
  c.fill();
  c.lineWidth = r * 0.2;
  c.strokeStyle = OR.sombre;
  c.beginPath();
  c.arc(x, y, r * 0.62, 0, TAU);
  c.stroke();
}

/** Le globe d'un champion du monde, au trait ; (x, y) est son centre. */
function globe(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = "rgba(125, 220, 236, 0.22)";
  c.strokeStyle = "#cfe6ef";
  c.lineWidth = Math.max(0.8, r * 0.17);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.stroke();
  c.lineWidth = Math.max(0.6, r * 0.13);
  c.beginPath();
  c.ellipse(x, y, r * 0.45, r, 0, 0, TAU);
  c.moveTo(x - r, y);
  c.lineTo(x + r, y);
  c.stroke();
}

/** « MARCHAND », « McINTOSH » : le c de Mc reste petit, comme sur les tableaux d'affichage. */
const capitales = (nom: string) => nom.toUpperCase().replace(/^MC/, "Mc");

/**
 * L'étiquette façon télévision qui suit le champion : drapeau, nom en capitales, médailles d'or.
 * Elle est peinte une fois de jour et une fois de nuit ; à l'image, on ne fait que poser ces deux dessins.
 */
export class Etiquette {
  private largeur = 0;
  private hauteur = 0;
  private dpr = 1;
  private jour!: HTMLCanvasElement;
  private soir!: HTMLCanvasElement;
  private reflet!: HTMLCanvasElement;
  private lReflet = 0;
  private decalage: number; // deux champions côte à côte ne brillent pas en même temps

  constructor(
    private champion: Champion,
    private scene: Scene,
  ) {
    this.decalage = (CHAMPIONS.indexOf(champion) * 2.3) % PERIODE_REFLET;
    this.adapter(scene);
    // la police du site peut arriver après nous : on refait alors l'étiquette, à sa vraie largeur
    const polices = [`700 16px ${POLICE}`, `600 12px ${POLICE}`];
    if (document.fonts && !polices.every((p) => document.fonts.check(p))) {
      Promise.all(polices.map((p) => document.fonts.load(p))).then(
        () => this.adapter(this.scene),
        () => {}, // pas de police : on garde celle du système
      );
    }
  }

  get w() {
    return this.largeur;
  }
  get h() {
    return this.hauteur;
  }

  adapter(scene: Scene): void {
    this.scene = scene;
    this.dpr = scene.dpr;
    const h = (this.hauteur = clamp(Math.round(scene.S * 0.27), 19, 26));
    const [, mesure] = calque(1, 1, 1);
    const plan = this.composer(mesure, h);
    this.largeur = plan.w;
    this.jour = this.peindre(plan, false);
    this.soir = this.peindre(plan, true);

    // le reflet : une barre de lumière penchée
    const lr = (this.lReflet = Math.round(h * 1.5));
    const [cv, c] = calque(lr, h, this.dpr);
    const d = c.createLinearGradient(h * 0.35, 0, lr - h * 0.35, 0);
    d.addColorStop(0, "rgba(255, 226, 140, 0)");
    d.addColorStop(0.5, "rgba(255, 240, 196, 0.62)");
    d.addColorStop(1, "rgba(255, 226, 140, 0)");
    c.transform(1, 0, -0.35, 1, h * 0.175, 0);
    c.fillStyle = d;
    c.fillRect(-h, 0, lr + 2 * h, h);
    this.reflet = cv;
  }

  /** Pose l'étiquette, coin haut gauche en (x, y), après le voile de nuit. */
  dessiner(ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number, nuit: number, t: number): void {
    if (alpha <= 0.004) return;
    const avant = ctx.globalAlpha;
    const w = this.largeur, h = this.hauteur;
    // calée sur les pixels de l'écran : le texte reste net
    x = Math.round(x * this.dpr) / this.dpr;
    y = Math.round(y * this.dpr) / this.dpr;
    const poser = (img: HTMLCanvasElement, a: number) => {
      ctx.globalAlpha = avant * a;
      ctx.drawImage(img, x - MARGE, y - MARGE, img.width / this.dpr, img.height / this.dpr);
    };
    if (nuit < 0.996) poser(this.jour, alpha);
    if (nuit > 0.004) poser(this.soir, alpha * nuit);

    const u = ((t + this.decalage) % PERIODE_REFLET) / DUREE_REFLET;
    if (u >= 0 && u < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, this.arrondi());
      ctx.clip();
      ctx.globalAlpha = avant * alpha * (1 - 0.45 * nuit);
      const k = u * u * (3 - 2 * u);
      ctx.drawImage(this.reflet, x - this.lReflet + k * (w + this.lReflet), y, this.lReflet, h);
      ctx.restore();
    }
    ctx.globalAlpha = avant;
  }

  private arrondi() {
    return Math.round(this.hauteur * 0.17);
  }

  /** Où va chaque chose dans l'étiquette. Le prénom s'efface (initiale, puis rien) quand il n'y a pas la place. */
  private composer(c: CanvasRenderingContext2D, h: number) {
    const { prenom, nom, ors, mondial } = this.champion;
    const fNom = `700 ${Math.round(h * 0.72 * 2) / 2}px ${POLICE}`;
    const fPrenom = `600 ${Math.round(h * 0.52 * 2) / 2}px ${POLICE}`;
    const fFois = `700 ${Math.round(h * 0.6 * 2) / 2}px ${POLICE}`;
    const largeur = (police: string, texte: string) => {
      c.font = police;
      return texte ? c.measureText(texte).width : 0;
    };
    const NOM = capitales(nom);
    const drap = Math.round(h * 1.25), bord = Math.round(h * 0.3), blanc = h * 0.16;
    const lNom = largeur(fNom, NOM);

    // une médaille par titre jusqu'à trois (elles se chevauchent un peu), sinon une seule et « × 23 »
    const r = h * 0.19, pas = r * 1.75;
    const fois = ors > 3 ? `× ${ors}` : "";
    const nMedailles = ors > 3 ? 1 : ors;
    const lFois = fois ? largeur(fFois, fois) + h * 0.12 : 0;
    const lOr = nMedailles ? bord + 2 * r + (nMedailles - 1) * pas + lFois : mondial ? bord + 2 * r : 0;

    const total = (p: string) => drap + bord + (p ? largeur(fPrenom, p) + blanc : 0) + lNom + lOr + bord;
    const max = h < 22 ? LARGEUR_MAX * 0.72 : LARGEUR_MAX * Math.max(1, h / 24); // plus courte sur téléphone
    const choix = [prenom.toUpperCase(), `${prenom[0].toUpperCase()}.`, ""];
    const P = choix.find((p) => total(p) <= max) ?? "";
    const xNom = drap + bord + (P ? largeur(fPrenom, P) + blanc : 0);
    return { w: Math.ceil(total(P)), h, drap, bord, P, NOM, xNom, xOr: xNom + lNom + bord + r, r, pas, nMedailles, fois, fNom, fPrenom, fFois };
  }

  private peindre(p: ReturnType<Etiquette["composer"]>, nuit: boolean): HTMLCanvasElement {
    const { w, h } = p;
    const [cv, c] = calque(w + 2 * MARGE, h + 2 * MARGE, this.dpr);
    const titre = this.champion.ors > 0;
    const rayon = this.arrondi();
    c.translate(MARGE, MARGE);

    // l'ombre portée, puis le bandeau bleu nuit
    c.save();
    c.shadowColor = nuit ? "rgba(0, 8, 18, 0.55)" : "rgba(3, 32, 52, 0.42)";
    c.shadowBlur = 5 * this.dpr;
    c.shadowOffsetY = 1.5 * this.dpr;
    c.fillStyle = "#063049";
    c.beginPath();
    c.roundRect(0, 0, w, h, rayon);
    c.fill();
    c.restore();

    c.save();
    c.beginPath();
    c.roundRect(0, 0, w, h, rayon);
    c.clip();
    const fond = c.createLinearGradient(0, 0, 0, h);
    fond.addColorStop(0, nuit ? "#123c58" : "#0b4263");
    fond.addColorStop(1, nuit ? "#08263b" : "#052a41");
    c.fillStyle = fond;
    c.fillRect(0, 0, w, h);

    drapeau(c, this.champion.pays, 0, 0, p.drap, h);
    // un léger pli de lumière sur le drapeau, et la séparation
    const pli = c.createLinearGradient(0, 0, p.drap, h);
    pli.addColorStop(0, "rgba(255, 255, 255, 0.16)");
    pli.addColorStop(0.5, "rgba(255, 255, 255, 0)");
    pli.addColorStop(1, "rgba(4, 22, 40, 0.2)");
    c.fillStyle = pli;
    c.fillRect(0, 0, p.drap, h);
    if (nuit) {
      c.fillStyle = "rgba(6, 26, 44, 0.2)";
      c.fillRect(0, 0, p.drap, h);
    }

    // le filet doré sous le nom ; argenté pour qui n'a pas de titre olympique
    const filet = Math.max(1.5, h * 0.08);
    const or = c.createLinearGradient(p.drap, 0, w, 0);
    or.addColorStop(0, titre ? "#d99e27" : "#8fa9b8");
    or.addColorStop(0.5, titre ? "#ffdc7a" : "#dbe8ee");
    or.addColorStop(1, titre ? "#d99e27" : "#8fa9b8");
    c.fillStyle = or;
    c.fillRect(p.drap, h - filet, w - p.drap, filet);

    // les capitales de Barlow Condensed font 0,7 de la taille du texte : on les centre au-dessus du filet
    const milieu = (h - filet) / 2;
    const base = (police: string) => milieu + parseFloat(police.slice(4)) * 0.35;
    c.textBaseline = "alphabetic";
    if (p.P) {
      c.font = p.fPrenom;
      c.fillStyle = nuit ? "#8fb9cd" : "#a9d0e2";
      c.fillText(p.P, p.drap + p.bord, base(p.fNom)); // même ligne de base que le nom
    }
    c.font = p.fNom;
    c.fillStyle = nuit ? "#e4f2f7" : "#ffffff";
    c.fillText(p.NOM, p.xNom, base(p.fNom));

    for (let i = p.nMedailles - 1; i >= 0; i--) medaille(c, p.xOr + i * p.pas, milieu + p.r * 0.62, p.r);
    if (!titre && this.champion.mondial) globe(c, p.xOr, milieu, p.r * 1.1);
    if (p.fois) {
      c.font = p.fFois;
      c.fillStyle = "#ffd766";
      c.fillText(p.fois, p.xOr + p.r + h * 0.12, base(p.fFois));
    }
    c.restore();

    if (nuit) {
      // un filet clair détache le bandeau de l'eau sombre
      c.strokeStyle = "rgba(125, 220, 236, 0.32)";
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(0.5, 0.5, w - 1, h - 1, rayon);
      c.stroke();
    }
    return cv;
  }
}

// ---------- Le sillage ----------

/**
 * Paillettes dorées du sillage d'un champion : le dessin d'une étincelle à quatre branches, centrée dans un carré de
 * 16 px CSS. Le bassin la pose en la tournant, en la rapetissant et en jouant sur sa transparence.
 */
export function etincelle(dpr: number): HTMLCanvasElement {
  const T = 16, m = T / 2;
  const [cv, c] = calque(T, T, dpr);
  const halo = c.createRadialGradient(m, m, 0, m, m, m * 0.8);
  halo.addColorStop(0, "rgba(255, 214, 92, 0.6)");
  halo.addColorStop(0.45, "rgba(255, 204, 70, 0.2)");
  halo.addColorStop(1, "rgba(255, 204, 70, 0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, T, T);
  const branches = (R: number, creux: number, couleur: string) => {
    c.beginPath();
    c.moveTo(m, m - R);
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + ((i + 1) * Math.PI) / 2, b = a - Math.PI / 4;
      c.quadraticCurveTo(m + creux * Math.cos(b), m + creux * Math.sin(b), m + R * Math.cos(a), m + R * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = couleur;
    c.fill();
  };
  branches(7.4, 1.1, "#ffcf4d");
  branches(4.6, 0.7, "#fffbe6");
  return cv;
}
