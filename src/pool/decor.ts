// Le décor de la saison (saison.ts) : ce qui est posé sur les plages, ce qui tombe du ciel, flotte sur l'eau ou passe en volant.
//   - noel : neige, sapins, cadeaux, sucres d'orge, et une guirlande lumineuse de plot en plot ;
//   - hiver : neige, bonshommes de neige, luges, skis, givre au bord, glaçons qui flottent (et un manchot dessus) ;
//   - printemps : pétales, branches de cerisier, tulipes, jonquilles, œufs de Pâques, papillons ;
//   - ete : parasols, palmiers, sable, serviettes, bouées et ballons, une mouette, et une guirlande guinguette ;
//   - automne : feuilles qui tournoient, tas de feuilles, champignons, parapluies, hérisson, oies qui migrent ;
//   - halloween : citrouilles sculptées, chaudron, toiles d'araignée, chauves-souris, et des fantômes la nuit.
//
// Tout est vu du dessus. Ce qui tombe s'éloigne de nous : z vaut 1 tout en haut, 0 au sol ; en descendant, la chose
// rétrécit, dérive avec le vent et se rapproche du milieu de l'écran. Arrivée en bas, elle se pose sur la plage, fond en
// faisant un rond dans l'eau (flocon), ou flotte, s'écarte au passage des nageurs, puis coule (feuille, pétale).
//
// Trois sortes de choses sur la plage :
//   - les objets posés entre deux plots, à la place du matériel d'une ligne (peints une fois dans les calques de plage.ts) ;
//   - ce qui est plus haut que les gens (parasols, palmiers, branches, toiles) : dessiné après tout le reste, on passe dessous ;
//   - ce qui brille ou tremble : redessiné à chaque image, par-dessus la nuit.
// Les dessins eux-mêmes sont dans decor-dessins.ts.

import { GRILLE, PLOT_L, allee, pxm, xEau, xPlage, yLigne, type Cote } from "./plage";
import type { Saison } from "./saison";
import { TAU, calque, clamp, lerp, lisse, pick, rand, type Corps, type P2, type Scene } from "./scene";
import {
  AMPOULES, DESSINS, FEUILLES, FEUILLES_HALLOWEEN, FLOTTEURS, LAMPIONS, L_BRANCHE, OISEAUX, ROSES, R_PALMIER, R_PARASOL, R_TOILE,
  ailePapillon, alea, ampoulesSapin, araignee, boule, branche, choix, corpsPapillon, entre, etoileDeMer, fantome, feuille, fleur, flocon,
  lampion, lance, ombre, ovale, palmier, parasol, petale, rond, sculptees, tache, toile, toileRayee, trait, visage,
  type Element, type Flotteur, type Pinceau, type Pose, type Sorte,
} from "./decor-dessins";

type Ctx = CanvasRenderingContext2D;

/** Un petit dessin fait d'avance : de jour, de nuit (pour ce qui passe au-dessus du voile), et sa silhouette, pour son ombre. */
interface Sprite {
  jour: CanvasImageSource;
  nuit: CanvasImageSource | null;
  sil: CanvasImageSource | null;
  w: number; // en px CSS
  h: number;
  ox: number; // le point d'accroche, depuis le coin haut gauche
  oy: number;
}

/** Quelque chose qui tombe. (x, y) : l'endroit, au sol, au-dessus duquel il se trouve. */
interface Tombant {
  x: number;
  y: number;
  z: number;
  vz: number;
  ang: number;
  va: number;
  ph: number; // phase de la vrille
  vph: number;
  ampl: number;
  sp: Sprite;
  k: number; // taille par rapport au sprite
}

/** Quelque chose qui flotte, ou qui est resté sur la plage. */
interface Flottant {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  va: number;
  sp: Sprite;
  k: number;
  r: number; // rayon, en px
  vie: number;
  max: number; // Infinity : il reste (bouées, glaçons)
  ph: number;
  x0: number; // les bouées et les glaçons ne partent pas trop loin de là
  y0: number;
  sorte: Flotteur | null;
}

/** Un rond dans l'eau, là où un flocon a fondu. */
interface Rond {
  x: number;
  y: number;
  vie: number;
}

/** Un oiseau, une chauve-souris, un papillon ou un fantôme. */
interface Volant {
  x: number;
  y: number;
  cap: number;
  v: number; // px/s
  ph: number;
  vie: number;
  max: number;
  k: number;
  x0: number;
  y0: number;
  sp: number;
}

/** Une lumière qui bouge : bougie d'une citrouille, ampoules d'un sapin, braises du chaudron. */
interface Feu {
  x: number;
  y: number;
  sp: Sprite;
  sorte: "bougie" | "ampoules" | "braise";
  ph: number;
}

/** Une bande de lumière le long d'une plage (guirlandes). */
interface Bande {
  x: number;
  img: HTMLCanvasElement;
  w: number;
  ph: number;
}

/** Ce qui passe au-dessus des gens. */
interface EnHauteur {
  e: Element;
  x: number;
  y: number;
  sp: Sprite;
  ph: number;
  balance: number; // rad
}

const melanger = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const COTES: readonly Cote[] = [-1, 1];

/** Un dessin terminé, sous une forme que le navigateur recopie plus vite qu'un canvas (quand il sait le faire). */
function figer(cv: HTMLCanvasElement): CanvasImageSource {
  if (typeof OffscreenCanvas === "undefined") return cv;
  const o = new OffscreenCanvas(cv.width, cv.height), x = o.getContext("2d");
  if (!x) return cv;
  x.drawImage(cv, 0, 0);
  return o.transferToImageBitmap();
}

// ce que chaque saison pose entre les plots (le premier est toujours là), et ce qu'elle accroche au bord de l'écran
const RECETTES: Record<Saison, { poses: Sorte[]; bord: Sorte[] }> = {
  noel: { poses: ["sapin", "cadeaux", "canne", "sapin", "bonhomme", "cadeaux"], bord: [] },
  hiver: { poses: ["bonhomme", "skis", "luge", "boules", "sapinNu", "bonhomme"], bord: [] },
  printemps: { poses: ["tulipes", "jardiniere", "panier", "jonquilles", "arrosoir"], bord: ["branche", "branche"] },
  ete: { poses: ["parasol", "palmier", "chateau", "parasol", "serviette", "glaciere"], bord: [] },
  automne: { poses: ["tas", "champignons", "parapluie", "herisson", "courges"], bord: ["branche"] },
  halloween: { poses: ["citrouille", "citrouilles", "chaudron", "chapeau", "citrouille"], bord: ["toile", "branche"] },
};
const estHaut = (s: Sorte): s is Exclude<Sorte, Pose> => s === "parasol" || s === "palmier" || s === "branche" || s === "toile";

/** Ce qui tombe : combien à la fois sur un écran d'ordinateur, en combien de secondes, et combien de temps cela flotte. */
interface Chute {
  sorte: "neige" | "feuille" | "petale";
  n: number;
  duree: number;
  flotte: number;
}
const CHUTES: Partial<Record<Saison, Chute>> = {
  noel: { sorte: "neige", n: 56, duree: 7, flotte: 0 },
  hiver: { sorte: "neige", n: 44, duree: 6, flotte: 0 },
  printemps: { sorte: "petale", n: 22, duree: 8, flotte: 12 },
  automne: { sorte: "feuille", n: 13, duree: 6.5, flotte: 15 },
  halloween: { sorte: "feuille", n: 5, duree: 7, flotte: 16 },
};

/** Les oiseaux qui traversent : combien, et leur taille (demi-envergure, en S). */
const VOLS: Partial<Record<Saison, { sorte: keyof typeof OISEAUX; n: [number, number]; demi: number; v: number; bat: number }>> = {
  ete: { sorte: "mouette", n: [1, 2], demi: 0.42, v: 1.1, bat: 0.9 },
  automne: { sorte: "oie", n: [7, 7], demi: 0.3, v: 1.3, bat: 1.5 },
  halloween: { sorte: "chauveSouris", n: [4, 6], demi: 0.3, v: 1.7, bat: 4.5 },
};

const FLOTTEURS_LIGNES: Partial<Record<Saison, Record<"rouge" | "bleu" | "blanc", [string, string]>>> = {
  noel: { rouge: ["#ff6b6b", "#b3202c"], bleu: ["#4fcf82", "#0f6b3a"], blanc: ["#fff6d6", "#e0b154"] },
  halloween: { rouge: ["#ffa04a", "#c4500c"], bleu: ["#a070e0", "#4d2492"], blanc: ["#5a5068", "#17121f"] },
};

const VERTICAL = -Math.PI / 2;
const POSES_AILES = 8;

export class Decor {
  private scene: Scene | null = null;
  private m = 40; // px par mètre
  private elements: Element[] = [];
  private graines: Record<Cote, number> = { [-1]: 1, 1: 2 };
  private hauts: EnHauteur[] = [];
  private feux: Feu[] = [];
  private bandes: Bande[] = [];
  private lampions: { x: number; sp: Sprite }[] = [];
  private chaudrons: P2[] = [];
  private chute: Chute | null;
  // sprites de la saison
  private tombe: Sprite[] = []; // ce qui tombe
  private bouees = new Map<Flotteur, Sprite>();
  private ailes: Sprite[][] = []; // oiseau ou papillons, ailes de plus en plus ouvertes
  private spRond: Sprite | null = null; // rond dans l'eau
  private spEclat: Sprite | null = null; // éclat de soleil
  private spBulle: Sprite | null = null;
  private spFantome: Sprite[] = [];
  private spAraignee: Sprite | null = null;
  // ce qui bouge
  private tombants: Tombant[] = [];
  private flottants: Flottant[] = [];
  private poses: Flottant[] = []; // feuilles et pétales arrivés sur la plage
  private ronds: Rond[] = [];
  private eclats: { x: number; y: number; ph: number; v: number }[] = [];
  private vol: Volant[] = [];
  private volAttente = rand(4, 8);
  private papillons: Volant[] = [];
  private fantomes: Volant[] = [];
  private temps = rand(0, 60);
  private ventX = 0;
  private ventY = 0;
  // échelle et décalage du contexte où l'on dessine
  private ba = 1;
  private bd = 1;
  private be = 0;
  private bf = 0;

