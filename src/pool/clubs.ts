// Les clubs qui réservent une ligne d'eau, et tout ce qui porte leurs couleurs : les bonnets, la housse du plot,
// les flotteurs de la ligne, l'écriteau, et le matériel d'entraînement des nageurs.
//
// ESWIM est chez lui : bonnet marine cerclé de bleu, avec l'aileron du requin. Les clubs invités sont inventés, un
// animal chacun, et leur bonnet lui fait une tête vue du dessus. Ce qui se passe dans la ligne est dans creneaux.ts.

import type { Tenue } from "./entraineurs";
import { TAU, calque, clamp, css, melange, rgb, type RGB, type Scene } from "./scene";
import { bi } from "../langue";

type C2D = CanvasRenderingContext2D;

export type IdClub = "eswim" | "requins" | "aquagym" | "canards" | "flamants" | "manchots" | "grenouilles";

export interface Club {
  id: IdClub;
  /** Sur l'écriteau. */
  nom: string;
  bonnet: string;
  maillot: string;
  /** Les deux couleurs des flotteurs et de l'écriteau. */
  c1: string;
  c2: string;
  /** Derrière l'emblème, quand il a la même couleur que c1. */
  fond?: string;
  /** Le dessin du bonnet, dans un disque de rayon r ; x vers l'avant de la tête. */
  motif(c: C2D, r: number): void;
  /** Ce qui dépasse du bonnet (un bec, des yeux de grenouille, des fleurs). */
  relief?(c: C2D, r: number, graine: number): void;
  /** L'emblème, droit, dans un disque de rayon r : sur la housse du plot, l'écriteau et la casquette du coach. */
  embleme(c: C2D, r: number): void;
}

/** Ce qu'un nageur a dans les mains ou aux pieds pendant une série. */
export type Outil = "planche" | "pull" | "palmes" | "plaquettes" | "halteres";

const MARINE = "#10264b";
const ELECTRIQUE = "#1f6bff";
const POLICE = '"Barlow Condensed", "Arial Narrow", sans-serif';

// ---------- Les emblèmes ----------

/** L'aileron du requin, pointe vers le haut et l'arrière. */
function aileron(c: C2D, r: number, couleur: string) {
  c.fillStyle = couleur;
  c.beginPath();
  c.moveTo(-0.72 * r, 0.52 * r);
  c.quadraticCurveTo(-0.36 * r, -0.5 * r, 0.56 * r, -0.76 * r);
  c.quadraticCurveTo(0.2 * r, -0.08 * r, 0.66 * r, 0.52 * r);
  c.closePath();
  c.fill();
}

const disque = (c: C2D, x: number, y: number, r: number, couleur: string) => {
  c.fillStyle = couleur;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
const ovale = (c: C2D, x: number, y: number, rx: number, ry: number, couleur: string, ang = 0) => {
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, ang, 0, TAU);
  c.fill();
};

/** Une petite fleur à cinq pétales. */
function fleur(c: C2D, x: number, y: number, r: number, petales: string, coeur: string) {
  c.fillStyle = petales;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    c.beginPath();
    c.arc(x + 0.58 * r * Math.cos(a), y + 0.58 * r * Math.sin(a), 0.48 * r, 0, TAU);
    c.fill();
  }
  disque(c, x, y, 0.36 * r, coeur);
}

// ---------- Les clubs ----------

/** L'aileron couché sur le bonnet : la pointe regarde l'arrière de la tête. */
function bonnetRequin(c: C2D, r: number, cercle: string, fin: string) {
  c.strokeStyle = cercle;
  c.lineWidth = 0.34 * r;
  c.beginPath();
  c.arc(0, 0, 0.92 * r, 0, TAU);
  c.stroke();
  c.save();
  c.rotate(Math.PI / 2);
  aileron(c, 0.78 * r, fin);
  c.restore();
}

