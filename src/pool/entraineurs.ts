// Les entraîneurs au bord du bassin : Philippe Lucas, Bob Bowman et le coach du club, en petites caricatures amicales.
//
// Un entraîneur arrive par l'allée, vient se poster au bord de l'eau entre deux plots, suit les nageurs des yeux,
// fait quelques pas de côté, regarde son chrono, et leur crie des choses. Il est vu du dessus, comme tout le monde
// sur la plage, mais un peu plus grand que nature et la tête légèrement renversée : on voit ses lunettes, sa crinière
// ou sa casquette. Le reste se joue dans la bulle : son portrait de face, qui ouvre la bouche quand il parle, son nom,
// et ce qu'il dit. Les phrases viennent d'ailleurs (dire) ; ici, on le fait vivre et on le dessine.
//
// Repères : le personnage est dessiné en « tailles d'entraîneur » (U, un peu plus que S), x vers l'avant, y à sa droite.
// Les têtes sont dessinées en rayons de tête, et les portraits dans un disque de rayon 50.

import { allee, pxm, xEau, xPlage, yLigne, type Cote } from "./plage";
import { TAU, angle, calque, clamp, clamp01, css, lerp, melange, pick, rand, rgb, type P2, type RGB, type Scene } from "./scene";

export type IdEntraineur = "lucas" | "bowman" | "eswim";
type C2D = CanvasRenderingContext2D;
type Ton = "crie" | "parle";
type Geste = "repos" | "hanches" | "croises" | "chrono" | "leves" | "moulin" | "pointe" | "explique";

interface Fiche {
  nom: string;
  /** Couleur du disque derrière le portrait, et du nom dans la bulle (de jour, de nuit). */
  disque: string;
  accent: string;
  accentNuit: string;
  peau: string;
  /** Manches (null : bras nus), short, et chaussures (null : des tongs). */
  manche: string | null;
  jambes: string;
  chaussures: string | null;
  /** Carrure : largeur des épaules par rapport à un nageur. */
  carrure: number;
}

export const ENTRAINEURS: Record<IdEntraineur, Fiche> = {
  lucas: {
    nom: "Philippe Lucas",
    disque: "#2aa3c9",
    accent: "#c8232f",
    accentNuit: "#ffd23f",
    peau: "#dd9468",
    manche: null,
    jambes: "#22344f",
    chaussures: null,
    carrure: 1.1,
  },
  bowman: {
    nom: "Bob Bowman",
    disque: "#f0a04b",
    accent: "#b04d08",
    accentNuit: "#ffb067",
    peau: "#efbf9f",
    manche: "#7f8c9a",
    jambes: "#d3bf97",
    chaussures: "#f1f4f5",
    carrure: 1,
  },
  eswim: {
    nom: "Coach ESWIM",
    disque: "#8fd3df",
    accent: "#1d5fd0",
    accentNuit: "#7ddcec",
    peau: "#c98d61",
    manche: "#0b3f63",
    jambes: "#eef2f4",
    chaussures: "#e0323f",
    carrure: 1,
  },
};

const ENCRE = "#063049";
const TRAIT = "#33211a"; // contour des portraits
const ROUGE = "#e0323f";
const JAUNE = "#ffd23f";
const NUIT_FOND: RGB = [15, 42, 62];
const NUIT_TEXTE = "#e4f2f7";
const OR = "#f5c542";

const MARCHE = 0.86; // vitesse de marche (S/s), un peu plus pressé qu'un nageur
const BORD = 0.6; // où il se poste, en mètres du bord de l'eau
const LIBRE = 0.8; // le milieu de la place libre à côté d'un plot, en mètres depuis le milieu de la ligne
const JEU = 0.13; // les petits pas de côté, en mètres autour de cette place
const TETE = 0.112; // rayon de la tête (U)
const PORTRAIT = 54; // diamètre du portrait dans la bulle, en px
const ETROITE = 190; // largeur de bulle (px) sous laquelle le portrait passe au-dessus du texte
const MARGE = 7; // entre la bulle et le bord de l'écran, en px

// ---------- Outils de dessin ----------

/** Ajoute au chemin une courbe fermée et lisse qui passe près des points (par leurs milieux). */
function galet(c: C2D | Path2D, pts: readonly P2[]) {
  const n = pts.length;
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

/** Ajoute au chemin des courbes [cx, cy, x, y] qui se rejoignent en pointe : des mèches de cheveux (mx = -1 : en miroir). */
function pointes(c: C2D | Path2D, x: number, y: number, courbes: readonly number[][], mx = 1) {
  c.moveTo(x * mx, y);
  for (const [a, b, d, e] of courbes) c.quadraticCurveTo(a * mx, b, d * mx, e);
}

/** Un bâton aux bouts ronds, ajouté au chemin (toujours dans le même sens, pour que l'ombre s'additionne). */
function baton(c: C2D, x0: number, y0: number, x1: number, y1: number, r: number) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  c.moveTo(x0 + Math.cos(a + Math.PI / 2) * r, y0 + Math.sin(a + Math.PI / 2) * r);
  c.arc(x0, y0, r, a + Math.PI / 2, a + 1.5 * Math.PI);
  c.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
}

function rond(c: C2D, x: number, y: number, r: number, couleur: string) {
  c.fillStyle = couleur;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function ovale(c: C2D, x: number, y: number, rx: number, ry: number, couleur: string, ang = 0) {
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, ang, 0, TAU);
  c.fill();
}

/** Des mèches : une suite de traits courbes [x0, y0, cx, cy, x1, y1]. */
function meches(c: C2D, traits: readonly number[][], couleur: string, largeur: number) {
  c.strokeStyle = couleur;
  c.lineWidth = largeur;
  c.beginPath();
  for (const [x0, y0, cx, cy, x1, y1] of traits) {
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
  }
  c.stroke();
}

const fonce = (hex: string, k: number) => css(melange(rgb(hex), [20, 14, 24], k));
const clair = (hex: string, k: number) => css(melange(rgb(hex), [255, 255, 255], k));

// ---------- Le personnage vu du dessus ----------

/** Le torse et les épaules, dans le sens des aiguilles d'une montre. */
const TORSE: P2[] = [
  [0.162, 0.05],
  [0.13, 0.11],
  [0.06, 0.164],
  [-0.025, 0.162],
  [-0.068, 0.09],
  [-0.07, -0.09],
  [-0.025, -0.162],
  [0.06, -0.164],
  [0.13, -0.11],
  [0.162, -0.05],
];

/** La crinière de Philippe Lucas, vue du dessus : elle part de la nuque et tombe en longues mèches dans le dos. */
const CRINIERE = [
  [-0.4, 1.2, -0.8, 1.1],
  [-1.2, 1.02, -1.62, 1.16],
  [-1.96, 1.24, -2.16, 1.02],
  [-2.02, 0.88, -2.04, 0.72],
  [-2.3, 0.74, -2.46, 0.44],
  [-2.3, 0.34, -2.28, 0.2],
  [-2.5, 0.08, -2.54, -0.24],
  [-2.36, -0.28, -2.28, -0.4],
  [-2.38, -0.66, -2.24, -0.98],
  [-2.08, -0.9, -1.94, -0.94],
  [-1.72, -1.24, -1.36, -1.2],
  [-1.1, -1.1, -0.8, -1.1],
  [-0.4, -1.2, 0.1, -0.9],
];
/** Les ondulations, dans le prolongement des cheveux plaqués, jusqu'aux pointes. */
const ONDES = [
  [-0.8, 0.74, -1.5, 0.62, -2.06, 0.94],
  [-0.8, 0.38, -1.6, 0.2, -2.36, 0.48],
  [-0.8, 0.0, -1.6, -0.22, -2.44, -0.1],
  [-0.8, -0.38, -1.5, -0.66, -2.2, -0.62],
  [-0.8, -0.74, -1.3, -1.02, -1.86, -0.98],
];

function peindreCriniere(c: C2D) {
  c.lineJoin = "round";
  c.beginPath();
  pointes(c, 0.1, 0.9, CRINIERE);
  c.closePath();
  c.strokeStyle = "#8f6b2a";
  c.lineWidth = 0.18;
  c.stroke();
  c.fillStyle = "#efcf7c";
  c.fill();
  c.save();
  c.clip();
  meches(c, ONDES, "#c99f50", 0.09);
  const reflets = [
    [-1.5, 0.8, -1.76, 0.82, -1.98, 0.92],
    [-1.46, 0.5, -1.8, 0.4, -2.2, 0.52],
    [-1.5, 0.06, -1.86, -0.06, -2.24, 0.0],
    [-1.4, -0.36, -1.76, -0.5, -2.1, -0.48],
    [-1.2, -0.8, -1.5, -0.9, -1.76, -0.88],
  ];
  meches(c, reflets, "#fdeebc", 0.15);
  c.restore();
}

/** Le visage renversé vers l'avant : peau, nez, bouche (0 fermée, 1 grande ouverte). */
function visageDessus(c: C2D, peau: string, ouverte: number) {
  c.beginPath();
  galet(c, [
    [1.22 + 0.14 * ouverte, 0.3],
    [0.95, 0.72],
    [0.4, 0.95],
    [-0.3, 0.98],
    [-0.98, 0.6],
    [-0.98, -0.6],
    [-0.3, -0.98],
    [0.4, -0.95],
    [0.95, -0.72],
    [1.22 + 0.14 * ouverte, -0.3],
  ]);
  c.fillStyle = peau;
  c.fill();
  c.strokeStyle = fonce(peau, 0.62);
  c.lineWidth = 0.13;
  c.stroke();
  if (ouverte > 0.3) ovale(c, 1.08, 0, 0.13, 0.27, "#5a1118");
  else {
    c.strokeStyle = fonce(peau, 0.55);
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(1.06, -0.2);
    c.quadraticCurveTo(1.12, 0, 1.06, 0.2);
    c.stroke();
  }
  ovale(c, 0.84, 0, 0.17, 0.12, clair(peau, 0.3));
}

function lunettesDessus(c: C2D, verre: string, monture: string, x: number, rx: number, ry: number) {
  c.strokeStyle = monture;
  c.lineWidth = 0.13;
  c.beginPath();
  c.moveTo(x, -0.95);
  c.lineTo(x, 0.95);
  c.stroke();
  for (const s of [1, -1]) {
    c.beginPath();
    c.ellipse(x, 0.4 * s, rx, ry, 0, 0, TAU);
    c.fillStyle = verre;
    c.fill();
    c.stroke();
  }
}