  constructor(readonly saison: Saison) {
    this.chute = CHUTES[saison] ?? null;
  }

  /** Couleurs des flotteurs des lignes d'eau pour la saison ([clair, foncé] par sorte), ou null : couleurs habituelles. */
  flotteurs(): Partial<Record<"rouge" | "bleu" | "blanc", [string, string]>> | null {
    return FLOTTEURS_LIGNES[this.saison] ?? null;
  }

  /** Un objet du décor prend-il la place du matériel, à côté du plot de cette ligne ? */
  occupe(cote: Cote, k: number) {
    return this.elements.some((e) => e.cote === cote && e.k === k && e.sorte !== "branche" && e.sorte !== "toile");
  }

  /** À cette hauteur, l'allée passe-t-elle sous un parasol, une branche ou une toile ? (quelqu'un qui s'arrête là serait caché) */
  couvert(cote: Cote, y: number) {
    return this.hauts.some((a) => a.e.cote === cote && Math.abs(a.y - y) < (a.e.sorte === "toile" || a.e.sorte === "branche" ? 1 : 0.9) * this.m);
  }

  // ---------- Mise en place ----------

  /** Au montage et à chaque changement de taille, AVANT que les plages soient peintes. */
  preparer(scene: Scene, nouveau: boolean) {
    const premier = !this.scene;
    this.scene = scene;
    this.m = pxm(scene.g);
    if (nouveau || premier) {
      this.placer();
      this.graines = { [-1]: Math.random() * 1e9, 1: Math.random() * 1e9 };
    }
    const anciens = this.tombe, bouees = this.bouees;
    this.preparerSprites();
    this.preparerHauts();
    this.preparerLumieres();
    if (nouveau || premier) this.peupler();
    else {
      // mêmes choses, aux mêmes endroits, avec les nouveaux dessins
      const refaire = (o: { sp: Sprite }) => {
        const i = anciens.indexOf(o.sp);
        if (i >= 0) o.sp = this.tombe[i];
        for (const [nom, sp] of bouees) if (sp === o.sp) o.sp = this.bouees.get(nom)!;
      };
      this.tombants.forEach(refaire);
      this.flottants.forEach(refaire);
      this.poses.forEach(refaire);
    }
  }

  private position(e: Element): P2 {
    const { g } = this.scene!;
    const bord = e.sorte === "branche" || e.sorte === "toile";
    return [bord ? (e.cote < 0 ? 0 : g.width) : xPlage(g, e.cote, e.v), yLigne(g, e.k) - e.cote * e.u * this.m];
  }

  /** Répartit les éléments sur les deux plages : chacun entre deux plots, jamais deux pareils côte à côte. */
  private placer() {
    const { g } = this.scene!, m = this.m, recette = RECETTES[this.saison];
    this.elements = [];
    for (const cote of COTES) {
      const libres: number[] = [];
      for (let k = 0; k < g.lanes; k++) {
        const y = yLigne(g, k) - cote * 0.86 * m;
        if (y > 0.5 * g.laneH && y < g.height - 0.2 * g.laneH) libres.push(k);
      }
      const voulu = clamp(Math.round(libres.length * (recette.bord.length ? 0.55 : 0.68)), 1, 6);
      const lignes = melanger([...libres]).slice(0, voulu).sort((a, b) => a - b);
      const [premier, ...reste] = recette.poses;
      let sortes = [premier, ...melanger([...reste])].slice(0, lignes.length);
      for (let essai = 0; essai < 30; essai++) {
        sortes = melanger(sortes);
        if (sortes.every((s, i) => !i || s !== sortes[i - 1])) break;
      }
      const variante = Math.floor(Math.random() * 6);
      const poser = (sorte: Sorte, k: number, u: number, v: number, i: number) =>
        this.elements.push({ sorte, cote, k, u, v, ang: rand(-0.35, 0.35), graine: Math.floor(Math.random() * 1e9), variante: variante + i });
      lignes.forEach((k, i) => {
        const s = sortes[i % sortes.length];
        poser(s, k, estHaut(s) ? 0.95 : 0.88, s === "parasol" ? 0.95 : s === "palmier" ? 0.9 : 0.71, i);
      });
      // branches et toiles : au-dessus des lignes où rien n'est posé
      const places = melanger(libres.filter((k) => !lignes.includes(k)));
      recette.bord.forEach((s, i) => {
        if (places.length) poser(s, places.pop()!, 0.75, 0, i);
      });
    }
  }

  /**
   * Une petite image : « u » px par unité de dessin, accrochée en (ox, oy). nuit : force de l'assombrissement, ou couleur
   * du voile (0 : pas de version de nuit) ; sil : avec sa silhouette ; fin : dessinée plus finement, si on l'agrandit ensuite.
   */
  private fabriquer(
    w: number, h: number, ox: number, oy: number, u: number, dessin: (p: Pinceau) => void,
    nuit: number | string = 0, sil = false, fin = 1, graine = 1,
  ): Sprite {
    const d = this.scene!.dpr * fin;
    const [jour, c] = calque(w, h, d);
    c.translate(ox, oy);
    c.scale(u, u);
    dessin({ c, h: alea(graine), px: u * d });
    const copie = (couleur: string, mode: GlobalCompositeOperation) => {
      const cv = document.createElement("canvas");
      cv.width = jour.width;
      cv.height = jour.height;
      const x = cv.getContext("2d")!;
      x.drawImage(jour, 0, 0);
      x.globalCompositeOperation = mode;
      x.fillStyle = couleur;
      x.fillRect(0, 0, cv.width, cv.height);
      return cv;
    };
    return {
      jour: figer(jour),
      nuit: nuit ? figer(copie(typeof nuit === "string" ? nuit : `rgba(5, 20, 40, ${nuit})`, "source-atop")) : null,
      sil: sil ? figer(copie("rgb(4, 34, 54)", "source-in")) : null,
      w, h, ox, oy,
    };
  }

  /** Un dessin rond ou carré de rayon « r » unités, centré. */
  private rondelle(r: number, u: number, dessin: (p: Pinceau) => void, nuit: number | string = 0, sil = false, fin = 1, graine = 1) {
    const t = Math.ceil(2 * r * u) + 2;
    return this.fabriquer(t, t, t / 2, t / 2, u, dessin, nuit, sil, fin, graine);
  }

  /** Un oiseau (ou un papillon) entier, ailes repliées (de près : « ferme » de leur envergure) à grandes ouvertes. */
  private battement(u: number, ferme: number, corps: (p: Pinceau) => void, aile: (p: Pinceau) => void, nuit: number | string, sil: boolean) {
    const poses: Sprite[] = [];
    for (let i = 0; i < POSES_AILES; i++) {
      const ouvert = lerp(ferme, 1, i / (POSES_AILES - 1));
      poses.push(this.rondelle(1.02, u, (p) => {
        for (const s of COTES) {
          p.c.save();
          p.c.scale(s * ouvert, 1);
          aile(p);
          p.c.restore();
        }
        corps(p);
      }, nuit, sil, 1.2));
    }
    return poses;
  }

  private preparerSprites() {
    const { S } = this.scene!, m = this.m, s = this.saison;
    this.tombe = [];
    this.bouees = new Map();
    this.ailes = [];
    const anneau = (c: Ctx) => {
      c.strokeStyle = "#ffffff";
      c.lineWidth = 0.13;
      c.beginPath();
      c.arc(0, 0, 0.9, 0, TAU);
      c.stroke();
    };
    this.spRond = this.rondelle(1, Math.max(5, S * 0.09), ({ c }) => anneau(c));

    const sorte = this.chute?.sorte;
    if (sorte === "neige") {
      const u = Math.max(3.6, S * 0.062), petit = Math.max(1.7, S * 0.03);
      for (let i = 0; i < 3; i++) this.tombe.push(this.rondelle(1.05, u, (p) => flocon(p, i), 0.16, false, 1.9));
      for (let i = 0; i < 2; i++) this.tombe.push(this.rondelle(1, petit * (1 + 0.5 * i), (p) => flocon(p, 3), 0.16, false, 1.6));
    } else if (sorte === "feuille") {
      const u = Math.max(9, S * 0.165), tons = s === "halloween" ? FEUILLES_HALLOWEEN : FEUILLES;
      tons.forEach((col, i) => this.tombe.push(this.rondelle(0.7, u, (p) => feuille(p.c, i % 3 === 1 ? 1 : 0, 1, col), 0.42, true, 1.5)));
      this.tombe.push(this.rondelle(0.7, u * 0.8, (p) => feuille(p.c, 2, 1, tons[2]), 0.42, true, 1.5));
    } else if (sorte === "petale") {
      const u = Math.max(6, S * 0.1);
      for (const col of ROSES) this.tombe.push(this.rondelle(0.55, u, (p) => petale(p, col), 0.36, true, 1.5));
      this.tombe.push(this.rondelle(1, u, (p) => fleur(p.c, 0, 0, 1, 0.3, ROSES[1]), 0.36, true, 1.5));
    }

    if (s === "ete") {
      for (const n of ["ballon", "donut", "flamant", "canard", "pasteque"] as const) {
        const r = n === "ballon" ? 0.29 : n === "flamant" || n === "canard" ? 0.6 : 0.5;
        this.bouees.set(n, this.rondelle(1.12, r * m, (p) => FLOTTEURS[n](p), 0, true, 1.2));
      }
      this.spEclat = this.rondelle(1, S * 0.13, ({ c }) => {
        // un éclat de soleil à quatre branches
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 0.5);
        g.addColorStop(0, "rgba(255, 255, 240, 0.95)");
        g.addColorStop(1, "rgba(255, 250, 210, 0)");
        rond(c, 0, 0, 0.5, g);
        c.fillStyle = "#fffff2";
        c.beginPath();
        for (let i = 0; i < 8; i++) c.lineTo(Math.cos((i * TAU) / 8) * (i % 2 ? 0.1 : 1), Math.sin((i * TAU) / 8) * (i % 2 ? 0.1 : 1));
        c.fill();
      });
    } else if (s === "hiver") {
      this.bouees.set("banquise", this.rondelle(1.1, 0.6 * m, (p) => FLOTTEURS.banquise(p), 0, true, 1.2, 5));
      this.bouees.set("glacon", this.rondelle(1.1, 0.36 * m, (p) => FLOTTEURS.glacon(p), 0, true, 1.2, 9));
    }