export const CLUBS: Record<IdClub, Club> = {
  eswim: {
    id: "eswim",
    nom: "ESWIM",
    bonnet: MARINE,
    maillot: "#17356b",
    c1: "#1b3f86",
    c2: "#3f8bff",
    motif: (c, r) => bonnetRequin(c, r, ELECTRIQUE, "#ffffff"),
    embleme: (c, r) => aileron(c, r, "#ffffff"),
  },
  // l'école de natation d'ESWIM : les petits ont un bonnet jaune, on les voit de loin
  requins: {
    id: "requins",
    nom: bi("PETITS REQUINS", "LITTLE SHARKS"),
    bonnet: "#ffd23f",
    maillot: "#1f6bff",
    c1: "#ffd23f",
    c2: "#3f8bff",
    motif: (c, r) => bonnetRequin(c, r, "#ffd23f", MARINE),
    embleme: (c, r) => aileron(c, r, MARINE),
  },
  aquagym: {
    id: "aquagym",
    nom: bi("AQUAGYM", "AQUA FITNESS"),
    bonnet: "#ff8fb8",
    maillot: "#7c3aed",
    c1: "#ff7fb0",
    c2: "#37c8c3",
    motif: () => undefined,
    // les bonnets à fleurs de la piscine municipale
    relief: (c, r, graine) => {
      const teintes = ["#ffffff", "#ffe06b", "#ff9ec7", "#9be7ff", "#c9a8ff"];
      const p = teintes[graine % teintes.length];
      fleur(c, 0.02 * r, 0, 0.56 * r, p, "#f59e0b");
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + graine;
        fleur(c, 0.78 * r * Math.cos(a), 0.78 * r * Math.sin(a), 0.38 * r, i % 2 ? "#ffffff" : p, "#f59e0b");
      }
    },
    embleme: (c, r) => fleur(c, 0, 0, 0.92 * r, "#ffffff", "#ffd23f"),
  },
  canards: {
    id: "canards",
    nom: bi("LES CANARDS", "THE DUCKS"),
    bonnet: "#ffd52e",
    maillot: "#b45309",
    c1: "#ffc91f",
    c2: "#ff8a1f",
    fond: "#1580ae",
    motif: (c, r) => {
      for (const s of [1, -1]) {
        disque(c, 0.38 * r, 0.42 * s * r, 0.2 * r, "#1b1b1b");
        disque(c, 0.45 * r, 0.38 * s * r, 0.07 * r, "#ffffff");
      }
    },
    relief: (c, r) => {
      ovale(c, 1.12 * r, 0, 0.42 * r, 0.36 * r, "#ff7a14");
      c.strokeStyle = "rgba(120, 40, 0, 0.5)";
      c.lineWidth = 0.09 * r;
      c.beginPath();
      c.moveTo(0.86 * r, 0);
      c.lineTo(1.42 * r, 0);
      c.stroke();
    },
    embleme: (c, r) => {
      // le canard de bain, de profil
      ovale(c, -0.12 * r, 0.32 * r, 0.72 * r, 0.44 * r, "#ffd52e");
      disque(c, 0.3 * r, -0.3 * r, 0.42 * r, "#ffd52e");
      ovale(c, 0.8 * r, -0.22 * r, 0.24 * r, 0.14 * r, "#ff7a14");
      disque(c, 0.4 * r, -0.4 * r, 0.09 * r, "#1b1b1b");
    },
  },
  flamants: {
    id: "flamants",
    nom: bi("LES FLAMANTS", "THE FLAMINGOS"),
    bonnet: "#ff7bb0",
    maillot: "#be185d",
    c1: "#ff6fa8",
    c2: "#ffc2d9",
    motif: (c, r) => {
      ovale(c, 0.72 * r, 0, 0.36 * r, 0.5 * r, "#ffe3ee");
      for (const s of [1, -1]) disque(c, 0.24 * r, 0.5 * s * r, 0.16 * r, "#2a1020");
    },
    relief: (c, r) => {
      ovale(c, 1.12 * r, 0, 0.36 * r, 0.24 * r, "#ffe9f1");
      ovale(c, 1.36 * r, 0, 0.2 * r, 0.17 * r, "#20222c");
    },
    embleme: (c, r) => {
      // le long cou en S
      c.strokeStyle = "#ffffff";
      c.lineCap = "round";
      c.lineWidth = 0.24 * r;
      c.beginPath();
      c.moveTo(-0.3 * r, 0.72 * r);
      c.bezierCurveTo(0.7 * r, 0.42 * r, -0.62 * r, -0.12 * r, 0.02 * r, -0.62 * r);
      c.stroke();
      disque(c, 0.12 * r, -0.6 * r, 0.2 * r, "#ffffff");
      c.fillStyle = "#20222c";
      c.beginPath();
      c.moveTo(0.24 * r, -0.74 * r);
      c.quadraticCurveTo(0.66 * r, -0.68 * r, 0.6 * r, -0.3 * r);
      c.quadraticCurveTo(0.44 * r, -0.5 * r, 0.24 * r, -0.48 * r);
      c.closePath();
      c.fill();
    },
  },
  manchots: {
    id: "manchots",
    nom: bi("LES MANCHOTS", "THE PENGUINS"),
    bonnet: "#1d2430",
    maillot: "#0f1620",
    c1: "#1d2430",
    c2: "#ffffff",
    motif: (c, r) => {
      for (const s of [1, -1]) {
        ovale(c, 0.34 * r, 0.46 * s * r, 0.42 * r, 0.26 * r, "#ffffff", -0.35 * s);
        disque(c, 0.42 * r, 0.44 * s * r, 0.12 * r, "#1d2430");
      }
    },
    relief: (c, r) => {
      c.fillStyle = "#ff9b21";
      c.beginPath();
      c.moveTo(0.84 * r, -0.26 * r);
      c.quadraticCurveTo(1.3 * r, -0.12 * r, 1.5 * r, 0);
      c.quadraticCurveTo(1.3 * r, 0.12 * r, 0.84 * r, 0.26 * r);
      c.closePath();
      c.fill();
    },
    embleme: (c, r) => {
      ovale(c, 0, 0, 0.62 * r, 0.86 * r, "#05080d");
      ovale(c, 0, 0.22 * r, 0.4 * r, 0.58 * r, "#ffffff");
      for (const s of [1, -1]) disque(c, 0.17 * s * r, -0.36 * r, 0.12 * r, "#ffffff");
      for (const s of [1, -1]) disque(c, 0.17 * s * r, -0.34 * r, 0.05 * r, "#05080d");
      c.fillStyle = "#ff9b21";
      c.beginPath();
      c.moveTo(-0.13 * r, -0.24 * r);
      c.lineTo(0.13 * r, -0.24 * r);
      c.lineTo(0, -0.02 * r);
      c.closePath();
      c.fill();
    },
  },
  grenouilles: {
    id: "grenouilles",
    nom: bi("LES GRENOUILLES", "THE FROGS"),
    bonnet: "#4fbf3a",
    maillot: "#166534",
    c1: "#37a329",
    c2: "#b6ec5a",
    motif: (c, r) => {
      c.strokeStyle = "#2c7d20";
      c.lineCap = "round";
      c.lineWidth = 0.13 * r;
      c.beginPath();
      c.arc(0.1 * r, 0, 0.72 * r, -0.85, 0.85);
      c.stroke();
    },
    relief: (c, r) => {
      for (const s of [1, -1]) {
        disque(c, 0.5 * r, 0.66 * s * r, 0.4 * r, "#4fbf3a");
        disque(c, 0.54 * r, 0.68 * s * r, 0.28 * r, "#ffffff");
        disque(c, 0.62 * r, 0.68 * s * r, 0.14 * r, "#14210f");
      }
    },
    embleme: (c, r) => {
      ovale(c, 0, 0.2 * r, 0.84 * r, 0.6 * r, "#b6ec5a");
      for (const s of [1, -1]) {
        disque(c, 0.44 * s * r, -0.42 * r, 0.3 * r, "#b6ec5a");
        disque(c, 0.44 * s * r, -0.44 * r, 0.2 * r, "#ffffff");
        disque(c, 0.44 * s * r, -0.42 * r, 0.1 * r, "#14210f");
      }
      c.strokeStyle = "#1d5c16";
      c.lineCap = "round";
      c.lineWidth = 0.1 * r;
      c.beginPath();
      c.arc(0, 0.04 * r, 0.46 * r, 0.35, Math.PI - 0.35);
      c.stroke();
    },
  },
};