/** La tête vue du dessus, en rayons de tête. */
function peindreTete(c: C2D, id: IdEntraineur, ouverte: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  const f = ENTRAINEURS[id];
  visageDessus(c, f.peau, ouverte);
  if (id === "lucas") {
    lunettesDessus(c, "#0e141b", "#0e141b", 0.55, 0.2, 0.36);
    c.strokeStyle = "rgba(190, 230, 245, 0.85)";
    c.lineWidth = 0.08;
    c.beginPath();
    c.moveTo(0.62, -0.58);
    c.lineTo(0.5, -0.4);
    c.moveTo(0.62, 0.24);
    c.lineTo(0.5, 0.42);
    c.stroke();
    // les oreilles, l'anneau doré
    for (const s of [1, -1]) ovale(c, 0.12, 1.0 * s, 0.2, 0.13, fonce(f.peau, 0.12));
    c.strokeStyle = OR;
    c.lineWidth = 0.1;
    c.beginPath();
    c.arc(0.26, 1.14, 0.13, 0, TAU);
    c.stroke();
    // les cheveux plaqués en arrière : ils partent du front et filent vers la nuque
    c.beginPath();
    c.moveTo(0.26, 0);
    c.quadraticCurveTo(0.24, 0.5, -0.02, 0.88);
    c.bezierCurveTo(-0.3, 1.16, -0.7, 1.12, -1.0, 0.98);
    c.bezierCurveTo(-1.36, 0.6, -1.36, -0.6, -1.0, -0.98);
    c.bezierCurveTo(-0.7, -1.12, -0.3, -1.16, -0.02, -0.88);
    c.quadraticCurveTo(0.24, -0.5, 0.26, 0);
    c.closePath();
    c.fillStyle = "#efcf7c";
    c.fill();
    c.strokeStyle = "#a87a34";
    c.lineWidth = 0.08;
    c.beginPath();
    c.moveTo(-0.3, 1.04);
    c.quadraticCurveTo(0.22, 0.6, 0.26, 0);
    c.quadraticCurveTo(0.22, -0.6, -0.3, -1.04);
    c.stroke();
    meches(c, [-0.74, -0.38, 0, 0.38, 0.74].map((y) => [0.12 - y * y * 0.5, y * 0.8, -0.4, y * 1.14, -1.1, y]), "#c99f50", 0.08);
    // le reflet du soleil en travers du crâne
    meches(c, [-0.58, -0.2, 0.18, 0.55].map((y) => [-0.08 - y * y * 0.4, y * 0.9, -0.35, y * 1.08, -0.68, y * 1.05]), "#fff3c8", 0.17);
  } else if (id === "bowman") {
    lunettesDessus(c, "rgba(235, 247, 252, 0.9)", "#2b3038", 0.56, 0.19, 0.32);
    rond(c, 0.6, 0.38, 0.1, "#39566b");
    rond(c, 0.6, -0.38, 0.1, "#39566b");
    c.beginPath();
    galet(c, [
      [0.12, 0.3],
      [-0.02, 0.72],
      [0.34, 1.02],
      [-0.2, 1.1],
      [-0.85, 0.85],
      [-1.14, 0.3],
      [-1.14, -0.3],
      [-0.85, -0.85],
      [-0.2, -1.1],
      [0.34, -1.02],
      [-0.02, -0.72],
      [0.12, -0.3],
    ]);
    c.fillStyle = "#cfd5da";
    c.fill();
    c.strokeStyle = "#5e666f";
    c.lineWidth = 0.1;
    c.stroke();
    const m: number[][] = [];
    for (const y of [-0.62, -0.3, 0.02, 0.34]) m.push([-0.04, y, -0.3, y + 0.24, -0.72, y * 0.9 + 0.12]);
    meches(c, m, "#f7f9fa", 0.13);
  } else {
    // la casquette du club : la visière devant, le dôme, le bouton et la bande claire du logo
    c.beginPath();
    galet(c, [
      [1.32, 0.35],
      [1.05, 0.85],
      [0.3, 1.02],
      [0.3, -1.02],
      [1.05, -0.85],
      [1.32, -0.35],
    ]);
    c.fillStyle = "#1d5fd0";
    c.fill();
    c.strokeStyle = "#04202f";
    c.lineWidth = 0.12;
    c.stroke();
    c.beginPath();
    c.arc(-0.1, 0, 1.06, 0, TAU);
    c.fillStyle = "#0b3f63";
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(143, 211, 223, 0.45)";
    c.lineWidth = 0.07;
    c.beginPath();
    for (const a of [0.9, 2.4, -0.9, -2.4]) {
      c.moveTo(-0.1, 0);
      c.quadraticCurveTo(-0.1 + Math.cos(a) * 0.5, Math.sin(a) * 0.62, -0.1 + Math.cos(a) * 0.98, Math.sin(a) * 0.98);
    }
    c.stroke();
    // l'aileron du requin, sur le devant
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(0.36, -0.44);
    c.quadraticCurveTo(0.74, -0.3, 0.76, 0.18);
    c.quadraticCurveTo(0.56, 0.12, 0.36, 0.42);
    c.closePath();
    c.fill();
    rond(c, -0.1, 0, 0.12, "#8fd3df");
  }
}

/** Les vêtements et les bijoux, sur le torse (en U, x vers l'avant). */
function peindreTorse(c: C2D, id: IdEntraineur) {
  c.lineCap = "round";
  c.lineJoin = "round";
  const f = ENTRAINEURS[id];
  const forme = new Path2D();
  galet(forme, TORSE);
  c.fillStyle = f.manche ?? f.peau;
  c.fill(forme);
  c.strokeStyle = fonce(f.manche ?? f.peau, 0.6);
  c.lineWidth = 0.014;
  c.stroke(forme);
  c.save();
  c.clip(forme);
  if (id === "lucas") {
    // débardeur noir : deux bretelles, un grand col, et la chaîne en or sur la peau
    c.strokeStyle = "#171c24";
    c.lineWidth = 0.05;
    c.beginPath();
    for (const s of [1, -1]) {
      c.moveTo(-0.08, 0.1 * s);
      c.lineTo(0.12, 0.1 * s);
    }
    c.stroke();
    c.fillStyle = "#171c24";
    c.beginPath();
    c.moveTo(0.085, 0.12);
    c.quadraticCurveTo(0.2, 0, 0.085, -0.12);
    c.lineTo(0.19, -0.14);
    c.lineTo(0.19, 0.14);
    c.closePath();
    c.fill();
    for (const [col, l] of [["#8a5c0c", 0.032], [OR, 0.022]] as [string, number][]) {
      c.strokeStyle = col;
      c.lineWidth = l;
      c.beginPath();
      c.moveTo(-0.02, 0.066);
      c.bezierCurveTo(0.158, 0.072, 0.158, -0.072, -0.02, -0.066);
      c.stroke();
    }
    rond(c, 0.128, 0, 0.017, "#ffe48a");
  } else {
    // le reflet clair des épaules, le col, le cordon du sifflet
    const bow = id === "bowman";
    c.strokeStyle = clair(f.manche!, 0.18);
    c.lineWidth = 0.022;
    c.beginPath();
    c.moveTo(0.0, 0.14);
    c.lineTo(0.085, 0.1);
    c.moveTo(0.0, -0.14);
    c.lineTo(0.085, -0.1);
    c.stroke();
    c.fillStyle = bow ? "#5f6b78" : "#ffffff";
    for (const s of [1, -1]) {
      c.beginPath();
      c.moveTo(0.02, 0.09 * s);
      c.lineTo(0.09, 0.07 * s);
      c.lineTo(0.138, 0.012 * s);
      c.lineTo(0.07, 0.0);
      c.closePath();
      c.fill();
    }
    if (!bow) {
      c.strokeStyle = ROUGE;
      c.lineWidth = 0.012;
      c.beginPath();
      c.moveTo(0.03, 0.07);
      c.lineTo(0.15, 0.006);
      c.lineTo(0.03, -0.07);
      c.stroke();
      ovale(c, 0.142, 0.004, 0.015, 0.024, JAUNE);
    }
  }
  c.restore();
}

// ---------- Les portraits ----------

/** Ce que fait le visage du portrait. */
interface Mine {
  bouche: number; // 0 fermée, 1 grande ouverte
  crie: boolean;
}

/** Pose un chemin plein avec son contour. */
function plein(c: C2D, couleur: string, trace: () => void, trait: string | null = TRAIT, largeur = 2) {
  c.beginPath();
  trace();
  c.fillStyle = couleur;
  c.fill();
  if (trait) {
    c.strokeStyle = trait;
    c.lineWidth = largeur;
    c.stroke();
  }
}

/** Le bas du visage descend quand la bouche s'ouvre. */
function visage(c: C2D, large: number, menton: number, carre: number) {
  c.moveTo(-large, -30);
  c.bezierCurveTo(-large - 0.5, -10, -large + 1.5, menton * 0.35, -carre, menton - 5);
  c.bezierCurveTo(-carre * 0.55, menton + 1.6, carre * 0.55, menton + 1.6, carre, menton - 5);
  c.bezierCurveTo(large - 1.5, menton * 0.35, large + 0.5, -10, large, -30);
  c.bezierCurveTo(large, -52, -large, -52, -large, -30);
  c.closePath();
}

/** La lumière vient d'en haut à gauche : le côté droit du visage est dans l'ombre. */
function ombreVisage(c: C2D, peau: string, large: number, menton: number, carre: number) {
  c.save();
  c.beginPath();
  visage(c, large, menton, carre);
  c.clip();
  c.fillStyle = fonce(peau, 0.22);
  c.beginPath();
  c.moveTo(large + 4, -50);
  c.lineTo(large - 6, -30);
  c.bezierCurveTo(large - 5, -6, large - 8, menton * 0.4, 3, menton + 1);
  c.lineTo(large + 4, menton + 6);
  c.closePath();
  c.fill();
  c.fillStyle = clair(peau, 0.28);
  c.beginPath();
  c.ellipse(-large * 0.62, -8, 4, 6.5, 0.25, 0, TAU);
  c.fill();
  c.restore();
}

function nez(c: C2D, peau: string, y: number, l: number) {
  plein(
    c,
    clair(peau, 0.1),
    () => {
      c.moveTo(-l * 0.45, y - 11);
      c.quadraticCurveTo(-l * 1.25, y - 2, -l, y);
      c.quadraticCurveTo(0, y + 3.4, l, y);
      c.quadraticCurveTo(l * 1.25, y - 2, l * 0.45, y - 11);
    },
    null,
  );
  c.strokeStyle = fonce(peau, 0.5);
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(-l * 1.05, y - 2.5);
  c.quadraticCurveTo(-l, y + 0.6, -l * 0.4, y + 0.6);
  c.quadraticCurveTo(0, y + 2.4, l * 0.4, y + 0.6);
  c.quadraticCurveTo(l, y + 0.6, l * 1.05, y - 2.5);
  c.stroke();
}

