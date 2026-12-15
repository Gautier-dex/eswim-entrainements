// Le requin d'ESWIM, la mascotte du club, vu du dessus, aux couleurs du logo.
//
// De temps en temps, il arrive du fond et s'approche d'un nageur par derrière : on voit d'abord une ombre
// bleue sous l'eau, puis l'aileron qui sort et fend la surface. Au dernier moment, il se tourne sur le côté,
// gueule ouverte (on voit alors son ventre blanc et ses dents, comme sur le logo), croque, secoue la tête,
// puis repart vers le fond. Ici, on le fait nager et on le dessine ; le bassin (swimmers.ts) choisit le
// nageur, le fait disparaître et laisse flotter son bonnet.
//
// Repère : le long du corps, du museau (s = 0) au bout de la queue (s = 1), en longueurs de requin (L).
// Le corps tourne autour d'un pivot à s = 0,3, au niveau des nageoires pectorales : la tête peut se
// secouer pendant que la queue ondule.

type RGB = [number, number, number];
type P2 = [number, number];

export type EtatRequin = "approche" | "attaque" | "festin" | "depart" | "fini";

/** Le nageur que le requin chasse. */
export interface Cible {
  x: number;
  y: number;
  dir: 1 | -1;
  vitesse: number; // px/s
}

/** Où le requin peut aller : entre les deux murs, et la hauteur de l'écran (il entre et sort par le haut ou le bas). */
export interface Bornes {
  x0: number;
  x1: number;
  h: number;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const clamp01 = (x: number) => clamp(x, 0, 1);
const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bosse = (a: number, b: number, x: number) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)));
const angle = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const melange = (c: RGB, e: RGB, k: number) =>
  `rgb(${Math.round(lerp(c[0], e[0], k))},${Math.round(lerp(c[1], e[1], k))},${Math.round(lerp(c[2], e[2], k))})`;

function bezier(a: P2, b: P2, c: P2, d: P2, t: number): P2 {
  const u = 1 - t;
  const k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
  return [k0 * a[0] + k1 * b[0] + k2 * c[0] + k3 * d[0], k0 * a[1] + k1 * b[1] + k2 * c[1] + k3 * d[1]];
}

// les couleurs du logo
const BLEU_NUIT: RGB = [22, 36, 80];
const BLEU_DOS: RGB = [64, 96, 156];
const BLEU_VIF: RGB = [34, 114, 230];
const VENTRE: RGB = [238, 242, 247];
const OMBRE_VENTRE: RGB = [188, 200, 216];
const GORGE: RGB = [10, 18, 44];

const PIVOT = 0.3; // s
const CORPS = 0.8; // s, là où commence la nageoire de la queue
const N = 16; // segments du corps
const I_PIVOT = Math.round((PIVOT / CORPS) * N);
const I_MILIEU = Math.round((0.5 / CORPS) * N);
const DELTA = 0.28; // le blanc du ventre commence un peu sous le flanc (rad)
// demi-largeur du corps vu de dessus (en L), du museau à la queue
const DEMI: [number, number][] = [
  [0, 0],
  [0.02, 0.026],
  [0.06, 0.05],
  [0.12, 0.071],
  [0.2, 0.087],
  [0.3, 0.096],
  [0.4, 0.093],
  [0.52, 0.077],
  [0.64, 0.055],
  [0.74, 0.033],
  [0.8, 0.019],
];

function demiLargeur(s: number) {
  for (let i = 0; i < DEMI.length - 1; i++) {
    const a = DEMI[i], b = DEMI[i + 1];
    if (s <= b[0]) return lerp(a[1], b[1], clamp01((s - a[0]) / (b[0] - a[0])));
  }
  return DEMI[DEMI.length - 1][1];
}