/** Les clubs inventés qui viennent en visite. */
export const INVITES: readonly IdClub[] = ["canards", "flamants", "manchots", "grenouilles"];

/** La tenue du coach d'un club invité. */
export const TENUES: Partial<Record<IdClub, Tenue>> = {
  canards: {
    nom: bi("Coach des Canards", "Ducks' coach"), disque: "#ffb13d", accent: "#a84c00", accentNuit: "#ffc65c",
    polo: "#e8890c", casquette: "#ffc91f", visiere: "#ff8a1f", peau: "#8a573a", embleme: CLUBS.canards.embleme,
  },
  flamants: {
    nom: bi("Coach des Flamants", "Flamingos' coach"), disque: "#ffb3cf", accent: "#b3135a", accentNuit: "#ff9fc4",
    polo: "#c02669", casquette: "#ff6fa8", visiere: "#c02669", peau: "#efc09b", embleme: CLUBS.flamants.embleme,
  },
  manchots: {
    nom: bi("Coach des Manchots", "Penguins' coach"), disque: "#b9d4e3", accent: "#1d2430", accentNuit: "#ffffff",
    polo: "#262f3d", casquette: "#e9eef2", visiere: "#ff9b21", peau: "#f3cdb0", embleme: CLUBS.manchots.embleme,
  },
  grenouilles: {
    nom: bi("Coach des Grenouilles", "Frogs' coach"), disque: "#c9ee8d", accent: "#1f6b14", accentNuit: "#b6ec5a",
    polo: "#1f7a2e", casquette: "#37a329", visiere: "#1f6b14", peau: "#b27650", embleme: CLUBS.grenouilles.embleme,
  },
};