/** La bouche ouverte : les dents du haut, la langue au fond. */
function boucheOuverte(c: C2D, y: number, l: number, h: number, crie: boolean) {
  const trace = () => {
    c.moveTo(-l, y);
    c.quadraticCurveTo(0, y - (crie ? 3.2 : 1.2), l, y);
    c.bezierCurveTo(l * 1.02, y + h * 0.75, l * 0.55, y + h, 0, y + h);
    c.bezierCurveTo(-l * 0.55, y + h, -l * 1.02, y + h * 0.75, -l, y);
    c.closePath();
  };
  plein(c, "#4d0d15", trace, "#3a0a10", 2);
  c.save();
  c.beginPath();
  trace();
  c.clip();
  ovale(c, 0, y + h * 1.02, l * 0.66, h * 0.42, "#d9535a");
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.moveTo(-l, y - 4);
  c.lineTo(l, y - 4);
  c.lineTo(l * 0.86, y + Math.min(3.4, h * 0.34));
  c.quadraticCurveTo(0, y + Math.min(4, h * 0.36) - (crie ? 1.6 : 0), -l * 0.86, y + Math.min(3.4, h * 0.34));
  c.closePath();
  c.fill();
  c.restore();
}

// La nuque longue de Philippe Lucas, vue de face : une moitié (l'autre est en miroir), des mèches qui finissent en pointe.
const NUQUE = [
  [22, -56, 27, -38],
  [30, -26, 28, -14],
  [33, -4, 30, 6],
  [36, 14, 34, 21],
  [37, 28, 45, 31],
  [36, 36, 30, 31],
  [32, 38, 36, 43],
  [26, 42, 23, 33],
  [21, 40, 22, 46],
  [12, 36, 10, 10],
  [6, 0, 0, 0],
];

function portraitLucas(c: C2D, m: Mine) {
  const f = ENTRAINEURS.lucas, o = m.bouche;
  const BLOND = "#f2d27c", OMBRE = "#c99d4d", CLAIR = "#fff1c2", BRUN = "#7a581f";
  // les cheveux longs dans la nuque, qui tombent derrière les oreilles jusqu'aux épaules
  for (const s of [1, -1]) plein(c, "#e6bf63", () => pointes(c, 0, -57, NUQUE, s), BRUN);
  for (const s of [1, -1]) {
    meches(
      c,
      [
        [26 * s, -6, 30 * s, 4, 27 * s, 14],
        [27 * s, 14, 28 * s, 24, 34 * s, 29.5],
        [21 * s, 2, 25 * s, 14, 22 * s, 24],
        [22 * s, 24, 23 * s, 34, 29 * s, 38],
      ],
      OMBRE,
      2,
    );
    meches(c, [[28 * s, -9, 31 * s, 2, 30 * s, 11], [31 * s, 17, 31 * s, 24, 37 * s, 29.5], [24 * s, 8, 26 * s, 16, 25 * s, 25]], CLAIR, 2);
  }
  // le cou épais, les épaules bronzées, le débardeur noir
  plein(c, fonce(f.peau, 0.14), () => {
    c.moveTo(-14, 2);
    c.lineTo(-15, 22);
    c.bezierCurveTo(-28, 28, -46, 31, -52, 46);
    c.lineTo(-52, 60);
    c.lineTo(52, 60);
    c.lineTo(52, 46);
    c.bezierCurveTo(46, 31, 28, 28, 15, 22);
    c.lineTo(14, 2);
    c.closePath();
  });
  ovale(c, -33, 38, 7, 3.4, clair(f.peau, 0.16), -0.4);
  plein(
    c,
    "#171c24",
    () => {
      c.moveTo(-26, 27.6);
      c.bezierCurveTo(-21, 43, -10, 48, 0, 48);
      c.bezierCurveTo(10, 48, 21, 43, 26, 27.6);
      c.lineTo(36, 32);
      c.lineTo(38, 60);
      c.lineTo(-38, 60);
      c.lineTo(-36, 32);
      c.closePath();
    },
    "#05080c",
    1.6,
  );
  // la grosse chaîne dorée
  for (const [col, w] of [["#7a4f08", 6.4], [OR, 4.2]] as [string, number][]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-15.5, 21);
    c.bezierCurveTo(-13, 43, 13, 43, 15.5, 21);
    c.stroke();
  }
  c.strokeStyle = "#fff4c4";
  c.lineWidth = 1.5;
  c.setLineDash([1.8, 3.4]);
  c.beginPath();
  c.moveTo(-15, 21);
  c.bezierCurveTo(-12.6, 42, 12.6, 42, 15, 21);
  c.stroke();
  c.setLineDash([]);

  // les oreilles, l'anneau doré
  for (const s of [1, -1]) plein(c, fonce(f.peau, s > 0 ? 0.2 : 0.06), () => c.ellipse(24.5 * s, -15, 4.4, 7, 0.12 * s, 0, TAU));
  for (const [col, w] of [["#7a4f08", 3.6], [OR, 2]] as [string, number][]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.arc(-26, -5.6, 3.6, 0, TAU);
    c.stroke();
  }

  // le visage, large, la mâchoire carrée
  const menton = 15 + 7.5 * o;
  const tete = () => visage(c, 23.5, menton, 16);
  plein(c, f.peau, tete);
  ombreVisage(c, f.peau, 23.5, menton, 16);
  // une barbe de quelques jours, grisonnante
  c.save();
  c.beginPath();
  tete();
  c.clip();
  c.fillStyle = "rgba(118, 104, 92, 0.42)";
  c.beginPath();
  c.moveTo(-26, -14);
  c.quadraticCurveTo(-19, 1, -10.5, -1.6);
  c.quadraticCurveTo(0, -5, 10.5, -1.6);
  c.quadraticCurveTo(19, 1, 26, -14);
  c.lineTo(28, 34);
  c.lineTo(-28, 34);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(240, 232, 220, 0.6)";
  c.lineWidth = 1.1;
  c.beginPath();
  for (const [x, y] of [[-17, 1], [-14.5, 6.5], [-9, 12], [-4.5, 13], [0.5, 13], [5, 13], [10, 11.5], [14.5, 6], [17.5, 0], [-18.5, -4.5]]) {
    c.moveTo(x, y + 6.5 * o * (1 - Math.abs(x) / 22));
    c.lineTo(x * 0.98, y + 2 + 6.5 * o * (1 - Math.abs(x) / 22));
  }
  c.stroke();
  c.restore();
  // les rides : le front, les plis de la bouche, et la colère entre les sourcils
  c.strokeStyle = fonce(f.peau, 0.42);
  c.lineWidth = 1.5;
  c.beginPath();
  for (const s of [1, -1]) {
    c.moveTo(8 * s, -5.5);
    c.quadraticCurveTo(14 * s, -2, (13.5 + o) * s, 5 + 3 * o);
  }
  c.moveTo(-11, -38);
  c.quadraticCurveTo(0, -40, 11, -38);
  if (m.crie) {
    c.moveTo(-2.2, -34);
    c.lineTo(-1.4, -29);
    c.moveTo(2.2, -34);
    c.lineTo(1.4, -29);
  }
  c.stroke();
  if (o > 0.15) boucheOuverte(c, 1.8, 8.4 + 3.4 * o, 4 + 12.5 * o, m.crie);
  else {
    c.strokeStyle = "#6d2f24";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-8, 6);
    c.quadraticCurveTo(0, 3, 8, 6);
    c.stroke();
    c.strokeStyle = fonce(f.peau, 0.35);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-4, 10);
    c.quadraticCurveTo(0, 9, 4, 10);
    c.stroke();
  }
  nez(c, f.peau, -3.5, 5.4);

  // les sourcils, froncés quand il crie
  c.strokeStyle = "#a57a2c";
  c.lineWidth = 3.2;
  c.beginPath();
  for (const s of [1, -1]) {
    c.moveTo(4.5 * s, m.crie ? -28.5 : -31);
    c.quadraticCurveTo(12 * s, m.crie ? -34 : -35, 20 * s, m.crie ? -34.5 : -31.5);
  }
  c.stroke();
  // les lunettes de soleil
  c.strokeStyle = "#0b1017";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-25, -24.5);
  c.lineTo(-20, -26);
  c.lineTo(20, -26);
  c.lineTo(25, -24.5);
  c.stroke();
  for (const s of [1, -1]) {
    const verre = () => {
      c.moveTo(2.4 * s, -27);
      c.lineTo(22 * s, -27.5);
      c.quadraticCurveTo(24 * s, -18, 18 * s, -12.4);
      c.quadraticCurveTo(9.6 * s, -8.4, 4.6 * s, -15.6);
      c.quadraticCurveTo(2.2 * s, -20, 2.4 * s, -27);
      c.closePath();
    };
    plein(c, "#141b25", verre, "#05080c", 1.8);
    c.save();
    c.beginPath();
    verre();
    c.clip();
    // le bassin se reflète dans les verres
    c.fillStyle = "rgba(76, 176, 214, 0.55)";
    c.fillRect(-26, -15.5, 52, 8);
    c.fillStyle = "rgba(255, 255, 255, 0.82)";
    const x = s > 0 ? 7.5 : -18.5;
    c.beginPath();
    c.moveTo(x + 3.4, -29);
    c.lineTo(x + 7.4, -29);
    c.lineTo(x + 2.4, -14);
    c.lineTo(x - 0.6, -14);
    c.closePath();
    c.fill();
    c.restore();
  }

  // les cheveux blonds plaqués en arrière, le front dégagé ; ils passent derrière les oreilles et rejoignent la nuque
  const front = () => {
    c.quadraticCurveTo(22, -33, 17.5, -38.5);
    c.quadraticCurveTo(10, -44.5, 0, -44);
    c.quadraticCurveTo(-10, -44.5, -17.5, -38.5);
    c.quadraticCurveTo(-22, -33, -23, -23);
  };
  c.beginPath();
  c.moveTo(-23, -23);
  c.quadraticCurveTo(-27, -21, -29.5, -14);
  c.bezierCurveTo(-34.5, -36, -27, -60.5, -4, -61);
  c.bezierCurveTo(-1, -62.4, 3, -62, 5, -61);
  c.bezierCurveTo(27, -60, 34.5, -36, 29.5, -14);
  c.quadraticCurveTo(27, -21, 23, -23);
  front();
  c.closePath();
  c.fillStyle = BLOND;
  c.fill();
  // le contour, seulement à l'extérieur ; au front, une ombre douce
  c.strokeStyle = BRUN;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-29.5, -14);
  c.bezierCurveTo(-34.5, -36, -27, -60.5, -4, -61);
  c.bezierCurveTo(-1, -62.4, 3, -62, 5, -61);
  c.bezierCurveTo(27, -60, 34.5, -36, 29.5, -14);
  c.stroke();
  c.strokeStyle = "#b07f3c";
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(23, -23);
  front();
  c.stroke();
  // les mèches partent du front et s'écartent vers l'arrière
  const peigne: number[][] = [], reflets: number[][] = [];
  for (const s of [1, -1]) {
    peigne.push(
      [5 * s, -45, 7 * s, -51, 14 * s, -57],
      [13 * s, -42.4, 17 * s, -49, 24 * s, -50],
      [19.5 * s, -36.5, 25 * s, -41, 29.5 * s, -38],
      [22.6 * s, -28, 27 * s, -30, 30.4 * s, -24],
    );
    reflets.push([9 * s, -45.6, 12 * s, -51, 19 * s, -54], [17 * s, -40.6, 21 * s, -45.4, 27 * s, -44.6]);
  }
  meches(c, peigne, "#d3a959", 1.6);
  meches(c, reflets, CLAIR, 2.4);
  meches(c, [[-1, -46, -2, -52, -6, -58]], CLAIR, 2.6);
}