/** Trace une courbe lisse qui passe près des points (par leurs milieux). */
function lisser(c: CanvasRenderingContext2D | Path2D, pts: P2[], ferme: boolean) {
  const n = pts.length;
  if (ferme) {
    const m0: P2 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
    c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    c.closePath();
  } else {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    c.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

export class Requin {
  etat: EtatRequin = "approche";
  t = 0; // temps passé dans l'état
  x: number; // pivot
  y: number;
  cap: number;
  v = 0; // px/s
  prof = 1; // 0 : juste sous la surface, 1 : au fond
  roulis = 0; // rad ; tourné sur le côté pour mordre
  machoire = 0; // 0 fermée, 1 grande ouverte
  private secousse = 0;
  private courbure = 0;
  private phase = 0;
  private amp = 0.2;
  private bond = 0; // la tête sort un peu de l'eau au moment de croquer
  private cote: 1 | -1 = 1; // de quel côté du requin est le nageur : c'est de ce côté qu'il montre sa gueule
  private capDepart = 0;
  private pts: P2[] = [];
  private angs: number[] = [];
  private aQueue = 0;
  private gonfle = 1;
  private calque!: HTMLCanvasElement;
  private cx!: CanvasRenderingContext2D;
  private sil!: HTMLCanvasElement;
  private sx!: CanvasRenderingContext2D;
  private dpr = 1;
  private ox = 0;
  private oy = 0;
  private taille = 0; // côté du calque, en px de la piscine

  constructor(
    readonly L: number,
    private S: number,
    dpr: number,
    private p0: P2,
    private vert: 1 | -1,
    private duree: number,
    private dy: number,
  ) {
    this.x = p0[0];
    this.y = p0[1];
    this.cap = vert === 1 ? Math.PI / 2 : -Math.PI / 2;
    for (let i = 0; i <= N; i++) {
      this.pts.push([0, 0]);
      this.angs.push(0);
    }
    this.calques(dpr);
    this.squelette();
  }

  calques(dpr: number) {
    this.dpr = dpr;
    this.taille = Math.ceil(this.L * 1.75);
    const px = Math.ceil(this.taille * dpr);
    this.calque = document.createElement("canvas");
    this.calque.width = this.calque.height = px;
    this.cx = this.calque.getContext("2d")!;
    this.sil = document.createElement("canvas");
    this.sil.width = this.sil.height = px;
    this.sx = this.sil.getContext("2d")!;
  }

  /** Près de la surface (il mord) : on le dessine par-dessus les lignes d'eau et les nageurs. */
  get enSurface() {
    return this.etat === "attaque" || this.etat === "festin";
  }

  /** La gueule, côté nageur. */
  bouche(): P2 {
    const lat = this.cote * demiLargeur(0.1) * this.L * this.gonfle * 0.85 * lisse(0, 0.6, Math.abs(this.roulis));
    return this.en(0.1, lat);
  }

  /** Direction de la tête (elle bouge quand il secoue sa proie). */
  get capTete() {
    return this.angs[2];
  }

  /** Le bord d'attaque de l'aileron, et s'il sort de l'eau. */
  aileron(): { x: number; y: number; dehors: boolean } {
    const [x, y] = this.en(0.37, demiLargeur(0.37) * this.L * Math.sin(this.roulis));
    return { x, y, dehors: this.prof < 0.45 };
  }

  /** Il renonce (le nageur a fait demi-tour ou est sorti) et repart vers le fond. */
  partir(b: Bornes) {
    if (this.etat === "depart" || this.etat === "fini") return;
    this.etat = "depart";
    this.t = 0;
    const vert = this.y < b.h / 2 ? -1 : 1; // par le bord le plus proche
    const sens = Math.cos(this.cap) >= 0 ? 1 : -1;
    const place = sens === 1 ? b.x1 - this.x : this.x - b.x0;
    this.capDepart = Math.atan2(vert, place > 2.5 * this.L ? sens * 0.55 : -sens * 0.25);
  }

  // ---------- Nage ----------

  avancer(dt: number, cible: Cible | null, b: Bornes): "croque" | null {
    const { L, S } = this;
    this.t += dt;
    const x0 = this.x, y0 = this.y, cap0 = this.cap;
    let evenement: "croque" | null = null;
    if (!cible && (this.etat === "approche" || this.etat === "attaque")) this.partir(b);

    if (this.etat === "approche" && cible) {
      // une courbe du bord de l'écran jusque derrière le nageur, là où il sera à la fin de l'approche
      const tau = Math.min(1, this.t / this.duree);
      const fin: P2 = [
        clamp(cible.x + cible.dir * cible.vitesse * Math.max(0, this.duree - this.t) - cible.dir * (0.6 * S + 0.55 * L), b.x0, b.x1),
        cible.y + this.dy,
      ];
      const D = Math.hypot(fin[0] - this.p0[0], fin[1] - this.p0[1]);
      const p1: P2 = [this.p0[0], this.p0[1] + this.vert * Math.min(0.45 * D, 0.8 * Math.abs(fin[1] - this.p0[1]))];
      const p2: P2 = [clamp(fin[0] - cible.dir * 0.4 * D, b.x0, b.x1), fin[1]];
      [this.x, this.y] = bezier(this.p0, p1, p2, fin, tau);
      // il remonte : l'aileron sort de l'eau dans la dernière moitié
      this.prof = 1 - 0.8 * lisse(0.3, 0.85, tau);
      const d = Math.hypot(this.x - x0, this.y - y0);
      if (d > 0.01) this.cap += clamp(angle(Math.atan2(this.y - y0, this.x - x0) - this.cap), -4 * dt, 4 * dt);
      if (dt > 0) this.v = lerp(this.v, d / dt, 1 - Math.exp(-10 * dt));
      if (tau >= 1) {
        this.etat = "attaque";
        this.t = 0;
        const nx = -Math.sin(this.cap), ny = Math.cos(this.cap);
        this.cote = (cible.x - this.x) * nx + (cible.y - this.y) * ny >= 0 ? 1 : -1;
      }
    } else if (this.etat === "attaque" && cible) {
      // il fonce : la gueule va droit sur le nageur, un peu devant lui
      const bo = this.bouche();
      const tx = cible.x + cible.dir * 0.15 * S - (bo[0] - this.x);
      const ty = cible.y - (bo[1] - this.y);
      const d = Math.hypot(tx - this.x, ty - this.y);
      if (d > 0.1 * S) this.cap += clamp(angle(Math.atan2(ty - this.y, tx - this.x) - this.cap), -5 * dt, 5 * dt);
      this.v = lerp(this.v, clamp(d / Math.max(0.12, 0.5 - this.t), 1.5 * S, 9 * S), 1 - Math.exp(-10 * dt));
      this.x += Math.cos(this.cap) * this.v * dt;
      this.y += Math.sin(this.cap) * this.v * dt;
      this.roulis = -this.cote * 1.15 * lisse(0, 0.35, this.t);
      this.machoire = lisse(0.05, 0.38, this.t);
      this.prof = Math.min(this.prof, lerp(0.2, 0.06, lisse(0, 0.3, this.t)));
      if (Math.hypot(bo[0] - cible.x, bo[1] - cible.y) < 0.32 * S || this.t > 0.85) {
        this.etat = "festin";
        this.t = 0;
        evenement = "croque";
      }
    } else if (this.etat === "festin") {
      // la gueule claque, il secoue la tête, ralentit et se remet à plat
      this.machoire = this.t < 0.09 ? 1 - this.t / 0.09 : 0.2 * bosse(0.5, 0.8, this.t);
      this.v = lerp(this.v, 0.5 * S, 1 - Math.exp(-3 * dt));
      this.secousse = 0.42 * Math.exp(-this.t * 1.5) * Math.sin(this.t * TAU * 3.3);
      this.roulis = -this.cote * lerp(1.15, 0.35, lisse(0.2, 1.4, this.t));
      this.x += Math.cos(this.cap) * this.v * dt;
      this.y += Math.sin(this.cap) * this.v * dt;
      if (this.t >= 1.5) this.partir(b);
    } else if (this.etat === "depart") {
      this.cap += clamp(angle(this.capDepart - this.cap), -1.6 * dt, 1.6 * dt);
      this.v = lerp(this.v, 2.6 * S, 1 - Math.exp(-1.2 * dt));
      this.prof = Math.min(1, this.prof + dt * 0.45);
      this.roulis *= Math.exp(-3 * dt);
      this.secousse *= Math.exp(-5 * dt);
      this.machoire *= Math.exp(-6 * dt);
      this.x += Math.cos(this.cap) * this.v * dt;
      this.y += Math.sin(this.cap) * this.v * dt;
      if (this.y < -0.95 * L || this.y > b.h + 0.95 * L || this.t > 20) this.etat = "fini";
    }
    // il ne passe pas sous les plages
    this.x = clamp(this.x, b.x0, b.x1);

    // le corps suit les virages, la queue ondule d'autant plus vite qu'il va vite
    if (dt > 0) {
      const lacet = angle(this.cap - cap0) / dt;
      const c = clamp(lacet / Math.max(this.v, 0.6 * S), -1.3 / L, 1.3 / L);
      this.courbure = lerp(this.courbure, c, 1 - Math.exp(-6 * dt));
    }
    this.amp = lerp(this.amp, this.etat === "attaque" ? 0.34 : 0.2, 1 - Math.exp(-4 * dt));
    this.phase += dt * TAU * (0.55 + 0.45 * Math.min(3, this.v / S));
    const bondCible = this.etat === "festin" ? 0.07 * (1 - lisse(0.2, 1, this.t)) : this.etat === "attaque" ? 0.05 * lisse(0.2, 0.8, this.t) : 0;
    this.bond = lerp(this.bond, bondCible, 1 - Math.exp(-8 * dt));
    this.squelette();
    return evenement;
  }

  /** Place la colonne du requin : vers l'avant depuis le pivot (la tête), puis vers l'arrière (la queue). */
  private squelette() {
    const { L } = this;
    const du = (CORPS * L) / N;
    this.gonfle = 1 + 0.05 * (1 - this.prof) + this.bond;
    const segs: number[] = new Array(N + 1).fill(0);
    this.pts[I_PIVOT] = [this.x, this.y];
    for (let i = I_PIVOT - 1; i >= 0; i--) {
      const s = ((i + 0.5) / N) * CORPS;
      const k = (PIVOT - s) / PIVOT;
      const a = this.cap + this.courbure * (PIVOT - s) * L + this.secousse * Math.pow(k, 0.8) - 0.05 * this.amp * Math.sin(this.phase) * k;
      segs[i] = a;
      const p = this.pts[i + 1];
      this.pts[i] = [p[0] + Math.cos(a) * du, p[1] + Math.sin(a) * du];
    }
    for (let i = I_PIVOT + 1; i <= N; i++) {
      const s = ((i - 0.5) / N) * CORPS;
      const k = (s - PIVOT) / (CORPS - PIVOT);
      const a = this.cap - this.courbure * (s - PIVOT) * L + this.amp * Math.pow(k, 1.5) * Math.sin(this.phase - (TAU * (s - PIVOT)) / 0.75);
      segs[i] = a;
      const p = this.pts[i - 1];
      this.pts[i] = [p[0] - Math.cos(a) * du, p[1] - Math.sin(a) * du];
    }
    for (let i = 0; i <= N; i++) {
      if (i < I_PIVOT) this.angs[i] = segs[i];
      else if (i > I_PIVOT) this.angs[i] = segs[i];
      else this.angs[i] = Math.atan2(Math.sin(segs[i - 1]) + Math.sin(segs[i + 1]), Math.cos(segs[i - 1]) + Math.cos(segs[i + 1]));
    }
    this.aQueue = this.angs[N] + 0.45 * this.amp * Math.sin(this.phase - (TAU * (1 - PIVOT)) / 0.75);
  }

  /** Point du corps : s le long de l'axe, lat sur le côté (en px, positif à droite du requin). */
  en(s: number, lat: number): P2 {
    if (s > CORPS) {
      const e = (s - CORPS) * this.L, p = this.pts[N], a = this.aQueue;
      return [p[0] - Math.cos(a) * e - Math.sin(a) * lat, p[1] - Math.sin(a) * e + Math.cos(a) * lat];
    }
    const f = clamp((s / CORPS) * N, 0, N);
    const i = Math.min(N - 1, Math.floor(f)), k = f - i;
    const a = this.pts[i], b = this.pts[i + 1];
    const ang = this.angs[i] + angle(this.angs[i + 1] - this.angs[i]) * k;
    return [lerp(a[0], b[0], k) - Math.sin(ang) * lat, lerp(a[1], b[1], k) + Math.cos(ang) * lat];
  }

  private demi(s: number) {
    return demiLargeur(s) * this.L * this.gonfle;
  }

  // ---------- Dessin ----------

  /** Peint le requin dans son calque (et sa silhouette, pour l'ombre au fond). eau : la couleur de l'eau. */
  preparer(eau: RGB) {
    const c = this.cx, d = this.dpr, L = this.L;
    const centre = this.pts[I_MILIEU];
    this.ox = centre[0] - this.taille / 2;
    this.oy = centre[1] - this.taille / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.calque.width, this.calque.height);
    c.setTransform(d, 0, 0, d, -this.ox * d, -this.oy * d);
    c.lineJoin = "round";
    c.lineCap = "round";

    const k = this.prof * 0.55; // plus il est profond, plus il prend la couleur de l'eau
    const col = (rgb: RGB) => melange(rgb, eau, k);
    const r = this.roulis;
    const lisere = 0.024 * L;

    // nageoires pectorales et pelviennes : sous le corps, sauf celle qui se lève quand il roule
    const nageoires = (s0: number, s1: number, sBout: number, envergure: number) => {
      const out: { dessus: boolean; pts: P2[] }[] = [];
      for (const sg of [1, -1]) {
        const base = sg * (Math.PI / 2 + 0.3) + r;
        const lat0 = this.demi(s0) * Math.sin(base), lat1 = this.demi(s1) * Math.sin(base);
        const bout = lat1 + sg * envergure * L * Math.cos(r);
        out.push({
          dessus: Math.cos(base) > 0,
          pts: [this.en(s0, lat0), this.en(lerp(s0, sBout, 0.55), lerp(lat0, bout, 0.85)), this.en(sBout, bout), this.en(lerp(s1, sBout, 0.3), lerp(lat1, bout, 0.25)), this.en(s1, lat1)],
        });
      }
      return out;
    };
    const pecto = nageoires(0.25, 0.37, 0.52, 0.19);
    const pelv = nageoires(0.6, 0.65, 0.71, 0.07);
    const nageoire = (pts: P2[]) => {
      c.beginPath();
      lisser(c, pts, true);
      c.strokeStyle = col(BLEU_VIF);
      c.lineWidth = lisere;
      c.stroke();
      c.fillStyle = col(BLEU_NUIT);
      c.fill();
    };
    for (const f of [...pelv, ...pecto]) if (!f.dessus) nageoire(f.pts);

    // la queue : une lame verticale, qu'on voit de profil quand il roule
    const sr = Math.sin(r);
    const qHaut = this.en(1, 0.17 * L * sr), qBas = this.en(0.89, -0.09 * L * sr), qCreux = this.en(0.86, 0.01 * L * sr);
    const qa = this.en(CORPS - 0.01, this.demi(CORPS) * 1.1), qb = this.en(CORPS - 0.01, -this.demi(CORPS) * 1.1);
    c.beginPath();
    lisser(c, [qa, this.en(0.93, 0.09 * L * sr + 0.012 * L), qHaut, qCreux, qBas, qb], true);
    c.strokeStyle = col(BLEU_VIF);
    c.lineWidth = lisere;
    c.stroke();
    c.fillStyle = col(BLEU_NUIT);
    c.fill();

    // le corps
    const droite: P2[] = [], gauche: P2[] = [];
    for (let i = 1; i <= N; i++) {
      const s = (i / N) * CORPS;
      droite.push(this.en(s, this.demi(s)));
      gauche.push(this.en(s, -this.demi(s)));
    }
    const museau = this.en(-0.004, 0);
    const corps = new Path2D();
    lisser(corps, [museau, ...droite, ...gauche.reverse()], true);
    c.strokeStyle = col(BLEU_VIF);
    c.lineWidth = lisere;
    c.stroke(corps);
    c.fillStyle = col(BLEU_NUIT);
    c.fill(corps);

    c.save();
    c.clip(corps);
    // le reflet bleu clair du dos, qui glisse sur le côté quand il roule
    const reflet: P2[] = [], refletRetour: P2[] = [];
    for (let i = 1; i < N; i++) {
      const s = (i / N) * CORPS;
      const h = this.demi(s), m = h * Math.sin(r), w = 0.42 * h * Math.cos(r) * lisse(0, 0.14, s) * (1 - lisse(0.55, 0.8, s));
      reflet.push(this.en(s, m - w));
      refletRetour.push(this.en(s, m + w));
    }
    c.beginPath();
    lisser(c, [this.en(0.02, 0), ...reflet, ...refletRetour.reverse()], true);
    c.fillStyle = col(BLEU_DOS);
    c.globalAlpha = 0.6;
    c.fill();
    c.globalAlpha = 1;

    // le ventre blanc, quand il se tourne sur le côté
    const blanc = -Math.sign(r);
    const tour = Math.abs(r) - DELTA;
    if (tour > 0) {
      const bordV: P2[] = [], limite: P2[] = [];
      for (let i = 0; i <= N; i++) {
        const s = (i / N) * CORPS;
        const h = this.demi(s);
        const f = lerp(Math.cos(tour), 1, lisse(0.55, 0.8, s));
        bordV.push(this.en(s, blanc * h * 1.2));
        limite.push(this.en(s, blanc * h * f));
      }
      c.beginPath();
      lisser(c, [this.en(-0.02, 0), ...limite, ...bordV.reverse()], true);
      c.fillStyle = col(VENTRE);
      c.fill();
      c.beginPath();
      lisser(c, limite.slice(1, N - 2), false);
      c.strokeStyle = col(OMBRE_VENTRE);
      c.lineWidth = 0.014 * L;
      c.stroke();
    }

    // les ouïes, en traits clairs (comme sur le logo)
    for (const sg of [1, -1]) {
      for (let j = 0; j < 4; j++) {
        const s = 0.19 + j * 0.026;
        const a1 = clamp(sg * (Math.PI / 2 - 0.55) + r, -Math.PI / 2, Math.PI / 2);
        const a2 = clamp(sg * (Math.PI / 2 + 0.05) + r, -Math.PI / 2, Math.PI / 2);
        const vis = Math.max(Math.cos(sg * (Math.PI / 2 - 0.25) + r), 0);
        if (Math.abs(a2 - a1) < 0.05 || vis < 0.05) continue;
        const h = this.demi(s);
        const p = this.en(s, h * Math.sin(a1)), q = this.en(s + 0.012, h * Math.sin(a2));
        c.strokeStyle = `rgba(232, 240, 250, ${(0.6 * Math.min(1, vis * 2) * (1 - k)).toFixed(3)})`;
        c.lineWidth = 0.011 * L;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
        c.stroke();
      }
    }

    // les yeux, blancs et en colère (comme sur le logo)
    for (const sg of [1, -1]) {
      const a = sg * (Math.PI / 2 - 0.55) + r;
      const vis = Math.cos(a);
      if (vis < 0.12) continue;
      const s = 0.105;
      const p = this.en(s, this.demi(s) * Math.sin(a));
      const dir = this.angs[2];
      const lx = 0.026 * L, ly = 0.013 * L * vis;
      c.save();
      c.translate(p[0], p[1]);
      c.rotate(dir);
      c.beginPath();
      c.ellipse(0, 0, lx, ly, 0, 0, TAU);
      c.fillStyle = col(VENTRE);
      c.fill();
      c.clip();
      c.fillStyle = col(GORGE);
      c.beginPath();
      c.arc(lx * 0.35, 0, ly * 0.85, 0, TAU);
      c.fill();
      // la paupière du côté du dos : le regard méchant
      const dos = -Math.sign(Math.sin(a)) || 1;
      c.fillStyle = col(BLEU_NUIT);
      c.beginPath();
      c.moveTo(-lx * 1.2, dos * ly * 1.4);
      c.lineTo(lx * 1.2, dos * ly * 1.4);
      c.lineTo(lx * 1.2, dos * ly * 0.05);
      c.lineTo(-lx * 1.2, dos * ly * 0.75);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();

    // la gueule, sur le ventre, quand il se tourne pour mordre
    const montre = lisse(0.3, 0.8, Math.abs(r));
    if (montre > 0.01) this.gueule(c, col, blanc, montre);

    // l'aileron du dos
    this.tracerAileron(c, col);

    for (const f of [...pelv, ...pecto]) if (f.dessus) nageoire(f.pts);

    // silhouette, pour l'ombre au fond du bassin
    const sx = this.sx;
    sx.globalCompositeOperation = "copy";
    sx.drawImage(this.calque, 0, 0);
    sx.globalCompositeOperation = "source-in";
    sx.fillStyle = "#063049";
    sx.fillRect(0, 0, this.sil.width, this.sil.height);
    sx.globalCompositeOperation = "source-over";
  }

  private gueule(c: CanvasRenderingContext2D, col: (rgb: RGB) => string, blanc: number, montre: number) {
    const L = this.L, j = this.machoire;
    const tour = Math.max(0, Math.abs(this.roulis) - DELTA);
    const dans = lerp(Math.cos(tour), 1, 0.35);
    const haut: P2[] = [], bas: P2[] = [];
    const s0 = 0.03, s1 = 0.17;
    for (let i = 0; i <= 7; i++) {
      const s = lerp(s0, s1, i / 7);
      const h = this.demi(s);
      const u = (s - s0) / (s1 - s0);
      // la lèvre du haut remonte un peu vers le coin, la mâchoire du bas s'écarte vers l'avant
      const lh = blanc * h * lerp(dans, Math.cos(tour) * 0.98, u * u);
      haut.push(this.en(s, lh));
      bas.push(this.en(s, lh + blanc * (0.012 * L + j * 0.09 * L * Math.pow(1 - u, 0.9))));
    }
    c.save();
    c.globalAlpha = montre;
    // l'intérieur de la gueule
    c.beginPath();
    lisser(c, [...haut, ...bas.slice().reverse()], true);
    c.fillStyle = col(GORGE);
    c.fill();
    // les dents, en zigzag comme sur le logo
    const dents = (bord: P2[], vers: number, n: number, taille: number) => {
      c.fillStyle = col(VENTRE);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * 0.92;
        const f = u * (bord.length - 1), a = Math.floor(f), t = f - a;
        const p: P2 = [lerp(bord[a][0], bord[a + 1][0], t), lerp(bord[a][1], bord[a + 1][1], t)];
        const s = lerp(s0, s1, u);
        const ang = this.angs[Math.min(N, Math.round((s / CORPS) * N))];
        const ex = Math.cos(ang), ey = Math.sin(ang), nx = -ey * vers, ny = ex * vers;
        const w = 0.011 * L, hd = taille * L * (1 - 0.35 * u);
        c.beginPath();
        c.moveTo(p[0] - ex * w, p[1] - ey * w);
        c.lineTo(p[0] + nx * hd, p[1] + ny * hd);
        c.lineTo(p[0] + ex * w, p[1] + ey * w);
        c.closePath();
        c.fill();
      }
    };
    const t = Math.max(0.4, j);
    dents(haut, blanc, 6, 0.03 * t);
    dents(bas, -blanc, 5, 0.026 * t);
    // la mâchoire du bas, blanche, qui dépasse du corps
    const ext: P2[] = bas.map((p, i) => {
      const s = lerp(s0, s1, i / 7);
      const ang = this.angs[Math.min(N, Math.round((s / CORPS) * N))];
      const e = blanc * 0.022 * L * (0.4 + j);
      return [p[0] - Math.sin(ang) * e, p[1] + Math.cos(ang) * e];
    });
    c.beginPath();
    lisser(c, [...bas, ...ext.reverse()], true);
    c.strokeStyle = col(BLEU_VIF);
    c.lineWidth = 0.016 * L;
    c.stroke();
    c.fillStyle = col(VENTRE);
    c.fill();
    c.restore();
  }

  /** L'aileron du dos : une lame fine vue d'en haut, qui se couche sur le côté quand il roule. */
  private tracerAileron(c: CanvasRenderingContext2D, col: (rgb: RGB) => string) {
    const L = this.L, r = this.roulis;
    const sr = Math.sin(r), cr = Math.cos(r);
    const m = (s: number) => this.demi(s) * sr;
    const ep = 0.012 * L * Math.max(0.35, cr);
    const avant = this.en(0.35, m(0.35)), bout = this.en(0.52, m(0.5) + 0.15 * L * sr);
    const pts: P2[] = [
      avant,
      this.en(0.42, m(0.42) + 0.07 * L * sr - ep),
      bout,
      this.en(0.49, m(0.49) + ep * 0.6),
      this.en(0.43, m(0.43) + ep),
    ];
    c.beginPath();
    lisser(c, pts, true);
    c.strokeStyle = col(BLEU_VIF);
    c.lineWidth = 0.02 * L;
    c.stroke();
    c.fillStyle = col(BLEU_NUIT);
    c.fill();
    // l'arête, plus claire
    c.beginPath();
    c.moveTo(avant[0], avant[1]);
    c.lineTo(bout[0], bout[1]);
    c.strokeStyle = col(BLEU_DOS);
    c.lineWidth = 0.008 * L;
    c.stroke();
  }

  /** L'ombre du requin au fond : plus loin quand il est près de la surface. */
  dessinerOmbre(ctx: CanvasRenderingContext2D, alpha: number) {
    const k = lerp(1.25, 0.4, this.prof), S = this.S;
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.sil, this.ox + S * 0.07 * k, this.oy + S * 0.11 * k, this.taille, this.taille);
    ctx.globalAlpha = 1;
  }

  dessinerCorps(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = 1 - 0.4 * this.prof;
    ctx.drawImage(this.calque, this.ox, this.oy, this.taille, this.taille);
    ctx.globalAlpha = 1;
  }

  /** Quand l'aileron sort de l'eau, on le redessine net, par-dessus les lignes d'eau. */
  dessinerAileron(ctx: CanvasRenderingContext2D, eau: RGB) {
    const a = lisse(0.5, 0.3, this.prof);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    this.tracerAileron(ctx, (rgb) => melange(rgb, eau, 0));
    ctx.restore();
  }
}