// ---------- La housse du plot ----------

/** Le dessus du plot aux couleurs du club, posé par-dessus le plot numéroté. L'emblème regarde l'eau ; w × h en px. */
export function housse(club: Club, w: number, h: number, dpr: number): HTMLCanvasElement {
  const [cv, c] = calque(w, h, dpr);
  const fond = c.createLinearGradient(0, 0, w, 0);
  const base = rgb(club.fond ?? club.c1);
  fond.addColorStop(0, css(melange(base, [255, 255, 255], 0.14)));
  fond.addColorStop(1, css(melange(base, [4, 22, 40], 0.18)));
  c.fillStyle = fond;
  c.beginPath();
  c.roundRect(0, 0, w, h, 0.09 * h);
  c.fill();
  c.strokeStyle = club.c2;
  c.lineWidth = Math.max(1, 0.07 * h);
  c.beginPath();
  c.roundRect(0.08 * h, 0.08 * h, w - 0.16 * h, h - 0.16 * h, 0.07 * h);
  c.stroke();
  c.translate(w / 2, h / 2);
  club.embleme(c, 0.36 * Math.min(w, h));
  return cv;
}

// ---------- L'écriteau ----------

const MARGE = 7; // autour de l'écriteau, pour son ombre

/**
 * L'écriteau posé sur la ligne d'eau : l'emblème, le nom du club, et la série en cours. De la même famille que
 * l'étiquette des champions (champions.ts). On le repeint seulement quand le texte change.
 */
export class Ecriteau {
  w = 0;
  h = 0;
  private cle = "";
  private jour: HTMLCanvasElement | null = null;
  private soir: HTMLCanvasElement | null = null;
  private dpr = 1;

  constructor(private club: Club) {
    const polices = [`700 16px ${POLICE}`, `600 12px ${POLICE}`];
    if (document.fonts && !polices.every((p) => document.fonts.check(p))) {
      Promise.all(polices.map((p) => document.fonts.load(p))).then(() => (this.cle = ""), () => undefined);
    }
  }

  /** textes : du plus long au plus court ; on garde le premier qui tient dans « max » px. */
  ecrire(textes: readonly string[], max: number, scene: Scene) {
    const h = clamp(Math.round(scene.S * 0.27), 18, 25);
    const cle = `${textes.join("|")}/${Math.round(max)}/${h}/${scene.dpr}`;
    if (cle === this.cle) return;
    this.cle = cle;
    this.h = h;
    this.dpr = scene.dpr;
    const [, m] = calque(1, 1, 1);
    const fNom = `700 ${Math.round(h * 0.72 * 2) / 2}px ${POLICE}`, fTexte = `600 ${Math.round(h * 0.6 * 2) / 2}px ${POLICE}`;
    const large = (police: string, texte: string) => {
      m.font = police;
      return texte ? m.measureText(texte).width : 0;
    };
    const carre = Math.round(h * 1.2), bord = Math.round(h * 0.3);
    const lNom = large(fNom, this.club.nom);
    const total = (t: string) => carre + bord + lNom + (t ? bord + large(fTexte, t) + bord : 0) + bord;
    const texte = textes.find((t) => total(t) <= max) ?? "";
    this.w = Math.ceil(total(texte));
    const peindre = (nuit: boolean) => {
      const w = this.w, [cv, c] = calque(w + 2 * MARGE, h + 2 * MARGE, this.dpr);
      const rayon = Math.round(h * 0.17);
      c.translate(MARGE, MARGE);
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
      c.fillStyle = this.club.fond ?? this.club.c1;
      c.fillRect(0, 0, carre, h);
      c.save();
      c.translate(carre / 2, h / 2);
      this.club.embleme(c, h * 0.38);
      c.restore();
      const filet = Math.max(1.5, h * 0.08);
      c.fillStyle = this.club.c2;
      c.fillRect(carre, h - filet, w - carre, filet);
      const milieu = (h - filet) / 2;
      c.textBaseline = "alphabetic";
      c.font = fNom;
      c.fillStyle = nuit ? "#e4f2f7" : "#ffffff";
      c.fillText(this.club.nom, carre + bord, milieu + parseFloat(fNom.slice(4)) * 0.35);
      if (texte) {
        const x = carre + bord + lNom + bord;
        c.fillStyle = "rgba(255, 255, 255, 0.28)";
        c.fillRect(x, h * 0.22, 1, h * 0.46);
        c.font = fTexte;
        c.fillStyle = nuit ? "#a5cbdd" : "#c3e2ee";
        c.fillText(texte, x + bord, milieu + parseFloat(fTexte.slice(4)) * 0.35);
      }
      c.restore();
      if (nuit) {
        c.strokeStyle = "rgba(125, 220, 236, 0.32)";
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(0.5, 0.5, w - 1, h - 1, rayon);
        c.stroke();
      }
      return cv;
    };
    this.jour = peindre(false);
    this.soir = peindre(true);
  }