function portraitBowman(c: C2D, m: Mine) {
  const f = ENTRAINEURS.bowman, o = m.bouche;
  const GRIS = "#cbd1d7", GRIS_F = "#8b949d", GRIS_C = "#fbfcfd";
  // le polo gris, un liseré blanc au col
  plein(c, fonce(f.peau, 0.14), () => {
    c.moveTo(-11, 4);
    c.lineTo(-12, 30);
    c.lineTo(12, 30);
    c.lineTo(11, 4);
    c.closePath();
  });
  plein(c, f.manche!, () => {
    c.moveTo(-13, 23);
    c.bezierCurveTo(-26, 28, -44, 30, -49, 46);
    c.lineTo(-49, 60);
    c.lineTo(49, 60);
    c.lineTo(49, 46);
    c.bezierCurveTo(44, 30, 26, 28, 13, 23);
    c.lineTo(0, 40);
    c.closePath();
  });
  for (const s of [1, -1]) {
    plein(c, "#96a3b0", () => {
      c.moveTo(12 * s, 19);
      c.lineTo(21 * s, 27);
      c.lineTo(9 * s, 41);
      c.lineTo(0, 36);
      c.closePath();
    });
    c.strokeStyle = "#ffffff";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18.6 * s, 27);
    c.lineTo(8.8 * s, 38);
    c.stroke();
  }
  // les boutons
  rond(c, 0, 44.5, 1.4, "#ffffff");

  // les oreilles
  for (const s of [1, -1]) {
    plein(c, fonce(f.peau, s > 0 ? 0.2 : 0.06), () => c.ellipse(23.5 * s, -17, 4.4, 7, 0.12 * s, 0, TAU));
  }
  const menton = 16 + 5.5 * o;
  plein(c, f.peau, () => visage(c, 22.5, menton, 13));
  ombreVisage(c, f.peau, 22.5, menton, 13);
  // les joues roses et les rides du sourire
  ovale(c, -14, -4, 5, 3.6, "rgba(226, 104, 88, 0.3)");
  ovale(c, 14, -4, 5, 3.6, "rgba(200, 80, 70, 0.3)");
  c.strokeStyle = fonce(f.peau, 0.36);
  c.lineWidth = 1.4;
  c.beginPath();
  for (const s of [1, -1]) {
    c.moveTo(7.5 * s, -4.5);
    c.quadraticCurveTo(13 * s, -1, 12.5 * s, 5);
  }
  c.moveTo(-9, -38);
  c.quadraticCurveTo(0, -39.6, 9, -38);
  c.stroke();

  if (o > 0.15) boucheOuverte(c, 3, 8 + 1.6 * o, 4 + 9 * o, m.crie);
  else {
    // un léger sourire en coin
    c.strokeStyle = "#8c4034";
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-8.5, 3.4);
    c.quadraticCurveTo(0, 9.4, 9, 2.6);
    c.stroke();
    c.strokeStyle = fonce(f.peau, 0.35);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-3.5, 10.6);
    c.quadraticCurveTo(0, 11.8, 3.5, 10.6);
    c.stroke();
  }
  nez(c, f.peau, -3, 5);

  // les yeux, puis les lunettes fines par-dessus
  for (const s of [1, -1]) {
    ovale(c, 10.5 * s, -19, 4.6, 3.5, "#ffffff");
    rond(c, 10.5 * s + 0.6, -18.8, 2.5, "#3f6f94");
    rond(c, 10.5 * s + 0.6, -18.8, 1.3, "#10161d");
    c.strokeStyle = "#5b3a2c";
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(10.5 * s - 5, -19.4);
    c.quadraticCurveTo(10.5 * s, -24.4, 10.5 * s + 5, -19.4);
    c.stroke();
    c.beginPath();
    c.roundRect(10.5 * s - 8, -26, 16, 13.4, 4);
    c.fillStyle = "rgba(214, 240, 250, 0.28)";
    c.fill();
    c.strokeStyle = "#2b333d";
    c.lineWidth = 1.7;
    c.stroke();
    c.strokeStyle = "rgba(255, 255, 255, 0.9)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(10.5 * s - 5.6, -20);
    c.lineTo(10.5 * s - 2.6, -23.6);
    c.stroke();
  }
  c.strokeStyle = "#2b333d";
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(-2.5, -21);
  c.quadraticCurveTo(0, -23, 2.5, -21);
  c.moveTo(-18.5, -22);
  c.lineTo(-23, -21);
  c.moveTo(18.5, -22);
  c.lineTo(23, -21);
  c.stroke();
  // les sourcils gris, relevés quand il crie
  const h = m.crie ? -33 : -30.5;
  c.strokeStyle = "#a3abb3";
  c.lineWidth = 3;
  c.beginPath();
  for (const s of [1, -1]) {
    c.moveTo(5 * s, h + 1.4);
    c.quadraticCurveTo(11 * s, h - 2, 17.5 * s, h + 2);
  }
  c.stroke();

  // les cheveux courts et gris, dégarnis aux tempes
  plein(
    c,
    GRIS,
    () =>
      galet(c, [
        [-24.5, -18],
        [-26.5, -32],
        [-24, -46],
        [-14, -55],
        [0, -57.5],
        [14, -55],
        [24, -46],
        [26.5, -32],
        [24.5, -18],
        [21.5, -22],
        [20.5, -33],
        [16, -42],
        [8, -42.5],
        [0, -46],
        [-8, -42.5],
        [-16, -42],
        [-20.5, -33],
        [-21.5, -22],
      ]),
    "#4d555e",
  );
  meches(
    c,
    [
      [-21, -44, -14, -51, -5, -52],
      [-15, -46, -9, -49, -2, -48.5],
      [3, -52, 12, -51, 19, -45],
      [4, -48, 10, -48, 14, -45.5],
    ],
    GRIS_C,
    2,
  );
  meches(c, [[-23.5, -24, -24.4, -31, -22.6, -39], [23.5, -24, 24.4, -31, 22.6, -39]], GRIS_F, 1.8);
}

function portraitEswim(c: C2D, m: Mine) {
  const f = ENTRAINEURS.eswim, o = m.bouche;
  // le cou, le polo bleu marine à col blanc
  plein(c, fonce(f.peau, 0.18), () => {
    c.moveTo(-11, 4);
    c.lineTo(-12, 32);
    c.lineTo(12, 32);
    c.lineTo(11, 4);
    c.closePath();
  });
  plein(c, f.manche!, () => {
    c.moveTo(-13, 23);
    c.bezierCurveTo(-26, 28, -44, 30, -49, 46);
    c.lineTo(-49, 60);
    c.lineTo(49, 60);
    c.lineTo(49, 46);
    c.bezierCurveTo(44, 30, 26, 28, 13, 23);
    c.lineTo(0, 42);
    c.closePath();
  });
  for (const s of [1, -1]) {
    plein(c, "#ffffff", () => {
      c.moveTo(12 * s, 19);
      c.lineTo(21 * s, 27);
      c.lineTo(9 * s, 40);
      c.lineTo(0, 35);
      c.closePath();
    });
  }
  // les cheveux bruns sur les côtés, les oreilles
  for (const s of [1, -1]) {
    plein(c, "#3b2618", () => {
      c.moveTo(18 * s, -36);
      c.lineTo(25 * s, -34);
      c.quadraticCurveTo(26.5 * s, -24, 23 * s, -16);
      c.lineTo(18 * s, -16);
      c.closePath();
    });
    plein(c, fonce(f.peau, s > 0 ? 0.22 : 0.06), () => c.ellipse(23.5 * s, -14.5, 4.4, 6.6, 0.12 * s, 0, TAU));
  }
  const menton = 16 + 6 * o;
  plein(c, f.peau, () => visage(c, 22, menton, 13));
  ombreVisage(c, f.peau, 22, menton, 13);
  // une barbe courte
  c.save();
  c.beginPath();
  visage(c, 22, menton, 13);
  c.clip();
  c.fillStyle = "#4a3020";
  c.beginPath();
  c.moveTo(-24, -16);
  c.quadraticCurveTo(-19, 2, -12.5, 0);
  c.quadraticCurveTo(-6, -3.4, 0, -1.6);
  c.quadraticCurveTo(6, -3.4, 12.5, 0);
  c.quadraticCurveTo(19, 2, 24, -16);
  c.lineTo(26, 32);
  c.lineTo(-26, 32);
  c.closePath();
  c.fill();
  c.restore();
  if (o > 0.15) boucheOuverte(c, 3.4, 7.6 + 2 * o, 3.6 + 9 * o, m.crie);
  else {
    c.strokeStyle = "#e4a58a";
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-7, 5);
    c.quadraticCurveTo(0, 9, 7, 5);
    c.stroke();
  }
  nez(c, f.peau, -4, 4.8);
  // les yeux et les sourcils, sous la visière
  for (const s of [1, -1]) {
    ovale(c, 10 * s, -18, 4.6, 3.8, "#ffffff");
    rond(c, 10 * s + 0.6, -17.6, 2.5, "#4a2c17");
    rond(c, 10 * s + 0.1, -18.5, 0.9, "#ffffff");
    c.strokeStyle = "#2c1b10";
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(10 * s - 5, -18.6);
    c.quadraticCurveTo(10 * s, -23.6, 10 * s + 5, -18.6);
    c.stroke();
  }
  c.strokeStyle = "#2c1b10";
  c.lineWidth = 3;
  c.beginPath();
  for (const s of [1, -1]) {
    c.moveTo(4.6 * s, m.crie ? -23.4 : -25.4);
    c.lineTo(16 * s, m.crie ? -27 : -26);
  }
  c.stroke();
  // la casquette : le dôme, l'aileron du requin, la visière
  plein(
    c,
    "#0b3f63",
    () => {
      c.moveTo(-26, -32);
      c.bezierCurveTo(-27, -50, -16, -62, 0, -62);
      c.bezierCurveTo(16, -62, 27, -50, 26, -32);
      c.closePath();
    },
    "#04202f",
  );
  c.fillStyle = "rgba(143, 211, 223, 0.28)";
  c.beginPath();
  c.ellipse(-13, -50, 7, 3.6, -0.75, 0, TAU);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.moveTo(-10, -37);
  c.quadraticCurveTo(-5, -53, 9, -55);
  c.quadraticCurveTo(4.5, -46, 10, -37);
  c.closePath();
  c.fill();
  plein(
    c,
    "#1d5fd0",
    () => {
      c.moveTo(-27, -31);
      c.quadraticCurveTo(0, -42, 27, -31);
      c.quadraticCurveTo(27, -25.5, 21, -26.5);
      c.quadraticCurveTo(0, -33, -21, -26.5);
      c.quadraticCurveTo(-27, -25.5, -27, -31);
      c.closePath();
    },
    "#04202f",
  );
  // le sifflet au bout de son cordon rouge
  c.strokeStyle = ROUGE;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-15, 25);
  c.quadraticCurveTo(-11, 34, -2, 37);
  c.moveTo(15, 25);
  c.quadraticCurveTo(11, 34, 0, 37);
  c.stroke();
  plein(
    c,
    JAUNE,
    () => {
      c.moveTo(-6, 34.6);
      c.lineTo(11, 34.6);
      c.lineTo(11, 38.6);
      c.lineTo(3.4, 39);
      c.arc(-2, 39.4, 5.2, 0, Math.PI * 1.25);
      c.closePath();
    },
    "#6d4c00",
    1.6,
  );
}