    const v = VOLS[s];
    if (v) {
      const u = v.demi * S, o = OISEAUX[v.sorte];
      const force = s === "halloween" ? "rgba(126, 98, 200, 0.5)" : 0.5; // sur l'eau noire, il faut éclaircir les chauves-souris
      this.ailes = [this.battement(u, 0.55, o.corps, o.aile, force, true)];
    }
    if (s === "printemps") {
      const u = Math.max(7, S * 0.13);
      for (let i = 0; i < 3; i++) this.ailes.push(this.battement(u, 0.3, corpsPapillon, (p) => ailePapillon(p, i), 0.45, false));
    }
    if (s === "halloween") {
      const u = 0.36 * S;
      this.spFantome = [0, 1].map((i) => this.rondelle(1.2, u, (p) => fantome(p, i)));
      this.spAraignee = this.rondelle(0.3, m, araignee, 0.3, false, 1.3);
      this.spBulle = this.rondelle(1, 0.1 * m, ({ c }) => {
        rond(c, 0, 0, 0.95, "#4fa81f");
        rond(c, 0, 0, 0.76, "#b6f55a");
        rond(c, -0.28, -0.3, 0.2, "#f2ffd6");
      }, 0.1);
    }
  }

  private preparerHauts() {
    const { g } = this.scene!, m = this.m, s = this.saison;
    this.hauts = [];
    this.lampions = [];
    for (const e of this.elements) {
      if (!estHaut(e.sorte)) continue;
      const [x, y] = this.position(e);
      let sp: Sprite;
      let balance = 0;
      if (e.sorte === "parasol") sp = this.rondelle(R_PARASOL * 1.06, m, (p) => parasol(p, e), 0.66, true);
      else if (e.sorte === "palmier") {
        sp = this.rondelle(R_PALMIER * 1.1, m, palmier, 0.66, true, 1, e.graine);
        balance = 0.03;
      } else if (e.sorte === "toile") {
        const w = (R_TOILE + 0.06) * m;
        sp = this.fabriquer(w, 2 * w, e.cote < 0 ? 0 : w, w, m, (p) => {
          p.c.scale(-e.cote, 1);
          toile(p, VERTICAL, -VERTICAL);
        }, 0.35, false, 1, e.graine);
      } else {
        const w = (L_BRANCHE + 0.12) * m, h = 1.9 * m, nid = s === "printemps" && e.variante % 2 === 0;
        sp = this.fabriquer(w, h, e.cote < 0 ? 0 : w, h / 2, m, (p) => {
          p.c.scale(-e.cote, 1);
          branche(p, s === "printemps" || s === "halloween" ? s : "automne", nid);
        }, 0.66, true, 1, e.graine);
        balance = 0.018;
      }
      this.hauts.push({ e, x, y, sp, ph: e.graine % 7, balance }); // la même phase après un changement de taille : pas de saut
    }
    if (s !== "ete") return;
    // la guirlande guinguette : une image par plage, tendue au-dessus de tout
    for (const cote of COTES) {
      const x = cote < 0 ? 0 : g.width - g.wall;
      const sp = this.fabriquer(g.wall, g.height, 0, 0, 1, (p) => {
        const { c } = p;
        c.lineCap = "round";
        const pts = this.guinguette(cote);
        c.strokeStyle = "rgba(50, 44, 40, 0.75)";
        c.lineWidth = Math.max(1, 0.02 * m);
        c.beginPath();
        for (const [px, py] of pts) c.lineTo(px - x, py);
        c.stroke();
        for (const [px, py, sorte] of pts) {
          c.save();
          c.translate(px - x, py);
          c.scale(m, m);
          if (sorte < 0) boule(c, 0, 0, 0.042, "#fffbe6", "#f0c25a");
          else lampion({ c, h: p.h, px: p.px * m }, LAMPIONS[sorte % LAMPIONS.length]);
          c.restore();
        }
      }, 0.5);
      this.lampions.push({ x, sp });
    }
  }

  /** La guirlande guinguette, du haut au bas de l'écran, en zigzag entre les plots et le bord : [x, y, lampion ou -1 : ampoule]. */
  private guinguette(cote: Cote): [number, number, number][] {
    const { g } = this.scene!, m = this.m, pts: [number, number, number][] = [];
    const dehors = g.wall / m - 0.03, noeud = (i: number): P2 => [xPlage(g, cote, i % 2 ? dehors : 0.62), g.top + (i + 0.5) * g.laneH];
    let n = cote < 0 ? 0 : 2;
    for (let i = -1; i <= g.lanes; i++) {
      const [x0, y0] = noeud(i), [x1, y1] = noeud(i + 1), pas = 10;
      for (let j = 0; j < pas; j++) {
        const t = j / pas, creux = Math.sin(Math.PI * t) * 0.16 * m;
        // le fil pend un peu : vu du dessus, le vent le pousse vers le bas de l'écran
        pts.push([lerp(x0, x1, t), lerp(y0, y1, t) + creux, j === 5 ? n++ : -1]);
      }
    }
    return pts;
  }

  /** La guirlande de Noël court de plot en plot, au bord de l'eau : [x, y, couleur]. */
  private guirlande(cote: Cote): [number, number, number][] {
    const { g } = this.scene!, m = this.m, pts: [number, number, number][] = [], h = alea(this.graines[cote] + 3);
    let n = 0;
    for (let k = -1; k <= g.lanes; k++) {
      const y0 = yLigne(g, k) + (PLOT_L / 2 + 0.03) * m, y1 = yLigne(g, k + 1) - (PLOT_L / 2 + 0.03) * m, nb = 8, a = entre(h, 0.1, 0.2);
      for (let i = 0; i <= nb; i++) {
        const t = i / nb, v = 0.14 + a * Math.sin(Math.PI * t) + 0.035 * Math.sin(t * TAU * 2.5 + k);
        pts.push([xPlage(g, cote, v), lerp(y0, y1, t), n++ % AMPOULES.length]);
      }
    }
    return pts;
  }

  /** Tout ce qui brille : bougies, ampoules, braises. Les halos sont dessinés d'avance, on ne fait varier que leur force. */
  private preparerLumieres() {
    const { g, dpr } = this.scene!, m = this.m;
    this.feux = [];
    this.bandes = [];
    this.chaudrons = [];
    const halo = (c: Ctx, x: number, y: number, r: number, couleur: string, force: number) => {
      const d = c.createRadialGradient(x, y, 0, x, y, r);
      const [a, b, z] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
      d.addColorStop(0, `rgba(${a}, ${b}, ${z}, ${force})`);
      d.addColorStop(0.35, `rgba(${a}, ${b}, ${z}, ${force * 0.4})`);
      d.addColorStop(1, `rgba(${a}, ${b}, ${z}, 0)`);
      rond(c, x, y, r, d);
    };
    for (const e of this.elements) {
      const [x, y] = this.position(e);
      if (e.sorte === "citrouille" || e.sorte === "citrouilles") {
        for (const [dx, dy, r, v] of sculptees(e)) {
          const sp = this.rondelle(1.5, r * m, ({ c, px }) => {
            const d = c.createRadialGradient(0, 0.2, 0.1, 0, 0.2, 0.9);
            d.addColorStop(0, "#fff2a0");
            d.addColorStop(0.55, "#ffb52e");
            d.addColorStop(1, "#ff7a12");
            c.fillStyle = d;
            c.shadowColor = "#ff8a1c";
            c.shadowBlur = 0.4 * px;
            visage(c, 1, v);
            c.fill();
            c.shadowBlur = 0.12 * px;
            c.fill();
          });
          this.feux.push({ x: x + dx * m, y: y + dy * m, sp, sorte: "bougie", ph: rand(0, 9) });
        }
      } else if (e.sorte === "sapin") {
        const boules = ampoulesSapin(e.graine);
        for (const moitie of [0, 1]) {
          const sp = this.rondelle(0.85, m, ({ c }) => {
            boules.forEach(([bx, by], i) => {
              if (i % 2 !== moitie) return;
              halo(c, bx, by, 0.17, AMPOULES[i % AMPOULES.length], 0.85);
              rond(c, bx, by, 0.028, "#ffffff");
            });
            if (moitie) halo(c, 0, 0, 0.34, "#ffd257", 0.8);
          });
          this.feux.push({ x, y, sp, sorte: "ampoules", ph: moitie * Math.PI + (e.graine % 5) });
        }
      } else if (e.sorte === "chaudron") {
        this.chaudrons.push([x, y]);
        const sp = this.rondelle(0.95, m, ({ c }) => {
          halo(c, 0, 0, 0.6, "#8dff3a", 0.75);
          for (let i = 0; i < 6; i++) halo(c, Math.cos((i / 6) * TAU) * 0.47, Math.sin((i / 6) * TAU) * 0.47, 0.26, "#ff7a1c", 0.8);
        });
        this.feux.push({ x, y, sp, sorte: "braise", ph: rand(0, 9) });
      }
    }
    if (this.saison === "noel" || this.saison === "ete") {
      const phases = this.saison === "noel" ? 3 : 1;
      for (const cote of COTES) {
        const w = this.saison === "noel" ? 1.1 * m : g.wall + 0.4 * m;
        const x = this.saison === "noel" ? xPlage(g, cote, 0.2) - w / 2 : cote < 0 ? -0.2 * m : g.width - g.wall - 0.2 * m;
        const pts = this.saison === "noel" ? this.guirlande(cote) : this.guinguette(cote);
        for (let ph = 0; ph < phases; ph++) {
          const [img, c] = calque(w, g.height, dpr);
          c.translate(-x, 0);
          pts.forEach(([px, py, n], i) => {
            if (i % phases !== ph) return;
            const lamp = this.saison === "ete" && n >= 0;
            const couleur = this.saison === "noel" ? AMPOULES[n] : lamp ? "#ff9a3c" : "#ffcf7a";
            // de petites lumières, surtout à Noël : la guirlande ne doit pas attirer l'œil plus que le catalogue
            const noel = this.saison === "noel";
            halo(c, px, py, (lamp ? 0.45 : noel ? 0.13 : 0.15) * m, couleur, lamp ? 0.55 : 0.45);
            if (!lamp) rond(c, px, py, 0.02 * m, "rgba(255, 244, 214, 0.6)");
          });
          this.bandes.push({ x, img, w, ph });
        }
      }
    }
  }

  // ---------- Au départ, l'écran est déjà peuplé ----------

  private peupler() {
    const { g, S } = this.scene!, m = this.m, s = this.saison;
    this.tombants = [];
    this.flottants = [];
    this.poses = [];
    this.ronds = [];
    this.vol = [];
    this.papillons = [];
    this.fantomes = [];
    this.eclats = [];
    // proportionnel à la surface de l'écran, un peu plus dense sur un petit
    const part = Math.pow(clamp((g.width * g.height) / (1440 * 900), 0.15, 1.6), 0.8);
    const ch = this.chute;
    if (ch) {
      const n = Math.round(ch.n * part);
      for (let i = 0; i < n; i++) this.tombants.push(this.lacher({ z: 0 } as Tombant, Math.random()));
      if (ch.flotte) {
        // ce qui est déjà tombé, sur l'eau et sur la plage
        const deja = Math.round((n / ch.duree) * ch.flotte * 0.86);
        for (let i = 0; i < deja; i++) {
          const f = this.poserSurLeau(this.lacher({} as Tombant, 0), Math.random() * 0.75);
          f.x = clamp(f.x, g.wall + f.r, g.width - g.wall - f.r);
        }
      }
    }
    const permanents = (liste: Flotteur[]) => {
      melanger(liste);
      liste.forEach((sorte, i) => {
        const sp = this.bouees.get(sorte)!, k = sorte === "glacon" ? rand(0.62, 1.2) : 1, r = (sp.w / 2.4) * k;
        // en alternant les deux bords, là où l'eau se voit à côté du catalogue, chacun à sa hauteur
        const d = m * rand(0.9, Math.min(3.6, (g.width / 2 - g.wall) / m - 0.5)) + r;
        const x = i % 2 ? g.width - g.wall - d : g.wall + d;
        const etage = Math.ceil(liste.length / 2), y = ((Math.floor(i / 2) + rand(0.25, 0.75)) / etage) * g.height;
        this.flottants.push({
          x, y, vx: 0, vy: 0, ang: sorte === "banquise" ? rand(-0.4, 0.4) : rand(-0.6, 0.6) + (i % 2 ? Math.PI : 0), va: rand(-0.08, 0.08), sp, k, r,
          vie: 1, max: Infinity, ph: rand(0, TAU), x0: x, y0: y, sorte,
        });
      });
    };
    const large = g.width > 760;
    if (s === "ete") {
      permanents(large ? ["flamant", "donut", "ballon", "canard", "pasteque", "ballon"] : ["flamant", "ballon", "donut"]);
      for (let i = 0; i < Math.round(22 * part); i++) {
        this.eclats.push({ x: this.xAuHasard(), y: rand(0, g.height), ph: Math.random(), v: rand(0.5, 0.9) });
      }
    }
    if (s === "hiver") {
      permanents(["banquise", "glacon", "glacon"]);
      if (large) permanents(["banquise", "glacon", "glacon", "glacon", "glacon"]);
    }
    if (s === "printemps") {
      for (let i = 0; i < (large ? 3 : 2); i++) {
        const [x, y] = this.butin(i);
        this.papillons.push({
          x, y, cap: rand(0, TAU), v: 0.55 * S, ph: rand(0, 9), vie: rand(0, 5), max: rand(5, 11), k: rand(0.85, 1.1), x0: x, y0: y, sp: i,
        });
      }
    }
    if (s === "halloween") for (let i = 0; i < (large ? 3 : 1); i++) this.fantomes.push(this.hanter({} as Volant, rand(0.2, 0.7)));
    this.volAttente = rand(3, 7);
  }

  /** Une abscisse au hasard ; sur un écran large, plutôt vers les bords, là où le catalogue ne cache pas la piscine. */
  private xAuHasard() {
    const { width } = this.scene!.g;
    if (width < 900) return Math.random() * width;
    const d = (Math.pow(Math.random(), 1.6) * width) / 2;
    return Math.random() < 0.5 ? d : width - d;
  }

  /** Lâche une chose tout en haut (z = 1), ou en cours de chute. */
  private lacher(o: Tombant, z: number): Tombant {
    const { g, S } = this.scene!, ch = this.chute!, neige = ch.sorte === "neige";
    o.x = this.xAuHasard();
    o.y = Math.random() * g.height;
    o.z = z;
    o.vz = rand(0.75, 1.3) / ch.duree;
    o.ang = rand(0, TAU);
    o.va = neige ? rand(-0.5, 0.5) : rand(-1.6, 1.6);
    o.ph = rand(0, TAU);
    o.vph = neige ? rand(0.6, 1.2) : rand(1.6, 2.8);
    o.ampl = S * (neige ? rand(0.03, 0.09) : ch.sorte === "petale" ? rand(0.1, 0.22) : rand(0.16, 0.34));
    if (neige) o.sp = Math.random() < 0.45 ? this.tombe[Math.floor(Math.random() * 3)] : this.tombe[3 + Math.floor(Math.random() * 2)];
    else if (ch.sorte === "petale") o.sp = this.tombe[Math.random() < 0.12 ? ROSES.length : Math.floor(Math.random() * ROSES.length)];
    else o.sp = pick(this.tombe);
    o.k = rand(0.8, 1.15);
    return o;
  }

  /** Une feuille ou un pétale se pose sur l'eau ; avance : part de sa vie déjà passée. */
  private poserSurLeau(o: Tombant, avance = 0): Flottant {
    const max = this.chute!.flotte * rand(0.7, 1.3), r = o.sp.w * 0.36 * o.k;
    const f: Flottant = {
      x: o.x, y: o.y, vx: this.ventX, vy: this.ventY, ang: o.ang, va: o.va * 0.35, sp: o.sp, k: o.k, r,
      vie: avance * max, max, ph: rand(0, TAU), x0: 0, y0: 0, sorte: null,
    };
    this.flottants.push(f);
    return f;
  }

  /** Où va se poser un papillon : une fleur de sa plage, ou un endroit au hasard près du bord. */
  private butin(papillon: number): P2 {
    const { g } = this.scene!, m = this.m, cote = COTES[papillon % 2];
    const fleurs = this.elements.filter((e) => e.cote === cote && ["tulipes", "jonquilles", "jardiniere", "branche"].includes(e.sorte));
    if (fleurs.length && Math.random() < 0.6) {
      const e = pick(fleurs), [x, y] = this.position(e);
      return [x - (e.sorte === "branche" ? e.cote * 0.9 * m : 0) + rand(-0.2, 0.2) * m, y + rand(-0.3, 0.3) * m];
    }
    return [xEau(g, cote) - cote * rand(-0.8, 3.5) * m, rand(0.08, 0.95) * g.height];
  }

  private hanter(f: Volant, avance = 0): Volant {
    const { g, S } = this.scene!, m = this.m, cote = pick(COTES);
    f.x = xEau(g, cote) - cote * rand(-0.6, 3) * m;
    f.y = rand(0.2, 0.95) * g.height;
    f.cap = rand(-0.5, 0.5);
    f.v = rand(0.12, 0.2) * S;
    f.ph = rand(0, TAU);
    f.max = rand(11, 17);
    f.vie = avance * f.max;
    f.k = rand(0.85, 1.1);
    return f;
  }

  // ---------- Vie ----------

  /** corps : les nageurs et le requin, ils écartent ce qui flotte. */
  update(dt: number, corps: readonly Corps[]) {
    if (!this.scene || dt <= 0) return;
    const { g, S } = this.scene, t = (this.temps += dt), f = S / 87;
    // le vent, qui forcit et retombe
    this.ventX = (7 + 7 * Math.sin(t * 0.21) + 4 * Math.sin(t * 0.57 + 1)) * f;
    this.ventY = (4 + 4 * Math.sin(t * 0.16 + 2)) * f;

    const neige = this.chute?.sorte === "neige";
    for (const o of this.tombants) {
      o.z -= o.vz * dt * (neige ? 1 : 1 + 0.55 * Math.sin(o.ph * 2)); // une feuille plane, puis glisse
      o.x += this.ventX * dt;
      o.y += this.ventY * dt;
      o.ph += o.vph * dt;
      o.ang += o.va * dt;
      if (o.z > 0) continue;
      const dansLeau = o.x > g.wall && o.x < g.width - g.wall;
      if (o.x > -20 && o.x < g.width + 20 && o.y > -20 && o.y < g.height + 20) {
        if (neige) {
          if (dansLeau && this.ronds.length < 24) this.ronds.push({ x: o.x, y: o.y, vie: 0 });
        } else if (dansLeau) {
          if (this.flottants.length < 90) this.poserSurLeau(o);
        } else if (this.poses.length < 30) {
          this.flottantVersPlage(o);
        }
      }
      this.lacher(o, 1);
    }
    for (let i = this.ronds.length - 1; i >= 0; i--) {
      const r = this.ronds[i];
      if ((r.vie += dt / 0.9) >= 1) this.retirer(this.ronds, i);
    }
    for (let i = this.poses.length - 1; i >= 0; i--) if ((this.poses[i].vie += dt) >= this.poses[i].max) this.retirer(this.poses, i);
    this.flotter(dt, corps);
    for (const e of this.eclats) {
      e.ph += e.v * dt;
      if (e.ph >= 1.6) {
        e.ph = 0;
        e.x = this.xAuHasard();
        e.y = Math.random() * g.height;
      }
    }
    this.voler(dt);
  }

  private retirer<T>(a: T[], i: number) {
    a[i] = a[a.length - 1];
    a.pop();
  }

  private flottantVersPlage(o: Tombant) {
    const f = this.poserSurLeau(o);
    this.flottants.pop();
    f.vx = f.vy = f.va = 0;
    this.poses.push(f);
  }

  /** Ce qui flotte dérive, tourne, et s'écarte devant les nageurs ; les bouées reviennent doucement vers leur coin. */
  private flotter(dt: number, corps: readonly Corps[]) {
    const { g, S } = this.scene!, t = this.temps, m = this.m;
    for (let i = this.flottants.length - 1; i >= 0; i--) {
      const f = this.flottants[i], gros = f.sorte !== null;
      f.vie += dt;
      if (f.vie >= f.max) {
        this.retirer(this.flottants, i);
        continue;
      }
      for (const c of corps) {
        const dx = f.x - c.x, dy = f.y - c.y, grand = c.danger ? 1.7 : 1;
        const portee = (0.95 * S + f.r) * grand;
        if (dx > portee || dx < -portee || dy > portee || dy < -portee) continue;
        const v = Math.sqrt(c.vx * c.vx + c.vy * c.vy);
        if (v < 3) continue;
        const ux = c.vx / v, uy = c.vy / v;
        const along = dx * ux + dy * uy, lat = dy * ux - dx * uy; // devant (+) ou derrière, et de quel côté
        const large = (0.4 * S + f.r) * grand, al = Math.abs(lat);
        if (al > large || along > portee || along < -0.7 * S * grand) continue;
        const cote = lat >= 0 ? 1 : -1, pres = 1 - al / large;
        const pousse = v * pres * (gros ? 2.6 : 2.1) * dt, entraine = v * pres * pres * 0.9 * dt;
        f.vx += -uy * cote * pousse + ux * entraine;
        f.vy += ux * cote * pousse + uy * entraine;
        f.va += cote * pres * (gros ? 0.9 : 3) * dt * (along > 0 ? 1 : -1);
      }
      // l'eau la freine, et un petit courant la promène
      const frein = Math.exp(-(gros ? 0.9 : 1.3) * dt), courant = 3 * (S / 87);
      f.vx = f.vx * frein + Math.cos(f.ph + t * 0.13) * courant * dt;
      f.vy = f.vy * frein + Math.sin(f.ph * 1.7 + t * 0.11) * courant * dt;
      f.va *= Math.exp(-0.8 * dt);
      if (gros) {
        f.vx += clamp(f.x0 - f.x, -2 * m, 2 * m) * 0.09 * dt;
        f.vy += clamp(f.y0 - f.y, -2 * m, 2 * m) * 0.05 * dt;
        if (f.sorte === "banquise") f.va -= f.ang * 0.5 * dt; // le manchot garde la tête en haut
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.ang += (f.va + (gros ? 0.03 * Math.sin(f.ph + t * 0.3) : 0)) * dt;
      const x0 = g.wall + f.r, x1 = g.width - g.wall - f.r;
      if (f.x < x0 || f.x > x1) {
        f.x = clamp(f.x, x0, x1);
        f.vx *= -0.4;
      }
    }
  }

  private voler(dt: number) {
    const { g, S } = this.scene!, t = this.temps, v = VOLS[this.saison];
    // une traversée de temps en temps
    if (v) {
      if (!this.vol.length && (this.volAttente -= dt) <= 0) {
        this.volAttente = rand(22, 42);
        this.envol(v.n[0] + Math.floor(Math.random() * (v.n[1] - v.n[0] + 1)), v.v * S);
      }
      let dehors = this.vol.length > 0;
      for (const o of this.vol) {
        o.vie += dt;
        o.ph += v.bat * TAU * dt;
        const zig = v.sorte === "chauveSouris"
          ? 0.75 * Math.sin(o.vie * 2.6 + o.k * 40) + 0.4 * Math.sin(o.vie * 5.3 + o.k * 90)
          : 0.06 * Math.sin(o.vie * 0.8 + o.k * 9);
        o.x += Math.cos(o.cap + zig) * o.v * dt;
        o.y += Math.sin(o.cap + zig) * o.v * dt;
        o.x0 = o.cap + zig * 0.6;
        const marge = 1.2 * S;
        const parti = (o.y < -marge && Math.sin(o.cap) < 0) || (o.y > g.height + marge && Math.sin(o.cap) > 0)
          || (o.x < -marge && Math.cos(o.cap) < 0) || (o.x > g.width + marge && Math.cos(o.cap) > 0);
        if (!parti || o.vie < 2) dehors = false;
      }
      if (dehors) this.vol.length = 0;
    }
    for (const p of this.papillons) {
      // il volette vers une fleur, s'y pose un moment, puis repart
      p.vie += dt;
      p.ph += dt;
      const dx = p.x0 - p.x, dy = p.y0 - p.y, d = Math.hypot(dx, dy);
      if (d > 0.08 * S) {
        const but = Math.atan2(dy, dx) + 0.9 * Math.sin(p.ph * 2.3) + 0.5 * Math.sin(p.ph * 5.1);
        const ecart = ((but - p.cap + Math.PI * 5) % TAU) - Math.PI;
        p.cap += ecart * Math.min(1, dt * 5);
        const v = p.v * lisse(0, 0.7 * S, d + 0.12 * S);
        p.x += Math.cos(p.cap) * v * dt;
        p.y += Math.sin(p.cap) * v * dt;
        p.vie = 0;
      } else if (p.vie > p.max) {
        [p.x0, p.y0] = this.butin(p.sp);
        p.max = rand(4, 10);
      }
    }
    for (const f of this.fantomes) {
      f.vie += dt;
      f.x += Math.sin(t * 0.4 + f.ph) * f.v * 0.8 * dt;
      f.y -= f.v * dt;
      if (f.vie >= f.max) this.hanter(f);
    }
  }

  /** Un vol traverse l'écran, le plus souvent le long d'un bord, là où la piscine se voit. */
  private envol(n: number, v: number) {
    const { g, S } = this.scene!, sorte = VOLS[this.saison]!.sorte, cote = pick(COTES);
    const travers = g.width < 760 || Math.random() < 0.3;
    const haut = Math.random() < 0.6 ? -1 : 1; // vers le haut ou vers le bas de l'écran
    let x = xEau(g, cote) - cote * rand(0.2, 1.1) * S, y = haut < 0 ? g.height + S : -S;
    let cap = (haut * Math.PI) / 2 + rand(-0.09, 0.09);
    if (travers) {
      x = cote < 0 ? -S : g.width + S;
      y = rand(0.2, 0.8) * g.height;
      cap = (cote < 0 ? 0 : Math.PI) + rand(-0.35, 0.35);
    }
    const c = Math.cos(cap), s = Math.sin(cap);
    for (let i = 0; i < n; i++) {
      // les oies volent en V, les autres en désordre
      const rang = (i + 1) >> 1, bord = i % 2 ? 1 : -1;
      const ar = sorte === "oie" ? rang * 0.42 * S : i * rand(0.3, 0.6) * S;
      const lat = sorte === "oie" ? bord * rang * 0.42 * S : rand(-0.7, 0.7) * S * Math.min(1, i);
      this.vol.push({
        x: x - c * ar - s * lat, y: y - s * ar + c * lat, cap, v: v * (sorte === "chauveSouris" ? rand(0.9, 1.15) : 1),
        ph: i * 0.7, vie: 0, max: 0, k: rand(0.88, 1.12), x0: cap, y0: 0, sp: 0,
      });
    }
  }

  // ---------- Peint une fois dans les calques des plages ----------

  private tousLes(cote: Cote, f: (e: Element, x: number, y: number) => void) {
    for (const e of this.elements) if (e.cote === cote) f(e, ...this.position(e));
  }

  /** Sous les plots et le matériel. Peint dans les calques fixes des plages (repère de l'écran en px CSS). */
  peindreSol(c: Ctx, cote: Cote) {
    if (!this.scene) return;
    const { g, dpr } = this.scene, m = this.m, s = this.saison;
    const p: Pinceau = { c, h: alea(this.graines[cote]), px: m * dpr };
    const dehors = cote < 0 ? 0 : g.width, xg = xPlage(g, cote, GRILLE);
    const teinter = (couleur: string) => {
      c.fillStyle = couleur;
      c.fillRect(Math.min(dehors, xg), 0, Math.abs(xg - dehors), g.height);
    };
    c.save();
    c.beginPath();
    c.rect(Math.min(dehors, xg), 0, Math.abs(xg - dehors), g.height);
    c.clip();
    if (s === "noel" || s === "hiver") {
      teinter("rgba(84, 134, 170, 0.26)");
      this.solNeige(p, cote);
    } else if (s === "ete") {
      teinter("rgba(255, 206, 120, 0.2)");
      this.solSable(p, cote);
    } else if (s === "automne") {
      teinter("rgba(196, 140, 70, 0.08)");
      this.solFeuilles(p, cote, 46, FEUILLES);
    } else if (s === "halloween") {
      teinter("rgba(70, 44, 110, 0.12)");
      this.solFeuilles(p, cote, 20, FEUILLES_HALLOWEEN);
    } else {
      this.solPetales(p, cote);
    }
    c.restore();
    if (s === "hiver") this.givre(c, cote);
    // l'ombre au sol de ce qui est en hauteur, décalée vers le bas à droite
    c.globalAlpha = 0.24;
    for (const { e, sp, x, y } of this.hauts) {
      if (e.cote === cote && sp.sil) c.drawImage(sp.sil, x - sp.ox + 0.13 * m, y - sp.oy + 0.19 * m, sp.w, sp.h);
    }
    c.globalAlpha = 1;
  }

  /** Une bordure irrégulière le long de l'écran : largeur(y) en mètres depuis le bord extérieur, ou (contre l'eau) depuis l'eau. */
  private bordure(c: Ctx, cote: Cote, v: (y: number) => number) {
    const { g } = this.scene!, m = this.m, dehors = cote < 0 ? -20 : g.width + 20, pas = 0.14 * m;
    c.beginPath();
    c.moveTo(dehors, -30);
    for (let y = -30; y <= g.height + 30; y += pas) c.lineTo(xPlage(g, cote, v(y / m)), y);
    c.lineTo(dehors, g.height + 30);
    c.closePath();
  }

  private solNeige(p: Pinceau, cote: Cote) {
    const { c, h } = p, { g } = this.scene!, m = this.m;
    const bleu = (haut: number, force: number) => {
      c.shadowColor = haut ? `rgba(38, 92, 134, ${force})` : "transparent";
      c.shadowBlur = haut * 1.2 * p.px;
      c.shadowOffsetX = haut * 0.5 * p.px;
      c.shadowOffsetY = haut * 0.8 * p.px;
    };
    // un voile de neige fine sur le carrelage
    for (let i = 0; i < g.height / m * 1.6; i++) {
      c.fillStyle = `rgba(255, 255, 255, ${entre(h, 0.18, 0.4).toFixed(2)})`;
      tache(c, h, xPlage(g, cote, entre(h, 0.3, 1.3)), h() * g.height, entre(h, 0.12, 0.34) * m, entre(h, 0.12, 0.4) * m, 0.4);
      c.fill();
    }
    // le manteau de neige couvre l'allée ; son bord ondule
    const [a, b, d] = [h() * 9, h() * 9, h() * 9];
    const lim = (y: number) => 1.36 + 0.13 * Math.sin(y * 1.1 + a) + 0.08 * Math.sin(y * 2.7 + b) + 0.035 * Math.sin(y * 7.3 + d);
    bleu(0.07, 0.5);
    c.fillStyle = "#e6f0f7";
    this.bordure(c, cote, lim);
    c.fill();
    bleu(0, 0);
    c.fillStyle = "#f9fcfe";
    this.bordure(c, cote, (y) => lim(y) + 0.07 + 0.03 * Math.sin(y * 4.1 + d));
    c.fill();
    // des traces de pas dans l'allée
    const xa = allee(g, cote);
    let y = -h() * m, pied = 1;
    while (y < g.height + m) {
      const x = xa + pied * 0.085 * m + Math.sin(y / m * 0.7 + a) * 0.07 * m;
      ovale(c, x, y, 0.052 * m, 0.105 * m, pied * -0.12, "rgba(126, 168, 198, 0.62)");
      ovale(c, x + 0.008 * m, y + 0.014 * m, 0.036 * m, 0.082 * m, pied * -0.12, "rgba(203, 222, 235, 0.95)");
      y += 0.36 * m;
      pied = -pied;
    }
    // des congères contre les plots et entre les lignes
    for (let k = -1; k <= g.lanes; k++) {
      const yc = yLigne(g, k);
      // une congère : quelques bosses accolées, aplaties, avec un dessus plus clair
      const congere = (v: number, u: number, l: number) => {
        const x = xPlage(g, cote, v), y = yc - cote * u * m, bosses: [number, number, number][] = [];
        for (let i = 0; i < 5; i++) bosses.push([x + entre(h, -0.6, 0.6) * l * m, y + entre(h, -0.5, 0.5) * l * m, entre(h, 0.32, 0.6) * l * m]);
        bleu(0.03, 0.42);
        c.fillStyle = "#e3eef6";
        c.beginPath();
        for (const [bx, by, r] of bosses) {
          c.moveTo(bx + r * 1.2, by);
          c.ellipse(bx, by, r * 1.2, r, 0, 0, TAU);
        }
        c.fill();
        bleu(0, 0);
        for (const [bx, by, r] of bosses) ovale(c, bx - r * 0.1, by - r * 0.14, r * 1.02, r * 0.8, 0, "#fafdff");
      };
      for (const s of [-1, 1]) if (h() < 0.5) congere(entre(h, 0.62, 0.8), s * 0.3, entre(h, 0.14, 0.2));
      if (h() < 0.7) congere(entre(h, 1.18, 1.34), entre(h, 0.95, 1.45), entre(h, 0.24, 0.36));
    }
    for (let i = 0; i < 90; i++) rond(c, xPlage(g, cote, entre(h, GRILLE, 1.5)), h() * g.height, entre(h, 0.008, 0.022) * m, "rgba(255, 255, 255, 0.95)");
  }

  private solSable(p: Pinceau, cote: Cote) {
    const { c, h } = p, { g } = this.scene!, m = this.m, w = g.wall / m;
    const grains = (n: number, x: () => number, y: () => number) => {
      const tons = ["rgba(166, 118, 52, 0.55)", "rgba(255, 250, 230, 0.9)", "rgba(196, 150, 84, 0.6)"];
      for (let i = 0; i < n; i++) rond(c, x(), y(), entre(h, 0.007, 0.016) * m, choix(h, tons));
    };
    // le vent a poussé le sable depuis le bord
    const [a, b] = [h() * 9, h() * 9];
    const lim = (y: number) => w - 0.32 - 0.15 * Math.sin(y * 0.8 + a) - 0.08 * Math.sin(y * 2.3 + b);
    for (const [decal, col] of [[-0.13, "rgba(240, 214, 160, 0.5)"], [0, "#edd29a"], [0.1, "#f4dfb0"]] as const) {
      c.fillStyle = col;
      this.bordure(c, cote, (y) => lim(y) + decal);
      c.fill();
    }
    grains(Math.round(g.height / m * 16), () => xPlage(g, cote, w - Math.pow(h(), 1.5) * 0.7), () => h() * g.height);
    this.tousLes(cote, (e, x, y) => {
      if (e.sorte !== "parasol" && e.sorte !== "palmier" && e.sorte !== "chateau") return;
      const r = e.sorte === "chateau" ? 0.55 : 0.72;
      for (const [k, col] of [[1.14, "rgba(240, 214, 160, 0.55)"], [1, "#edd29a"], [0.84, "#f4dfb0"]] as const) {
        c.fillStyle = col;
        tache(c, alea(e.graine), x, y, r * m * k, r * m * 1.08 * k, 0.13, 12);
        c.fill();
      }
      grains(70, () => x + entre(h, -0.55, 0.55) * m, () => y + entre(h, -0.6, 0.6) * m);
      if (e.sorte !== "parasol") return;
      // la serviette dépasse de l'ombre du parasol
      c.save();
      c.translate(x - cote * 0.18 * m, y - cote * 0.48 * m);
      c.rotate(e.ang * 0.7);
      c.scale(m, m);
      toileRayee(p, 0.5, 0.98, e.variante + 1);
      c.restore();
    });
    // une étoile de mer et quelques coquillages
    for (let i = 0; i < 7; i++) {
      const x = xPlage(g, cote, w - entre(h, 0.08, 0.3)), y = ((i + h()) / 7) * g.height;
      c.save();
      c.translate(x, y);
      c.scale(m, m);
      if (i % 3 === 0) etoileDeMer(p, 0, 0, 0.09);
      else {
        c.rotate(h() * TAU);
        ombre(p, 0.02);
        c.fillStyle = choix(h, ["#fff4ea", "#ffd3c4", "#f3e2ff"]);
        c.beginPath();
        c.moveTo(0, 0.05);
        c.arc(0, 0, 0.06, Math.PI * 0.85, Math.PI * 2.15);
        c.fill();
        ombre(p, 0);
        for (const k of [-0.5, 0, 0.5]) trait(c, "rgba(170, 110, 90, 0.6)", 0.01, [0, 0.045], [Math.sin(k) * 0.055, -Math.cos(k) * 0.055]);
      }
      c.restore();
    }
  }

  private solFeuilles(p: Pinceau, cote: Cote, n: number, couleurs: readonly string[]) {
    const { c, h } = p, { g } = this.scene!, m = this.m, w = g.wall / m;
    const total = Math.round((n * g.height) / m / 19); // le vent les pousse surtout vers le bord
    for (let i = 0; i < total; i++) {
      const v = h() < 0.55 ? w - Math.pow(h(), 1.8) * 0.8 : entre(h, 0.32, w);
      c.save();
      c.translate(xPlage(g, cote, v), h() * g.height);
      c.rotate(h() * TAU);
      c.scale(m, m);
      ombre(p, 0.02);
      feuille(c, h() < 0.55 ? 0 : 1 + Math.floor(h() * 2), entre(h, 0.17, 0.26), choix(h, couleurs));
      c.restore();
    }
  }

  private solPetales(p: Pinceau, cote: Cote) {
    const { c, h } = p, { g } = this.scene!, m = this.m, w = g.wall / m;
    // l'herbe et les pâquerettes poussent entre les carreaux, contre le bord
    const touffes = Math.round(g.height / m / 2.6);
    for (let i = 0; i < touffes; i++) {
      const y = ((i + entre(h, 0.15, 0.85)) / touffes) * g.height, r = entre(h, 0.16, 0.3);
      c.save();
      c.translate(xPlage(g, cote, w - 0.02), y);
      c.scale(m, m);
      for (let j = 0; j < 26; j++) {
        const a = (cote < 0 ? 0 : Math.PI) + entre(h, -1.3, 1.3);
        lance(c, 0, entre(h, -r, r), a, entre(h, 0.1, 0.26), 0.03, choix(h, ["#58a845", "#7cc25a", "#3f8f3c"]));
      }
      for (let j = 0; j < 3; j++) {
        const fx = -cote * entre(h, 0.05, 0.2), fy = entre(h, -r, r);
        for (let a = 0; a < TAU - 0.1; a += TAU / 8) ovale(c, fx + Math.cos(a) * 0.04, fy + Math.sin(a) * 0.04, 0.03, 0.014, a, "#ffffff");
        rond(c, fx, fy, 0.022, "#ffd23f");
      }
      c.restore();
    }
    for (let i = 0; i < (g.height / m) * 5; i++) {
      c.save();
      c.translate(xPlage(g, cote, entre(h, 0.28, w)), h() * g.height);
      c.rotate(h() * TAU);
      c.scale(m * 0.11, m * 0.11);
      p.px = m * 0.11 * this.scene!.dpr;
      ombre(p, 0.1);
      petale(p, choix(h, ROSES));
      c.restore();
    }
    p.px = m * this.scene!.dpr;
  }

  /** Par-dessus les plots et le matériel : les objets de la saison. */
  peindreObjets(c: Ctx, cote: Cote) {
    if (!this.scene) return;
    const { g, dpr } = this.scene, m = this.m, s = this.saison;
    const enMetres = (x: number, y: number, graine: number, dessin: (p: Pinceau) => void) => {
      c.save();
      c.translate(x, y);
      c.scale(m, m);
      dessin({ c, h: alea(graine), px: m * dpr });
      c.restore();
    };
    if (s === "noel" || s === "hiver") {
      // un reste de neige à l'arrière des plots, qui laisse voir le numéro
      const h = alea(this.graines[cote] + 1);
      for (let k = -1; k <= g.lanes; k++) {
        const graine = Math.floor(h() * 1e9);
        if (h() < 0.2) continue;
        enMetres(xPlage(g, cote, 0.6), yLigne(g, k), graine, (p) => {
          c.shadowColor = "rgba(38, 92, 134, 0.6)";
          c.shadowBlur = 0.05 * p.px;
          c.shadowOffsetX = c.shadowOffsetY = 0.02 * p.px;
          // elle épouse l'arrière du plot et déborde un peu ; vers l'eau, son bord fond par endroits
          c.scale(cote, 1);
          for (const [d, col] of [[0, "#e6f0f7"], [0.022, "#fcfeff"]] as const) {
            const a = p.h() * 9;
            c.fillStyle = col;
            c.beginPath();
            c.moveTo(0.145 - d, -0.24 + d);
            c.quadraticCurveTo(0.165 - d, 0, 0.145 - d, 0.24 - d);
            for (let i = 0; i <= 12; i++) {
              const t = i / 12, bout = Math.pow(Math.abs(t - 0.5) * 2, 4) * 0.06;
              c.lineTo(-0.09 + d + bout + 0.035 * Math.sin(t * 7 + a) + 0.018 * Math.sin(t * 17 + a), lerp(0.25 - d, -0.25 + d, t));
            }
            c.closePath();
            c.fill();
            c.shadowColor = "transparent";
          }
        });
      }
    }
    if (s === "noel") {
      const pts = this.guirlande(cote);
      c.strokeStyle = "#1d5a3c";
      c.lineWidth = Math.max(1, 0.026 * m);
      c.lineJoin = "round";
      c.beginPath();
      for (const [x, y] of pts) c.lineTo(x, y);
      c.stroke();
      for (const [x, y, n] of pts) {
        rond(c, x + 0.012 * m, y + 0.018 * m, 0.05 * m, "rgba(4, 34, 54, 0.3)");
        boule(c, x, y, 0.047 * m, "#ffffff", AMPOULES[n]);
      }
    }
    this.tousLes(cote, (e, x, y) => {
      if (estHaut(e.sorte)) return;
      const dessin = DESSINS[e.sorte];
      enMetres(x, y, e.graine, (p) => dessin(p, e));
    });
  }

  /** Des plaques de givre accrochées au bord, qui avancent un peu sur l'eau. */
  private givre(c: Ctx, cote: Cote) {
    const { g } = this.scene!, m = this.m, h = alea(this.graines[cote] + 2), e = xEau(g, cote);
    c.lineJoin = "round";
    for (let y = -h() * m; y < g.height; y += entre(h, 1.5, 3.4) * m) {
      const l = entre(h, 0.5, 1.5) * m, n = Math.max(4, Math.round(l / (0.12 * m))), bord: P2[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        bord.push([e - cote * m * (0.03 + 0.19 * Math.sin(Math.PI * t) * entre(h, 0.55, 1.05)), y + t * l]);
      }
      const contour = (k: number) => {
        c.beginPath();
        c.moveTo(e + cote * 0.1 * m, y);
        for (const [x, yy] of bord) c.lineTo(e + (x - e) * k, yy);
        c.lineTo(e + cote * 0.1 * m, y + l);
        c.closePath();
      };
      c.fillStyle = "rgba(214, 240, 250, 0.72)";
      contour(1);
      c.fill();
      c.strokeStyle = "rgba(255, 255, 255, 0.95)";
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, 0.8)";
      contour(0.55);
      c.fill();
    }
  }

  /** Calque de nuit seulement, après l'assombrissement : la lumière que jettent bougies, guirlandes et chaudron autour d'eux. */
  peindreLueurs(c: Ctx, cote: Cote) {
    if (!this.scene) return;
    const { g } = this.scene, m = this.m, s = this.saison;
    c.save();
    if (s === "noel" || s === "hiver") {
      // la neige, si claire le jour, prend le bleu de la nuit
      const e = xEau(g, cote), dehors = cote < 0 ? 0 : g.width;
      c.globalCompositeOperation = "multiply";
      c.fillStyle = "rgb(158, 188, 228)";
      c.fillRect(Math.min(dehors, e), 0, g.wall, g.height);
    }
    // la lumière reste sur la plage : sur l'eau, le calque est transparent
    c.beginPath();
    c.rect(cote < 0 ? 0 : g.width - g.wall, 0, g.wall, g.height);
    c.clip();
    c.globalCompositeOperation = "lighter";
    const flaque = (x: number, y: number, r: number, rvb: string, force: number) => {
      const d = c.createRadialGradient(x, y, 0, x, y, r * m);
      d.addColorStop(0, `rgba(${rvb}, ${force})`);
      d.addColorStop(0.5, `rgba(${rvb}, ${force * 0.38})`);
      d.addColorStop(1, `rgba(${rvb}, 0)`);
      rond(c, x, y, r * m, d);
    };
    this.tousLes(cote, (e, x, y) => {
      if (e.sorte === "citrouille" || e.sorte === "citrouilles") flaque(x, y + 0.15 * m, 1.35, "255, 128, 24", 0.5);
      else if (e.sorte === "chaudron") flaque(x, y, 1.2, "120, 220, 50", 0.38);
      else if (e.sorte === "sapin") flaque(x, y, 1.15, "255, 190, 110", 0.36);
      else if (s === "noel") flaque(x, y, 0.85, "255, 205, 150", 0.2);
      else if (s === "hiver") flaque(x, y, 0.85, "170, 205, 255", 0.13); // un peu de lune sur la neige
    });
    if (s === "noel") for (const [x, y, n] of this.guirlande(cote)) {
      const a = AMPOULES[n];
      flaque(x, y, 0.4, [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)).join(", "), 0.06);
    }
    if (s === "ete") for (const [x, y, n] of this.guinguette(cote)) {
      if (n >= 0) flaque(x, y, 1.3, "255, 170, 80", 0.2);
      else flaque(x, y, 0.4, "255, 200, 120", 0.05);
    }
    c.restore();
  }

  // ---------- À chaque image ----------

  /** Retient l'échelle du contexte : on tourne les sprites avec setTransform, bien plus léger que save et restore pour chacun. */
  private noterBase(ctx: Ctx) {
    const b = ctx.getTransform();
    [this.ba, this.bd, this.be, this.bf] = [b.a, b.d, b.e, b.f];
  }

  /** Le repère d'une chose : en (x, y), tournée de « ang », aplatie de « sx » en travers. */
  private repere(ctx: Ctx, x: number, y: number, ang: number, sx = 1) {
    const { ba, bd } = this, c = Math.cos(ang), s = Math.sin(ang);
    ctx.setTransform(ba * c * sx, bd * s * sx, -ba * s, bd * c, ba * x + this.be, bd * y + this.bf);
  }

  private droit(ctx: Ctx) {
    ctx.setTransform(this.ba, 0, 0, this.bd, this.be, this.bf);
  }

  /** Un sprite accroché en (x, y) ; de nuit, sa version de nuit prend la place en fondu. */
  private poser(ctx: Ctx, s: Sprite, x: number, y: number, k: number, alpha: number, nuit: number) {
    const w = s.w * k, h = s.h * k, x0 = x - s.ox * k, y0 = y - s.oy * k;
    if (nuit < 1 || !s.nuit) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(s.jour, x0, y0, w, h);
    }
    if (nuit > 0 && s.nuit) {
      ctx.globalAlpha = alpha * nuit;
      ctx.drawImage(s.nuit, x0, y0, w, h);
    }
  }

  /** Ce qui flotte sur l'eau, sous les nageurs, avant le voile de nuit. */
  dessinerEau(ctx: Ctx, t: number, nuit: number) {
    if (!this.scene) return;
    const { S } = this.scene;
    this.noterBase(ctx);
    if (nuit < 1 && this.spEclat) {
      for (const e of this.eclats) {
        if (e.ph >= 1) continue;
        const a = Math.sin(Math.PI * e.ph);
        this.poser(ctx, this.spEclat, e.x, e.y, 0.45 + 0.75 * a, a * 0.9 * (1 - nuit), 0);
      }
    }
    for (const r of this.ronds) this.poser(ctx, this.spRond!, r.x, r.y, 0.25 + 0.9 * r.vie, 0.6 * (1 - r.vie), 0);
    this.dessinerFlottants(ctx, t);
    // l'ombre des feuilles qui tombent se rapproche d'elles à mesure qu'elles descendent
    if (this.chute?.sorte === "feuille") {
      for (const o of this.tombants) {
        this.repere(ctx, o.x + (0.05 + 0.6 * o.z) * S, o.y + (0.08 + 0.85 * o.z) * S, o.ang, 0.35 + 0.65 * Math.abs(Math.cos(o.ph)));
        ctx.globalAlpha = 0.14 * (1 - 0.75 * o.z);
        ctx.drawImage(o.sp.sil!, -o.sp.ox * o.k, -o.sp.oy * o.k, o.sp.w * o.k, o.sp.h * o.k);
      }
    }
    this.droit(ctx);
    ctx.globalAlpha = 1;
  }

  /** Les ombres sur le fond du bassin, puis les choses elles-mêmes. */
  private dessinerFlottants(ctx: Ctx, t: number) {
    const { S } = this.scene!;
    for (let passe = this.chute?.sorte === "petale" ? 1 : 0; passe < 2; passe++) {
      for (const f of this.flottants) {
        const fin = f.max === Infinity ? 1 : 1 - lisse(f.max - 3.5, f.max, f.vie); // à la fin elle coule
        const k = f.k * (0.82 + 0.18 * fin) * (1 + 0.025 * Math.sin(t * 1.9 + f.ph));
        if (passe) this.repere(ctx, f.x, f.y, f.ang);
        else this.repere(ctx, f.x + 0.05 * S + f.r * 0.12, f.y + 0.08 * S + f.r * 0.2, f.ang);
        ctx.globalAlpha = passe ? fin : 0.13 * fin;
        const img = passe ? f.sp.jour : f.sp.sil!;
        ctx.drawImage(img, -f.sp.ox * k, -f.sp.oy * k, f.sp.w * k, f.sp.h * k);
      }
    }
  }

  /** Ce qui brille, ce qui est plus haut que les gens, ce qui tombe et ce qui vole : par-dessus tout, après le voile de nuit. */
  dessinerAir(ctx: Ctx, t: number, nuit: number) {
    if (!this.scene) return;
    const { g, S } = this.scene, m = this.m;
    ctx.save();
    this.noterBase(ctx);
    for (const f of this.poses) {
      this.repere(ctx, f.x, f.y, f.ang);
      this.poser(ctx, f.sp, 0, 0, f.k, 1 - lisse(f.max - 3, f.max, f.vie), nuit);
    }
    this.droit(ctx);

    // les lumières
    if (this.feux.length || this.bandes.length) {
      ctx.globalCompositeOperation = "lighter";
      const base = this.saison === "ete" ? 0 : 0.16;
      for (const b of this.bandes) {
        const pulse = this.saison === "noel" ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + b.ph * 2.1)) : 0.9 + 0.1 * Math.sin(t * 0.7);
        const a = pulse * lerp(base, 0.6, nuit);
        if (a < 0.02) continue;
        ctx.globalAlpha = a;
        ctx.drawImage(b.img, b.x, 0, b.w, g.height);
      }
      for (const f of this.feux) {
        let a: number;
        if (f.sorte === "ampoules") a = lerp(0.2, 1, nuit) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + f.ph)));
        else {
          // la flamme tremble
          const flamme = 0.82 + 0.1 * Math.sin(t * 7.3 + f.ph) + 0.08 * Math.sin(t * 17.1 + f.ph * 3);
          a = flamme * (f.sorte === "bougie" ? lerp(0.12, 1, nuit) : lerp(0.05, 0.8, nuit));
        }
        this.poser(ctx, f.sp, f.x, f.y, 1, a, 0);
      }
      ctx.globalCompositeOperation = "source-over";
    }
    for (const [x, y] of this.chaudrons) {
      // la potion bout : des bulles gonflent et éclatent
      for (let i = 0; i < 4; i++) {
        const u = (t * (0.45 + 0.08 * i) + i * 0.37) % 1, n = Math.floor(t * (0.45 + 0.08 * i) + i * 0.37), a = n * 2.4 + i * 1.7;
        const r = (0.08 + 0.13 * ((n * 7 + i * 3) % 10) / 10) * m;
        if (u < 0.85) this.poser(ctx, this.spBulle!, x + Math.cos(a) * r, y + Math.sin(a) * r, lisse(0, 0.6, u) * (0.6 + 0.12 * i), 1, nuit * 0.8);
      }
    }

    // ce qui est plus haut que les gens
    for (const a of this.hauts) {
      ctx.save();
      ctx.translate(a.x, a.y);
      if (a.balance) ctx.rotate(a.balance * (Math.sin(t * 0.8 + a.ph) + 0.4 * Math.sin(t * 1.9 + a.ph * 2)));
      this.poser(ctx, a.sp, 0, 0, 1, 1, nuit);
      ctx.restore();
      if (a.e.sorte === "toile") this.dessinerAraignee(ctx, a, t, nuit);
    }
    for (const l of this.lampions) this.poser(ctx, l.sp, l.x, 0, 1, 1, nuit);
    if (nuit > 0 && this.lampions.length) {
      // allumés, les lampions éclairent aussi leur propre papier
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.6 * nuit;
      for (const b of this.bandes) ctx.drawImage(b.img, b.x, 0, b.w, g.height);
      ctx.globalCompositeOperation = "source-over";
    }

    // ce qui tombe : plus c'est haut, plus c'est gros, et la perspective l'écarte du milieu de l'écran
    const cx = g.width / 2, cy = g.height / 2, neige = this.chute?.sorte === "neige";
    for (const o of this.tombants) {
      const p = 1 + 0.1 * o.z, z = Math.min(1, o.z * 1.6);
      const x = cx + (o.x + Math.sin(o.ph) * o.ampl * z - cx) * p, y = cy + (o.y + Math.cos(o.ph * 0.7) * o.ampl * 0.5 * z - cy) * p;
      if (x < -30 || x > g.width + 30 || y < -30 || y > g.height + 30) continue;
      const a = lisse(1, 0.9, o.z) * (neige ? lisse(0, 0.06, o.z) : 1);
      this.repere(ctx, x, y, o.ang, neige ? 1 : lerp(1, 0.35 + 0.65 * Math.abs(Math.cos(o.ph)), z));
      this.poser(ctx, o.sp, 0, 0, o.k * (1 + 0.85 * o.z), a, nuit);
    }
    this.droit(ctx);
    this.dessinerVol(ctx, t, nuit);
    this.droit(ctx);
    for (const f of this.fantomes) {
      const a = nuit * 0.72 * Math.sin(Math.PI * Math.min(1, f.vie / f.max));
      if (a < 0.02) continue;
      ctx.save();
      ctx.translate(f.x + 0.12 * S * Math.sin(t * 0.9 + f.ph), f.y + 0.05 * S * Math.sin(t * 1.7 + f.ph));
      ctx.rotate(0.14 * Math.sin(t * 0.9 + f.ph + 1.2));
      const onde = 0.5 + 0.5 * Math.sin(t * 3 + f.ph);
      this.poser(ctx, this.spFantome[0], 0, 0, f.k, a, 0);
      this.poser(ctx, this.spFantome[1], 0, 0, f.k, a * onde, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /** L'araignée descend de sa toile au bout d'un fil, puis remonte. */
  private dessinerAraignee(ctx: Ctx, a: EnHauteur, t: number, nuit: number) {
    const m = this.m, x = a.x - a.e.cote * 0.62 * m, haut = a.y - 0.35 * m;
    const y = haut + (0.42 + 0.34 * Math.sin(t * 0.5 + a.ph)) * m;
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = nuit > 0.5 ? "#b9c3e0" : "#ffffff";
    ctx.lineWidth = Math.max(0.8, 0.014 * m);
    ctx.beginPath();
    ctx.moveTo(x, haut);
    ctx.lineTo(x, y);
    ctx.stroke();
    this.poser(ctx, this.spAraignee!, x, y, 1, 1, nuit);
  }

  private dessinerVol(ctx: Ctx, t: number, nuit: number) {
    const { S } = this.scene!, mouette = this.saison === "ete";
    // ouvert : de 0 (ailes repliées) à 1
    const pose = (ailes: Sprite[], ouvert: number) => ailes[Math.round(clamp(ouvert, 0, 1) * (POSES_AILES - 1))];
    for (const ombre of [true, false]) {
      for (const o of this.vol) {
        // la mouette plane, et ne bat des ailes que de temps en temps
        const plane = mouette ? lisse(0.2, 0.7, Math.sin(o.vie * 0.9 + o.k * 20)) : 1;
        const sp = pose(this.ailes[0], 0.95 - plane * (0.45 + 0.45 * Math.sin(o.ph)));
        this.repere(ctx, o.x + (ombre ? 0.55 * S : 0), o.y + (ombre ? 0.8 * S : 0), o.x0 + Math.PI / 2);
        if (ombre) {
          ctx.globalAlpha = 0.1;
          ctx.drawImage(sp.sil!, -sp.ox * o.k, -sp.oy * o.k, sp.w * o.k, sp.h * o.k);
        } else this.poser(ctx, sp, 0, 0, o.k, 1, nuit);
      }
    }
    for (const p of this.papillons) {
      const posee = Math.hypot(p.x0 - p.x, p.y0 - p.y) <= 0.08 * S;
      this.repere(ctx, p.x, p.y, p.cap + Math.PI / 2);
      this.poser(ctx, pose(this.ailes[p.sp % 3], 0.5 + 0.5 * Math.sin(t * (posee ? 2 : 22) + p.k * 30)), 0, 0, p.k, 1, nuit);
    }
  }
}