  dessiner(ctx: C2D, x: number, y: number, alpha: number, nuit: number) {
    if (alpha <= 0.004 || !this.jour || !this.soir) return;
    x = Math.round(x * this.dpr) / this.dpr;
    y = Math.round(y * this.dpr) / this.dpr;
    const w = this.w + 2 * MARGE, h = this.h + 2 * MARGE;
    if (nuit < 0.996) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.jour, x - MARGE, y - MARGE, w, h);
    }
    if (nuit > 0.004) {
      ctx.globalAlpha = alpha * nuit;
      ctx.drawImage(this.soir, x - MARGE, y - MARGE, w, h);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- Le matériel ----------

export const PLANCHES_ESWIM = ["#ffd23f", "#ff6b4a", "#27c4e8", "#ffd23f", "#8ddc4a", "#ff8fc0"];

/** Une planche vue du dessus, centrée, l'arrondi vers x positif ; S : longueur d'un nageur. */
export function planche(c: C2D, S: number, couleur: RGB, trait: string) {
  const L = 0.36 * S, W = 0.235 * S;
  c.fillStyle = css(couleur);
  c.beginPath();
  c.roundRect(-L / 2, -W / 2, L, W, [0.035 * S, W * 0.48, W * 0.48, 0.035 * S]);
  c.fill();
  c.strokeStyle = trait;
  c.lineWidth = Math.max(0.8, 0.014 * S);
  c.stroke();
  c.fillStyle = "rgba(255, 255, 255, 0.3)";
  c.beginPath();
  c.roundRect(-L / 2 + 0.03 * S, -W / 2 + 0.03 * S, L * 0.55, 0.035 * S, 0.017 * S);
  c.fill();
}

/** Un pull-buoy entre les cuisses : deux flotteurs côte à côte. */
export function pullBuoy(c: C2D, S: number, c1: RGB, c2: RGB) {
  const L = 0.17 * S, W = 0.062 * S;
  for (const [s, col] of [[-1, c1], [1, c2]] as const) {
    c.fillStyle = css(col);
    c.beginPath();
    c.roundRect(-L / 2, s * 0.034 * S - W / 2, L, W, W * 0.48);
    c.fill();
  }
}

/** Un haltère de mousse : une barre et deux disques. */
export function haltere(c: C2D, S: number, couleur: RGB) {
  c.strokeStyle = "#f4f7f8";
  c.lineCap = "round";
  c.lineWidth = 0.03 * S;
  c.beginPath();
  c.moveTo(0, -0.07 * S);
  c.lineTo(0, 0.07 * S);
  c.stroke();
  c.fillStyle = css(couleur);
  for (const s of [1, -1]) {
    c.beginPath();
    c.roundRect(-0.055 * S, s * 0.075 * S - 0.03 * S, 0.11 * S, 0.06 * S, 0.025 * S);
    c.fill();
  }
}

/** Une note de musique, centrée ; h : sa hauteur. */
export function note(c: C2D, h: number, double: boolean, couleur: string) {
  c.fillStyle = couleur;
  c.strokeStyle = couleur;
  c.lineWidth = 0.1 * h;
  c.lineCap = "round";
  const pied = (x: number) => {
    c.beginPath();
    c.ellipse(x, 0.36 * h, 0.19 * h, 0.14 * h, -0.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(x + 0.15 * h, 0.32 * h);
    c.lineTo(x + 0.15 * h, -0.42 * h);
    c.stroke();
  };
  if (double) {
    pied(-0.32 * h);
    pied(0.24 * h);
    c.lineWidth = 0.17 * h;
    c.lineCap = "butt";
    c.beginPath();
    c.moveTo(-0.22 * h, -0.4 * h);
    c.lineTo(0.44 * h, -0.4 * h);
    c.stroke();
  } else {
    pied(-0.08 * h);
    c.beginPath();
    c.moveTo(0.07 * h, -0.42 * h);
    c.quadraticCurveTo(0.14 * h, -0.2 * h, 0.32 * h, -0.08 * h);
    c.stroke();
  }
}