const PORTRAITS: Record<IdEntraineur, (c: C2D, m: Mine) => void> = { lucas: portraitLucas, bowman: portraitBowman, eswim: portraitEswim };

// ---------- La bulle ----------

interface Bulle {
  ton: Ton;
  texte: string;
  etroite: boolean; // peu de place : le portrait est posé sur le bord de la bulle, et non à côté du texte
  w: number;
  h: number;
  corps: Path2D; // le contour, sans la pointe
  jour: HTMLCanvasElement; // le nom et le texte
  nuit: HTMLCanvasElement | null; // la même chose en clair, faite quand la nuit tombe
  peindre: (nuit: boolean) => HTMLCanvasElement;
  t: number; // depuis qu'elle est là
  duree: number;
  discours: number; // le temps où il bouge les lèvres
  sortie: number; // -1 : elle reste ; sinon, avancement de son départ (s)
}

/** Une espace insécable devant « ! », « ? », « : » : ils ne passent jamais seuls à la ligne. */
const insecables = (s: string) => s.trim().replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

function couper(c: C2D, mots: string[], largeur: number): string[] {
  const lignes: string[] = [];
  let l = "";
  for (const mot of mots) {
    const essai = l ? `${l} ${mot}` : mot;
    if (l && c.measureText(essai).width > largeur) {
      lignes.push(l);
      l = mot;
    } else l = essai;
  }
  lignes.push(l);
  return lignes;
}

/** Bulle hérissée : un rectangle aux bords en dents de scie, un peu irréguliers (toujours les mêmes pour un même texte). */
function herisson(w: number, h: number, graine: number): Path2D {
  const p = new Path2D();
  const r = 13;
  const droites: [number, number, number, number][] = [
    [r, 0, w - r, 0],
    [w, r, w, h - r],
    [w - r, h, r, h],
    [0, h - r, 0, r],
  ];
  let g = graine;
  const hasard = () => ((g = (g * 16807 + 11) % 2147483647) % 1000) / 1000;
  let premier = true;
  const aller = (x: number, y: number) => {
    if (premier) p.moveTo(x, y);
    else p.lineTo(x, y);
    premier = false;
  };
  droites.forEach(([x0, y0, x1, y1], i) => {
    const nx = [0, 1, 0, -1][i], ny = [-1, 0, 1, 0][i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 17));
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 0.32 + 0.36 * hasard()) / n;
      aller(lerp(x0, x1, a), lerp(y0, y1, a));
      const pic = 4.5 + 3.5 * hasard();
      aller(lerp(x0, x1, b) + nx * pic, lerp(y0, y1, b) + ny * pic);
    }
    aller(x1, y1);
    // la grande pointe du coin
    const jx = i === 0 || i === 1 ? w : 0, jy = i === 1 || i === 2 ? h : 0;
    const dx = jx ? 1 : -1, dy = jy ? 1 : -1;
    aller(jx + dx * 3.5, jy + dy * 3.5);
  });
  p.closePath();
  return p;
}

// ---------- L'entraîneur ----------

/** Où sont le coude et la main d'un bras (en U), et si la main est levée (0 : le long du corps, 1 : en l'air). */
type Bras = [number, number, number, number, number];

const cible: Bras = [0, 0, 0, 0, 0]; // le geste visé, recalculé pour chaque bras

/** Les contours des bras, plus foncés que la peau et la manche. */
const CONTOURS = Object.fromEntries(
  Object.entries(ENTRAINEURS).map(([id, f]) => [id, { peau: fonce(f.peau, 0.55), manche: fonce(f.manche ?? f.peau, 0.55) }]),
) as Record<IdEntraineur, { peau: string; manche: string }>;

export class Entraineur {
  /** Largeur maximale de la bulle, portrait compris (px). */
  static largeurBulle = 250;
  /** Largeur de la barre de défilement, posée sur le bord droit du bassin (px). */
  static barre = 0;

  x = 0;
  y = 0;
  private _etat: "arrive" | "bord" | "part" | "fini" = "arrive";
  private g!: Scene["g"];
  private S = 0;
  private U = 0;
  private dpr = 1;
  private haut = 50; // la barre collante du site cache tout au-dessus

  // la marche
  private chemin: P2[] = [];
  private place = 0; // la hauteur où il se poste
  private yCible = 0; // le petit pas de côté en cours
  private cap = 0;
  private capTete = 0;
  private capCriniere = 0; // la crinière suit la tête avec un peu de retard
  private amp = 0;
  private phase = 0;
  private ux = 1; // direction du pas, dans le repère du corps
  private uy = 0;
  private vise: P2 | null = null;

  // les gestes
  private geste: Geste = "repos";
  private tGeste = 0;
  private finGeste = 1.5;
  private bras: Bras[] = [
    [0, 0.185, 0.045, 0.175, 0],
    [0, -0.185, 0.045, -0.175, 0],
  ];
  private temps = rand(0, 10);

  // la parole
  private bulle: Bulle | null = null;
  private bouche = 0;
  private boucheCible = 0;
  private tSyllabe = 0;
  private bascule = 1; // 1 : la bulle est au-dessus de lui, -1 : au-dessous (en douceur entre les deux)
  private dessus = true;

  // les dessins tout prêts
  private torse!: HTMLCanvasElement;
  private tetes!: HTMLCanvasElement[];
  private criniere: HTMLCanvasElement | null = null;
  private disque!: HTMLCanvasElement;
  private portraits = new Map<string, HTMLCanvasElement>();

  constructor(
    readonly id: IdEntraineur,
    scene: Scene,
    readonly cote: Cote,
    y: number,
  ) {
    this.adapter(scene);
    const g = this.g, S = this.S;
    this.place = this.yCible = this.placeLibre(y);
    const duHaut = this.place < g.height / 2;
    this.x = this.xAllee(duHaut ? 1 : -1);
    this.y = duHaut ? -0.6 * S : g.height + 0.6 * S;
    this.cap = this.capTete = this.capCriniere = duHaut ? Math.PI / 2 : -Math.PI / 2;
    this.chemin = [
      [this.x, this.place],
      [this.xBord(), this.place],
    ];
  }

  get etat() {
    return this._etat;
  }

  get parle() {
    return !!this.bulle && this.bulle.sortie < 0;
  }

  /** La fenêtre a changé de taille ou de finesse : on refait les dessins, et on le garde à la même place. */
  adapter(scene: Scene) {
    const avant = this.g, S0 = this.S;
    this.g = scene.g;
    this.S = scene.S;
    this.dpr = scene.dpr;
    this.U = scene.S * lerp(1.32, 1.2, clamp01((scene.S - 40) / 40)); // un peu plus gros sur un petit écran
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    this.haut = 4.3 * rem + 5;
    const g = this.g;
    if (avant && S0 && (avant.width !== g.width || avant.height !== g.height || avant.laneH !== g.laneH || avant.top !== g.top)) {
      const kx = (this.x - xEau(avant, this.cote)) / S0;
      this.x = xEau(g, this.cote) + kx * this.S;
      this.y = (this.y / avant.height) * g.height;
      this.place = this.yCible = this.placeLibre((this.place / avant.height) * g.height);
      if (this._etat === "arrive") this.versLaPlace();
      else if (this._etat === "bord") this.chemin = [[this.xBord(), this.place]];
      else if (this._etat === "part") this.versLaSortie();
    }
    this.preparer();
    if (this.bulle) {
      const b = this.bulle;
      this.bulle = this.composer(b.texte, b.ton);
      Object.assign(this.bulle, { t: b.t, duree: b.duree, sortie: b.sortie });
    }
  }

  // ---------- Où il se tient ----------

  private xBord() {
    return xPlage(this.g, this.cote, BORD);
  }

  /** Dans l'allée, on marche à droite (sens : 1 vers le bas). */
  private xAllee(sens: number) {
    return allee(this.g, this.cote) - sens * 0.1 * pxm(this.g);
  }

  /** La place libre la plus proche : à côté d'un plot, du côté où il n'y a pas de matériel. */
  private placeLibre(y: number) {
    const g = this.g, m = pxm(g);
    let mieux = clamp(y, 0, g.height), d = Infinity;
    for (let k = 0; k < g.lanes; k++) {
      const c = yLigne(g, k) + this.cote * LIBRE * m;
      if (c < this.haut + 0.25 * this.S || c > g.height - 0.3 * this.S) continue;
      const e = Math.abs(c - y);
      if (e < d) {
        d = e;
        mieux = c + clamp(y - c, -JEU * m, JEU * m) * 0.8;
      }
    }
    return mieux;
  }

  private versLaPlace() {
    const x = this.xAllee(Math.sign(this.place - this.y) || 1);
    this.chemin = [
      [x, this.y],
      [x, this.place],
      [this.xBord(), this.place],
    ];
  }

  private versLaSortie() {
    const g = this.g, haut = this.y < g.height / 2;
    const x = this.xAllee(haut ? -1 : 1);
    this.chemin = [
      [x, clamp(this.y + (haut ? -1 : 1) * 0.35 * this.S, -this.S, g.height + this.S)],
      [x, haut ? -0.75 * this.S : g.height + 0.75 * this.S],
    ];
  }

  regarder(p: { x: number; y: number } | null) {
    if (!p) this.vise = null;
    else if (this.vise) {
      this.vise[0] = p.x;
      this.vise[1] = p.y;
    } else this.vise = [p.x, p.y];
  }

  aller(y: number) {
    if (this._etat === "part" || this._etat === "fini") return;
    const p = this.placeLibre(y), m = pxm(this.g);
    if (Math.abs(p - this.place) < 0.05 * m) return;
    const pres = Math.abs(p - this.y) < 2.2 * JEU * m;
    this.place = this.yCible = p;
    // tout près, quelques pas de côté ; plus loin, il contourne le plot par l'allée
    if (this._etat === "bord" && !pres) this.versLaPlace();
    else if (this._etat === "arrive") {
      if (this.chemin.length > 1) this.versLaPlace();
      else this.chemin = [[this.xBord(), p]];
    }
  }

  partir() {
    if (this._etat === "part" || this._etat === "fini") return;
    this._etat = "part";
    this.versLaSortie();
  }

  // ---------- La vie ----------

  update(dt: number) {
    if (this._etat === "fini") return;
    this.temps += dt;
    this.avancer(dt);
    this.parler(dt);
    this.gestes(dt);
  }

  private avancer(dt: number) {
    const S = this.S, m = pxm(this.g);
    const versEau = this.cote < 0 ? 0 : Math.PI;
    const but = this.vise ? Math.atan2(this.vise[1] - this.y, this.vise[0] - this.x) : versEau;
    let v = 0;
    if (this.chemin.length) {
      const [tx, ty] = this.chemin[0];
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < 0.03 * S) {
        this.chemin.shift();
        if (!this.chemin.length) {
          if (this._etat === "part") {
            this._etat = "fini";
            this.bulle = null;
            return;
          }
          this._etat = "bord";
          this.changerGeste("hanches", 2);
        }
      } else {
        // on se tourne vers le prochain point, et l'on marche quand on lui fait à peu près face
        const ecart = angle(Math.atan2(dy, dx) - this.cap);
        this.cap += clamp(ecart, -4.5 * dt, 4.5 * dt);
        v = MARCHE * S * clamp01(Math.cos(ecart) * 1.3 - 0.3);
        const pas = Math.min(d, v * dt);
        this.x += (dx / d) * pas;
        this.y += (dy / d) * pas;
        this.ux += (1 - this.ux) * Math.min(1, dt * 8);
        this.uy += (0 - this.uy) * Math.min(1, dt * 8);
      }
    } else {
      // au bord de l'eau : il suit le nageur d'un petit pas de côté, sans marcher sur le plot
      if (this.vise) {
        const suivi = this.placeLibre(this.place) + clamp(this.vise[1] - this.place, -JEU * m, JEU * m) * 0.9;
        if (Math.abs(suivi - this.yCible) > 0.16 * m) this.yCible = suivi;
      } else this.yCible = this.place;
      const dy = this.yCible - this.y;
      if (Math.abs(dy) > 0.02 * m || this.amp > 0.25) {
        v = clamp(Math.abs(dy) * 3, 0, 0.4 * S);
        this.y += Math.sign(dy) * Math.min(Math.abs(dy), v * dt);
        const a = Math.sign(dy) * (Math.PI / 2) - this.cap;
        this.ux += (Math.cos(a) - this.ux) * Math.min(1, dt * 8);
        this.uy += (Math.sin(a) - this.uy) * Math.min(1, dt * 8);
      }
      // le corps se tourne un peu vers ce qu'il regarde
      const corps = versEau + clamp(angle(but - versEau), -0.75, 0.75) * 0.6;
      this.cap += angle(corps - this.cap) * (1 - Math.exp(-3.2 * dt));
    }
    this.amp += (clamp01(v / (MARCHE * S)) - this.amp) * Math.min(1, dt * 7);
    this.phase = (this.phase + dt * 1.05 * Math.max(this.amp, 0.3) * (this.amp > 0.02 ? 1 : 0)) % 1;

    // la tête : vers le nageur, sans se dévisser le cou ; elle va plus vite que le corps
    const enMarche = this.chemin.length > 0;
    const libre = clamp(angle(but - this.cap), -1.15, 1.15);
    const rel = enMarche && !this.vise ? 0.25 * libre : enMarche ? 0.7 * libre : libre;
    this.capTete += angle(this.cap + rel - this.capTete) * (1 - Math.exp(-7 * dt));
    this.capCriniere += angle(this.capTete - this.capCriniere) * (1 - Math.exp(-5 * dt));
  }

  private changerGeste(g: Geste, duree: number) {
    this.geste = g;
    this.tGeste = 0;
    this.finGeste = duree;
  }

  private gestes(dt: number) {
    this.tGeste += dt;
    const b = this.bulle, enMarche = this.chemin.length > 0;
    const parle = !!b && b.sortie < 0 && b.t < b.discours + 0.35;
    const cri = this.geste === "leves" || this.geste === "moulin" || this.geste === "pointe";
    if (parle && b.ton === "crie") {
      if (!cri || this.tGeste > this.finGeste) {
        const choix: Geste[] = this.geste === "leves" ? ["moulin", "pointe"] : this.geste === "moulin" ? ["pointe", "leves"] : ["moulin", "leves"];
        this.changerGeste(cri ? pick(choix) : pick(["leves", "moulin"] as const), rand(1, 1.7));
      }
    } else if (parle) {
      if (this.geste !== "explique") this.changerGeste("explique", 99);
    } else if (enMarche) {
      if (this.geste !== "repos") this.changerGeste("repos", 99);
    } else if (cri || this.geste === "explique" || this.geste === "repos" || this.tGeste > this.finGeste) {
      const choix = (["hanches", "croises", "chrono", "hanches"] as Geste[]).filter((g) => g !== this.geste);
      const g = pick(choix);
      this.changerGeste(g, g === "chrono" ? rand(1.6, 2.6) : rand(3, 7));
    }
    const vif = 1 - Math.exp(-(cri ? 16 : 8) * dt);
    for (let i = 0; i < 2; i++) {
      this.viser(i, cible);
      const bras = this.bras[i];
      for (let k = 0; k < 5; k++) bras[k] += (cible[k] - bras[k]) * vif;
    }
  }

  /** Où ce bras veut aller (0 : le droit, 1 : le gauche). */
  private viser(i: number, r: Bras) {
    const s = i ? -1 : 1, t = this.tGeste, T = this.temps;
    const poser = (ex: number, ey: number, hx: number, hy: number, h = 0) => {
      r[0] = ex;
      r[1] = ey * s;
      r[2] = hx;
      r[3] = hy * s;
      r[4] = h;
    };
    // la feuille de séance ne quitte pas la main gauche de Bob Bowman
    const feuille = i === 1 && this.id === "bowman";
    const souffle = 0.004 * Math.sin(T * 2.1);
    switch (this.geste) {
      case "hanches":
        return feuille ? poser(0.07, 0.205, 0.165, 0.125) : poser(-0.045, 0.25 + souffle, 0.05, 0.14);
      case "croises":
        if (feuille) return poser(0.09, 0.18, 0.165, 0.07);
        return i ? poser(0.1, 0.17, 0.15, 0.02) : poser(0.115, 0.165 + souffle, 0.165, -0.05);
      case "chrono":
        // Bob Bowman, lui, relit sa feuille
        if (this.id === "bowman") return i ? poser(0.11, 0.19, 0.195, 0.05) : poser(0.02, 0.205, 0.12, 0.17);
        return i ? poser(-0.045, 0.25, 0.05, 0.14) : poser(0.115, 0.185, 0.205, 0.05);
      case "leves": {
        const a = 0.035 * Math.sin(t * 15 + i * 2);
        return poser(0.085, 0.23, 0.2 + a, 0.285 - a, 1);
      }
      case "moulin": {
        // un bras fait de grands cercles (« allez, allez ! »), l'autre main en porte-voix
        if (i) return feuille ? poser(0.06, 0.235, 0.16 + 0.03 * Math.sin(t * 13), 0.25, 0.8) : poser(0.13, 0.17, 0.155, 0.085, 0.6);
        const a = t * TAU * 1.55;
        const c = Math.cos(a), h = Math.sin(a);
        return poser(0.05 + 0.085 * c, 0.2 + 0.015 * h, 0.06 + 0.235 * c, 0.215 + 0.02 * h, 0.5 + 0.5 * h);
      }
      case "pointe": {
        if (i) return feuille ? poser(0.07, 0.205, 0.165, 0.135) : poser(-0.045, 0.25, 0.05, 0.14);
        const p = 0.03 * Math.sin(t * 11);
        const a = clamp(angle(this.capTete - this.cap), -0.5, 0.5), l = 0.33 + p;
        return poser(0.15, 0.15 + 0.06 * a, 0.03 + l * Math.cos(a), 0.12 + l * Math.sin(a), 0.7);
      }
      case "explique":
        if (i) return feuille ? poser(0.07, 0.205, 0.165, 0.125) : poser(-0.045, 0.25, 0.05, 0.14);
        return poser(0.09, 0.205, 0.2 + 0.028 * Math.sin(t * 5.3), 0.15 + 0.045 * Math.sin(t * 3.7), 0.35);
      default: {
        const w = this.amp * Math.sin(TAU * this.phase + (i ? 0 : Math.PI));
        if (feuille) return poser(0.04, 0.2, 0.13, 0.17);
        return poser(0.05 * w, 0.188, 0.045 + 0.12 * w, 0.178);
      }
    }
  }

  // ---------- La parole ----------

  dire(texte: string, ton: Ton) {
    if (this._etat === "fini" || !texte.trim()) return;
    this.bulle = this.composer(texte, ton);
    this.tSyllabe = 0;
    this.choisirCote();
    this.bascule = this.dessus ? 1 : -1;
    // les polices du site ne sont pas encore là : on recompose la bulle quand elles arrivent
    const b = this.bulle, police = ton === "crie" ? '700 16px "Barlow Condensed"' : '400 13px "Lexend"';
    if (document.fonts && !document.fonts.check(police)) {
      document.fonts.load(police).then(() => {
        if (this.bulle === b) this.bulle = Object.assign(this.composer(texte, ton), { t: b.t, sortie: b.sortie });
      }, () => undefined);
    }
  }

  private parler(dt: number) {
    const b = this.bulle;
    if (b) {
      b.t += dt;
      this.choisirCote();
      const c = this.dessus ? 1 : -1;
      this.bascule += clamp(c - this.bascule, -7 * dt, 7 * dt);
      const dehors = this.y < 0.1 * this.S || this.y > this.g.height - 0.05 * this.S;
      if (b.sortie < 0 && (b.t > b.duree || (dehors && this._etat === "part"))) b.sortie = 0;
      else if (b.sortie >= 0 && (b.sortie += dt) > 0.16) this.bulle = null;
      // les lèvres : une syllabe tous les dixièmes de seconde, une respiration de temps en temps
      this.tSyllabe -= dt;
      if (this.tSyllabe <= 0) {
        const crie = b.ton === "crie";
        const pause = Math.random() < 0.13;
        if (b.t > b.discours || pause) this.boucheCible = 0;
        else if (this.boucheCible > (crie ? 0.75 : 0.3)) this.boucheCible = rand(0, crie ? 0.5 : 0.15);
        else this.boucheCible = crie ? rand(0.8, 1) : rand(0.35, 0.65);
        this.tSyllabe = crie ? rand(0.1, 0.2) : rand(0.08, 0.15);
      }
    } else this.boucheCible = 0;
    this.bouche += (this.boucheCible - this.bouche) * (1 - Math.exp(-26 * dt));
  }

  /** La bulle est au-dessus de lui quand elle y tient sous la barre du site, sinon au-dessous. */
  private choisirCote() {
    const b = this.bulle!;
    const place = this.y - this.ecart() - b.h - this.haut - (b.etroite ? PORTRAIT / 2 : 0);
    if (place < -2) this.dessus = false;
    else if (place > 10 || this.y + this.ecart() + b.h > this.g.height - MARGE) this.dessus = true;
  }

  /** De sa tête au bord de la bulle. */
  private ecart() {
    return 0.2 * this.U + (this.bulle?.ton === "crie" ? 20 : 15);
  }

  /** Compose la bulle : coupe le texte, choisit la taille, dessine le contour. */
  private composer(texte: string, ton: Ton): Bulle {
    const f = ENTRAINEURS[this.id], crie = ton === "crie";
    const [, mesure] = calque(1, 1, 1);
    const mots = insecables(texte).split(" ");
    const pics = crie ? 7 : 0; // ce qui dépasse du contour
    const max = Math.min(Entraineur.largeurBulle, this.g.width - 2 * MARGE);
    const etroite = max < ETROITE;
    const chevauche = etroite ? 0 : 11; // le portrait dépasse du bord de la bulle
    const xTexte = etroite ? 12 : PORTRAIT - chevauche + 8;
    const largeur = max - chevauche - pics - xTexte - 12;
    let corps = crie ? 17 : 13, lignes: string[] = [];
    const police = () => (crie ? `700 ${corps}px "Barlow Condensed", "Arial Narrow", sans-serif` : `400 ${corps}px "Lexend", sans-serif`);
    for (; ; corps--) {
      mesure.font = police();
      lignes = couper(mesure, mots, largeur);
      if (lignes.length <= 4 || corps <= (crie ? 14 : 12)) break;
    }
    // on resserre la bulle tant que le nombre de lignes ne change pas : pas de mot tout seul à la fin
    let a = Math.max(...mots.map((x) => mesure.measureText(x).width)), b = largeur;
    for (let i = 0; i < 7 && a < b; i++) {
      const k = (a + b) / 2;
      if (couper(mesure, mots, k).length > lignes.length) a = k;
      else b = k;
    }
    lignes = couper(mesure, mots, b + 0.5);
    const lTexte = Math.max(...lignes.map((l) => mesure.measureText(l).width));
    const policeNom = '700 12px "Barlow Condensed", "Arial Narrow", sans-serif';
    const nom = f.nom.toUpperCase();
    mesure.font = policeNom;
    mesure.letterSpacing = "0.8px";
    const lNom = mesure.measureText(nom).width;

    const pas = Math.round(corps * (crie ? 1.08 : 1.3));
    const interieur = 14 + lignes.length * pas;
    const haut = etroite ? PORTRAIT / 2 + 2 : 0; // la moitié du portrait est dans la bulle
    const h = Math.max(crie ? 50 : 52, interieur + (crie ? 15 : 17)) + haut;
    const w = Math.ceil(xTexte + Math.max(lTexte, lNom) + 12);
    const x0 = this.cote < 0 ? xTexte : 12;
    const y0 = Math.round((h + haut - interieur) / 2);

    const peindre = (nuit: boolean) => {
      const [cv, c] = calque(w, h, this.dpr);
      c.textBaseline = "alphabetic";
      c.fillStyle = nuit ? f.accentNuit : f.accent;
      c.font = policeNom;
      c.letterSpacing = "0.8px";
      c.fillText(nom, x0, y0 + 9.5);
      c.letterSpacing = "0px";
      c.fillStyle = nuit ? NUIT_TEXTE : ENCRE;
      c.font = police();
      lignes.forEach((l, i) => c.fillText(l, x0, y0 + 14 + pas * i + corps * (crie ? 0.88 : 0.98)));
      return cv;
    };

    let contour: Path2D;
    if (crie) contour = herisson(w, h, 7 + texte.length * 31);
    else {
      contour = new Path2D();
      contour.roundRect(0, 0, w, h, Math.min(17, h / 2));
    }
    const n = texte.length;
    return {
      ton,
      texte,
      etroite,
      w,
      h,
      corps: contour,
      jour: peindre(false),
      nuit: null,
      peindre,
      t: 0,
      duree: clamp(1.8 + 0.06 * n, 2.5, 6),
      discours: clamp(0.5 + 0.05 * n, 0.9, 4.8),
      sortie: -1,
    };
  }

  // ---------- Les dessins tout prêts ----------

  private preparer() {
    const fin = this.dpr * 2; // ils tournent : dessinés deux fois plus fin, ils restent nets
    const U = this.U, r = TETE * U;
    let c: C2D;
    [this.torse, c] = calque(0.42 * U, 0.42 * U, fin);
    c.scale(U, U);
    c.translate(0.21, 0.21);
    peindreTorse(c, this.id);
    this.tetes = [0, 1].map((ouverte) => {
      const [cv, x] = calque(3.6 * r, 3.6 * r, fin);
      x.scale(r, r);
      x.translate(1.8, 1.8);
      peindreTete(x, this.id, ouverte);
      return cv;
    });
    if (this.id === "lucas") {
      [this.criniere, c] = calque(5.6 * r, 5.6 * r, fin);
      c.scale(r, r);
      c.translate(2.8, 2.8);
      c.lineCap = "round";
      peindreCriniere(c);
    }
    // le disque derrière le portrait
    const D = PORTRAIT + 6;
    [this.disque, c] = calque(D, D, this.dpr);
    c.translate(D / 2, D / 2);
    const R = PORTRAIT / 2;
    rond(c, 0, 0, R + 1, ENCRE);
    rond(c, 0, 0, R - 0.6, "#ffffff");
    const f = ENTRAINEURS[this.id];
    const fond = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    fond.addColorStop(0, clair(f.disque, 0.42));
    fond.addColorStop(1, f.disque);
    c.fillStyle = fond;
    c.beginPath();
    c.arc(0, 0, R - 2.4, 0, TAU);
    c.fill();
    this.portraits.clear();
  }

  /** Le portrait avec cette bouche (fermée, entrouverte, grande ouverte), dessiné la première fois qu'on en a besoin. */
  private portrait(ouverture: number, crie: boolean) {
    const k = ouverture < 0.2 ? 0 : ouverture < 0.68 ? 1 : 2;
    const cle = `${k}${crie}`;
    let cv = this.portraits.get(cle);
    if (!cv) {
      let c: C2D;
      const u = PORTRAIT / 100;
      [cv, c] = calque(120 * u, 130 * u, this.dpr * 1.5);
      c.scale(u, u);
      c.translate(60, 72);
      c.lineCap = "round";
      c.lineJoin = "round";
      // le buste est coupé par le disque en bas ; la tête en dépasse en haut
      c.beginPath();
      c.moveTo(-60, -72);
      c.lineTo(60, -72);
      c.lineTo(45.5, 0);
      c.arc(0, 0, 45.5, 0, Math.PI);
      c.closePath();
      c.clip();
      PORTRAITS[this.id](c, { bouche: [0, 0.5, 1][k], crie });
      this.portraits.set(cle, cv);
    }
    return cv;
  }

  // ---------- Dessin ----------

  dessiner(ctx: CanvasRenderingContext2D) {
    if (this._etat === "fini") return;
    const U = this.U, S = this.S, f = ENTRAINEURS[this.id];
    const large = f.carrure;
    const pas = this.amp * Math.sin(TAU * this.phase);
    const crie = this.parle && this.bulle!.ton === "crie";
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // son ombre sur le carrelage
    ctx.save();
    ctx.translate(this.x + 0.06 * S, this.y + 0.09 * S);
    ctx.rotate(this.cap);
    ctx.scale(U, U);
    ctx.beginPath();
    galet(ctx, TORSE);
    const lever = this.id === "lucas" ? 1.35 : 1.1;
    const tx = 0.01 + TETE * lever;
    ctx.moveTo(tx, 0);
    ctx.arc(0.01, 0, TETE * lever, 0, TAU);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, b = this.bras[i];
      baton(ctx, 0.01, s * 0.14, b[0], b[1], 0.03);
      baton(ctx, b[0], b[1], b[2], b[3], 0.026);
    }
    ctx.fillStyle = "rgba(6, 48, 73, 0.24)";
    ctx.fill();
    ctx.restore();

    ctx.translate(this.x, this.y);
    ctx.rotate(this.cap);
    ctx.scale(U, U);
    // les jambes et les pieds, sous le corps
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, e = 0.15 * pas * s;
      const fx = 0.035 + e * this.ux, fy = s * 0.062 + e * this.uy;
      ctx.strokeStyle = f.jambes;
      ctx.lineWidth = 0.088;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.058);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      const px = fx + 0.112, incline = s * 0.12;
      if (f.chaussures) {
        ctx.beginPath();
        ctx.ellipse(px, fy, 0.062, 0.038, incline, 0, TAU);
        ctx.fillStyle = f.chaussures;
        ctx.fill();
        ctx.strokeStyle = "rgba(20, 28, 36, 0.55)";
        ctx.lineWidth = 0.012;
        ctx.stroke();
      } else {
        // pieds nus dans des tongs
        ovale(ctx, px + 0.004, fy, 0.074, 0.043, "#1b2430", incline);
        ovale(ctx, px, fy, 0.062, 0.033, f.peau, incline);
        ctx.strokeStyle = "#1b2430";
        ctx.lineWidth = 0.014;
        ctx.beginPath();
        ctx.moveTo(px - 0.012, fy - 0.034);
        ctx.lineTo(px + 0.034, fy);
        ctx.lineTo(px - 0.012, fy + 0.034);
        ctx.stroke();
      }
    }
    ctx.drawImage(this.torse, -0.21, -0.21 * large, 0.42, 0.42 * large);
    for (let i = 0; i < 2; i++) if (this.bras[i][4] <= 0.5) this.dessinerBras(ctx, i);

    // la tête : un peu en arrière, pour laisser voir le haut du torse ; elle avance quand il crie
    const rel = angle(this.capTete - this.cap);
    const penche = this.geste === "chrono" && this.amp < 0.3 ? 0.025 : 0;
    const secoue = crie ? 0.012 * Math.sin(this.temps * 17) : 0;
    const hx = -0.062 + penche + secoue + 0.02 * this.bouche, hy = crie ? 0.006 * Math.sin(this.temps * 23) : 0;
    if (this.criniere) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(rel + clamp(angle(this.capCriniere - this.capTete), -0.5, 0.5) + 0.05 * pas + secoue * 5);
      ctx.drawImage(this.criniere, -2.8 * TETE, -2.8 * TETE, 5.6 * TETE, 5.6 * TETE);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rel);
    ctx.drawImage(this.tetes[this.bouche > 0.35 ? 1 : 0], -1.8 * TETE, -1.8 * TETE, 3.6 * TETE, 3.6 * TETE);
    if (crie && this.bouche > 0.3) {
      // sa voix porte
      ctx.strokeStyle = `rgba(224, 50, 63, ${(0.9 * this.bouche).toFixed(2)})`;
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      for (const a of [-0.5, 0, 0.5]) {
        const r0 = 0.2 + 0.02 * this.bouche, r1 = r0 + (a ? 0.05 : 0.065);
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 2; i++) if (this.bras[i][4] > 0.5) this.dessinerBras(ctx, i);
    ctx.restore();
  }

  private dessinerBras(ctx: C2D, i: number) {
    const f = ENTRAINEURS[this.id], s = i ? -1 : 1;
    const [ex, ey, hx, hy, h] = this.bras[i];
    const ax = 0.01, ay = s * 0.142 * f.carrure, gros = (1 + 0.16 * h) * f.carrure;
    const trait = CONTOURS[this.id];
    ctx.strokeStyle = trait.peau;
    ctx.lineWidth = 0.066 * gros;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = f.peau;
    ctx.lineWidth = 0.046 * gros;
    ctx.stroke();
    if (f.manche) {
      const k = 0.72, mx = lerp(ax, ex, k), my = lerp(ay, ey, k);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(mx, my);
      ctx.strokeStyle = trait.manche;
      ctx.lineWidth = 0.082 * gros;
      ctx.stroke();
      ctx.strokeStyle = f.manche;
      ctx.lineWidth = 0.062 * gros;
      ctx.stroke();
    }
    const l = Math.hypot(hx - ex, hy - ey) || 1, dx = (hx - ex) / l, dy = (hy - ey) / l;
    if (this.id === "bowman" && i === 1) {
      // la feuille de séance sur sa planchette
      ctx.save();
      ctx.translate(hx + 0.02, hy + 0.02);
      ctx.rotate(-0.25 + 0.12 * h * Math.sin(this.temps * 13));
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(-0.065, -0.055, 0.15, 0.115);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-0.052, -0.046, 0.126, 0.097);
      ctx.fillStyle = "#7f93a1";
      for (let k = 0; k < 4; k++) ctx.fillRect(-0.036 + k * 0.026, -0.034, 0.01, k === 3 ? 0.04 : 0.072);
      ctx.restore();
    }
    if (this.id === "bowman" && i === 0) {
      // sa bouteille d'eau
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.atan2(dy, dx) + 1.15);
      ctx.fillStyle = "#1c5f86";
      ctx.beginPath();
      ctx.roundRect(-0.075, -0.03, 0.13, 0.06, 0.018);
      ctx.fill();
      ctx.fillStyle = "#7fd0ea";
      ctx.beginPath();
      ctx.roundRect(-0.066, -0.021, 0.112, 0.042, 0.012);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0.052, -0.017, 0.03, 0.034);
      ctx.restore();
    }
    // la main ; la grosse gourmette au poignet droit, la montre en métal à gauche
    ctx.beginPath();
    ctx.arc(hx, hy, 0.034 * gros, 0, TAU);
    ctx.fillStyle = trait.peau;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 0.026 * gros, 0, TAU);
    ctx.fillStyle = f.peau;
    ctx.fill();
    if (this.id === "lucas") {
      const bx = hx - dx * 0.042, by = hy - dy * 0.042;
      ctx.strokeStyle = i ? "#e8eef1" : OR;
      ctx.lineWidth = 0.021;
      ctx.beginPath();
      ctx.moveTo(bx - dy * 0.027, by + dx * 0.027);
      ctx.lineTo(bx + dy * 0.027, by - dx * 0.027);
      ctx.stroke();
      if (i) rond(ctx, bx, by, 0.015, "#5d6b76");
    }
    // le chrono : Philippe Lucas ne le lâche jamais, le coach du club le sort pour prendre un temps
    if (i === 0 && this.id !== "bowman" && (this.id === "lucas" || this.geste === "chrono")) {
      rond(ctx, hx + 0.012, hy - 0.004, 0.036, "#141b24");
      rond(ctx, hx + 0.012, hy - 0.004, 0.026, "#f4f7f8");
      const a = this.temps * 1.2;
      ctx.strokeStyle = ROUGE;
      ctx.lineWidth = 0.009;
      ctx.beginPath();
      ctx.moveTo(hx + 0.012, hy - 0.004);
      ctx.lineTo(hx + 0.012 + Math.cos(a) * 0.021, hy - 0.004 + Math.sin(a) * 0.021);
      ctx.stroke();
    }
  }

  dessinerBulle(ctx: CanvasRenderingContext2D, ambiance: number) {
    const b = this.bulle;
    if (!b || this._etat === "fini") return;
    // au milieu du fondu, un texte gris sur fond gris ne se lirait pas : la bulle passe de l'un à l'autre en une demi-seconde
    const nuit = clamp01((ambiance - 0.42) / 0.16);
    const g = this.g, crie = b.ton === "crie", k2 = this.bascule, sens = k2 >= 0 ? 1 : -1;
    // elle sort de sa tête avec un petit rebond, et y rentre
    const t = b.t / 0.34;
    let k = t >= 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
    let alpha = clamp01(b.t / 0.09);
    if (b.sortie >= 0) {
      const u = b.sortie / 0.16;
      k = 1 - 0.35 * u * u;
      alpha = 1 - u;
    }
    if (k <= 0.02) return;

    // la place : le portrait du côté du bord de l'écran, le texte vers l'eau, toujours entière à l'écran
    const e = this.ecart(), pics = crie ? 7 : 0;
    const R = PORTRAIT / 2, dx = b.etroite ? 0 : 11;
    const bx = this.cote < 0 ? MARGE + dx : g.width - Entraineur.barre - MARGE - dx - b.w;
    let by = this.y - b.h / 2 - k2 * (e + b.h / 2);
    // bulle étroite : le portrait dépasse du bord opposé à la pointe
    by = clamp(by, this.haut + (b.etroite && sens > 0 ? R : pics), g.height - MARGE - (b.etroite && sens < 0 ? R : pics) - b.h);
    const d = this.dpr;
    const X = Math.round(bx * d) / d, Y = Math.round(by * d) / d;
    // la pointe, du bord de la bulle à sa tête
    const vers = -this.cote;
    const px = this.x + vers * 0.03 * this.U, py = this.y - sens * 0.2 * this.U;
    const bout = sens > 0 ? Y + b.h : Y;
    const base = clamp(this.x + vers * 15, X + 24, X + b.w - 24);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(px, py);
    ctx.scale(k, k);
    if (crie && b.t < 0.5) {
      const f = 2.2 * (1 - b.t / 0.5);
      ctx.translate(f * Math.sin(b.t * 70), f * Math.cos(b.t * 57));
    }
    ctx.translate(-px, -py);
    ctx.lineJoin = crie ? "miter" : "round";
    ctx.lineCap = "round";
    const pointe = (dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(base - 8 - dx, bout - sens * 5 - dy);
      if (crie) {
        ctx.lineTo(px - dx, py - dy);
      } else {
        ctx.quadraticCurveTo(base - 5 - dx, lerp(bout, py, 0.6) - dy, px - dx, py - dy);
        ctx.quadraticCurveTo(base + 6 - dx, lerp(bout, py, 0.5) - dy, base + 8 - dx, bout - sens * 5 - dy);
        return;
      }
      ctx.lineTo(base + 8 - dx, bout - sens * 5 - dy);
    };
    const fond = css(melange([255, 255, 255], NUIT_FOND, nuit));
    const trait = crie ? css(melange([224, 50, 63], [255, 104, 112], nuit)) : css(melange([6, 48, 73], [125, 220, 236], nuit));
    // d'abord tous les contours, puis tous les fonds : la pointe et la bulle ne font qu'un
    ctx.translate(X, Y);
    ctx.save();
    ctx.translate(1.5, 3.5);
    ctx.fillStyle = `rgba(4, 26, 42, ${lerp(0.2, 0.4, nuit).toFixed(3)})`;
    ctx.fill(b.corps);
    ctx.restore();
    ctx.strokeStyle = trait;
    ctx.lineWidth = crie ? 4.2 : 3;
    ctx.stroke(b.corps);
    pointe(X, Y);
    ctx.stroke();
    ctx.fillStyle = fond;
    ctx.fill();
    ctx.fill(b.corps);
    const dy = b.etroite && sens < 0 ? -R - 2 : 0; // le portrait est en bas : le texte remonte
    if (nuit < 1) {
      ctx.globalAlpha = alpha * (1 - nuit);
      ctx.drawImage(b.jour, 0, dy, b.w, b.h);
    }
    if (nuit > 0) {
      b.nuit ??= b.peindre(true);
      ctx.globalAlpha = alpha * nuit;
      ctx.drawImage(b.nuit, 0, dy, b.w, b.h);
    }

    // le portrait : il arrive juste après la bulle, et s'agite quand il crie
    ctx.globalAlpha = alpha;
    const u = PORTRAIT / 100;
    const tp = clamp01((b.t - 0.07) / 0.36) - 1;
    const kp = 1 + 2.9 * tp * tp * tp + 1.9 * tp * tp;
    const parle = b.t < b.discours && b.sortie < 0;
    if (b.etroite) ctx.translate(b.w / 2, sens > 0 ? 0 : b.h);
    else ctx.translate(this.cote < 0 ? R - 11 : b.w - R + 11, b.h / 2 + 1.5);
    ctx.scale(kp, kp);
    const D = PORTRAIT + 6;
    ctx.drawImage(this.disque, -D / 2, -D / 2, D, D);
    if (parle) ctx.rotate(crie ? 0.055 * Math.sin(b.t * 16) : 0.03 * Math.sin(b.t * 5));
    const monte = parle ? -(crie ? 1.4 : 0.5) * this.bouche : 0;
    ctx.drawImage(this.portrait(this.bouche, crie), -60 * u, -72 * u + monte, 120 * u, 130 * u);
    ctx.restore();
  }
}
