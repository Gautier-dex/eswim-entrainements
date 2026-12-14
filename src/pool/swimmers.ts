// Lignes d'eau, nageurs vus du dessus et écume, dessinés en canvas 2D au-dessus de l'eau.
// Chaque nageur fait des longueurs, nage du côté droit de sa ligne (on « tourne » dans la ligne),
// fait un virage au mur puis une coulée sous l'eau avant de reprendre sa nage.

type Nage = "crawl" | "dos" | "brasse";
type Etat = "nage" | "virage" | "coulee";

interface Nageur {
  lane: number;
  dir: 1 | -1;
  x: number;
  y: number;
  heading: number; // angle de la tête (0 = vers la droite)
  nage: Nage;
  vitesse: number; // px/s en nage
  cadence: number; // cycles par seconde
  phase: number; // 0..1
  etat: Etat;
  etatT: number;
  couleeReste: number;
  yDepart: number;
  yCible: number;
  bonnet: string;
  peau: string;
  maillot: string;
  unePiece: boolean;
  respiration: number; // nombre de cycles avant la prochaine respiration
}

interface Ecume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vie: number;
  max: number;
}

export interface Geometrie {
  width: number;
  height: number;
  laneH: number;
  top: number;
  wall: number;
  lanes: number;
}

const BONNETS = ["#e63946", "#ffd23f", "#1d4ed8", "#ffffff", "#141b2d", "#f97316", "#16a34a", "#db2777", "#7c3aed"];
const PEAUX = ["#efc09b", "#d79a6e", "#b27650", "#8a573a", "#f3cdb0", "#6e4630"];
const MAILLOTS = ["#0f1c33", "#1e3a8a", "#7f1d1d", "#14243a", "#134e4a", "#3b0764"];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

export class Bassin {
  private ctx: CanvasRenderingContext2D;
  private g!: Geometrie;
  private nageurs: Nageur[] = [];
  private ecume: Ecume[] = [];
  private S = 80; // longueur d'un nageur en px
  private flotteurs: Record<string, HTMLCanvasElement> = {};
  private dpr = 1;
  private peau = "#e6b896";

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  resize(g: Geometrie, dpr: number, garderNageurs: boolean) {
    this.g = g;
    this.dpr = dpr;
    this.canvas.width = Math.round(g.width * dpr);
    this.canvas.height = Math.round(g.height * dpr);
    const poolW = g.width - 2 * g.wall;
    this.S = Math.max(40, Math.min(104, poolW * 0.07, g.laneH * 0.8));
    this.preparerFlotteurs();
    if (!garderNageurs) this.peupler();
  }

  /** Positions des nageurs (outil de mise au point). */
  positions() {
    return this.nageurs.map((n) => ({ x: n.x, y: n.y, nage: n.nage, etat: n.etat }));
  }

  // ---------- Population ----------

  private peupler() {
    const { lanes, width, wall } = this.g;
    this.nageurs = [];
    this.ecume = [];
    const poolW = width - 2 * wall;
    for (let k = 0; k < lanes; k++) {
      const r = Math.random();
      const n = r < 0.22 ? 0 : r < 0.75 ? 1 : 2;
      const nage: Nage = Math.random() < 0.6 ? "crawl" : Math.random() < 0.5 ? "dos" : "brasse";
      const duree =
        nage === "crawl" ? rand(13, 19) : nage === "dos" ? rand(16, 21) : rand(20, 26); // secondes par longueur
      const vitesse = poolW / duree;
      const depart = Math.random();
      for (let i = 0; i < n; i++) {
        // deux nageurs : même nage et même allure, une demi-longueur d'écart
        const pos = (depart + i * 0.5) % 1;
        const dir: 1 | -1 = pos < 0.5 ? 1 : -1;
        const u = pos < 0.5 ? pos * 2 : (pos - 0.5) * 2;
        const marge = this.S * 0.4;
        const x = dir === 1 ? wall + marge + u * (poolW - 2 * marge) : width - wall - marge - u * (poolW - 2 * marge);
        const y = this.yCote(k, dir);
        this.nageurs.push({
          lane: k,
          dir,
          x,
          y,
          heading: dir === 1 ? 0 : Math.PI,
          nage,
          vitesse,
          cadence: nage === "crawl" ? rand(0.75, 0.95) : nage === "dos" ? rand(0.6, 0.75) : rand(0.6, 0.72),
          phase: Math.random(),
          etat: "nage",
          etatT: 0,
          couleeReste: 0,
          yDepart: y,
          yCible: y,
          bonnet: pick(BONNETS),
          peau: pick(PEAUX),
          maillot: pick(MAILLOTS),
          unePiece: Math.random() < 0.45,
          respiration: Math.floor(rand(1, 3)),
        });
      }
    }
  }

  /** On nage à droite de la ligne : vers la droite de l'écran = moitié basse. */
  private yCote(lane: number, dir: 1 | -1) {
    const { top, laneH } = this.g;
    const centre = top + (lane + 0.5) * laneH;
    return centre + dir * laneH * 0.2;
  }

  // ---------- Simulation ----------

  update(dt: number) {
    dt = Math.min(dt, 0.05);
    const { width, wall } = this.g;
    const poolW = width - 2 * wall;
    for (const n of this.nageurs) {
      const avant = n.phase;
      n.phase = (n.phase + dt * n.cadence) % 1;
      const finCycle = n.phase < avant;

      if (n.etat === "nage") {
        let v = n.vitesse;
        if (n.nage === "brasse") v *= this.profilBrasse(n.phase);
        n.x += n.dir * v * dt;
        if (finCycle) n.respiration--;
        if (n.respiration < 0) n.respiration = Math.floor(rand(1, 3));
        this.ecumeNage(n, dt, avant);
        const tete = n.x + n.dir * this.S * 0.42;
        if ((n.dir === 1 && tete >= width - wall - 2) || (n.dir === -1 && tete <= wall + 2)) {
          n.etat = "virage";
          n.etatT = 0;
          n.yDepart = n.y;
          n.yCible = this.yCote(n.lane, (n.dir * -1) as 1 | -1);
          this.gerbe(n.x + n.dir * this.S * 0.4, n.y, 10, 1.4);
        }
      } else if (n.etat === "virage") {
        const duree = n.nage === "brasse" ? 0.55 : 0.75;
        n.etatT += dt / duree;
        const e = Math.min(1, n.etatT);
        const s = e * e * (3 - 2 * e);
        const h0 = n.dir === 1 ? 0 : Math.PI;
        n.heading = h0 + Math.PI * s * (n.dir === 1 ? 1 : -1);
        n.y = n.yDepart + (n.yCible - n.yDepart) * s;
        if (e >= 1) {
          n.dir = (n.dir * -1) as 1 | -1;
          n.heading = n.dir === 1 ? 0 : Math.PI;
          n.etat = "coulee";
          n.couleeReste = poolW * rand(0.12, 0.18);
          this.gerbe(n.x - n.dir * this.S * 0.2, n.y, 6, 0.9);
        }
      } else {
        const v = n.vitesse * 1.35;
        n.x += n.dir * v * dt;
        n.couleeReste -= v * dt;
        if (Math.random() < 0.25) this.bulle(n.x - n.dir * this.S * 0.5, n.y);
        if (n.couleeReste <= 0) {
          n.etat = "nage";
          n.phase = n.nage === "brasse" ? 0 : 0.5;
          this.gerbe(n.x + n.dir * this.S * 0.35, n.y, 8, 1.1);
        }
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
  }

  private profilBrasse(u: number) {
    // poussée après le ciseau de jambes, petite relance pendant les bras
    const ciseau = Math.exp(-Math.pow((u - 0.68) / 0.12, 2));
    const bras = Math.exp(-Math.pow((u - 0.2) / 0.1, 2));
    return 0.45 + 1.05 * ciseau + 0.45 * bras;
  }

  private ecumeNage(n: Nageur, dt: number, avant: number) {
    const S = this.S;
    const cos = Math.cos(n.heading), sin = Math.sin(n.heading);
    const monde = (lx: number, ly: number) => ({ x: n.x + lx * cos - ly * sin, y: n.y + lx * sin + ly * cos });
    if (n.nage !== "brasse") {
      // battements de jambes : mousse continue aux pieds
      const k = Math.random() < dt * 40 ? 1 : 0;
      for (let i = 0; i < k; i++) {
        const p = monde(-S * 0.62, rand(-0.06, 0.06) * S);
        this.ecume.push({ x: p.x, y: p.y, vx: -n.dir * rand(4, 14), vy: rand(-10, 10), r: rand(1.2, 2.6) * (S / 80), vie: 0, max: rand(0.6, 1.3) });
      }
      // entrée de la main dans l'eau
      for (const decal of [0, 0.5]) {
        const a = (avant + decal) % 1, b = (n.phase + decal) % 1;
        if (b < a) {
          const cote = decal === 0 ? 1 : -1;
          const p = monde(S * (n.nage === "dos" ? 0.62 : 0.56), cote * S * 0.12);
          this.gerbe(p.x, p.y, 5, 0.7);
        }
      }
    } else if (avant < 0.6 && n.phase >= 0.6) {
      const p = monde(-S * 0.55, 0);
      this.gerbe(p.x, p.y, 7, 0.8);
    }
    // vague d'étrave devant la tête
    if (Math.random() < dt * 14) {
      const p = monde(S * 0.5, rand(-0.12, 0.12) * S);
      this.ecume.push({ x: p.x, y: p.y, vx: rand(-6, 6), vy: rand(-12, 12), r: rand(1, 2) * (S / 80), vie: 0, max: rand(0.4, 0.8) });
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

  draw(t: number) {
    const { ctx, g } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, g.width, g.height);

    this.dessinerMurs();
    // ombres des nageurs sur le fond (sous les lignes d'eau)
    for (const n of this.nageurs) this.ombre(n);
    this.dessinerLignes(t);
    this.dessinerEcume();
    for (const n of this.nageurs) this.dessinerNageur(n);
  }

  private dessinerMurs() {
    const { ctx, g } = this;
    for (const x of [0, g.width - g.wall]) {
      const grad = ctx.createLinearGradient(x, 0, x + g.wall, 0);
      const versBassin = x === 0;
      grad.addColorStop(0, versBassin ? "#f4f8f8" : "#9cc6cf");
      grad.addColorStop(1, versBassin ? "#9cc6cf" : "#f4f8f8");
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, g.wall, g.height);
    }
  }

  private preparerFlotteurs() {
    const h = Math.max(7, Math.min(12, this.g.laneH * 0.085));
    const w = Math.max(6, Math.min(11, this.g.laneH * 0.075));
    const couleurs: Record<string, [string, string]> = {
      rouge: ["#ff6b6b", "#b3202c"],
      bleu: ["#4f8df7", "#123f9c"],
      blanc: ["#ffffff", "#b9c9d3"],
    };
    for (const [nom, [clair, fonce]] of Object.entries(couleurs)) {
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
      this.flotteurs[nom] = c;
    }
  }

  private dessinerLignes(t: number) {
    const { ctx, g } = this;
    const fl = this.flotteurs.blanc;
    const w = fl.width / this.dpr, h = fl.height / this.dpr;
    const pas = w + 1.5;
    const poolW = g.width - 2 * g.wall;
    const zoneRouge = poolW * 0.2;
    for (let k = 0; k <= g.lanes; k++) {
      const y0 = g.top + k * g.laneH;
      if (y0 < -h || y0 > g.height + h) continue;
      // ombre de la ligne sur le fond
      const ys = y0 + h * 1.1;
      const ombre = ctx.createLinearGradient(0, ys - h, 0, ys + h);
      ombre.addColorStop(0, "rgba(6, 48, 73, 0)");
      ombre.addColorStop(0.5, "rgba(6, 48, 73, 0.1)");
      ombre.addColorStop(1, "rgba(6, 48, 73, 0)");
      ctx.fillStyle = ombre;
      ctx.fillRect(g.wall, ys - h, g.width - 2 * g.wall, 2 * h);
      // câble
      ctx.strokeStyle = "rgba(20, 40, 60, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(g.wall, y0);
      ctx.lineTo(g.width - g.wall, y0);
      ctx.stroke();
      let i = 0;
      for (let x = g.wall + 2; x < g.width - g.wall - w; x += pas, i++) {
        const dist = Math.min(x - g.wall, g.width - g.wall - x);
        const nom = dist < zoneRouge ? "rouge" : (i >> 1) % 2 ? "blanc" : "bleu";
        const dy = Math.sin(x * 0.045 + t * 1.7 + k * 1.3) * 1.1;
        ctx.drawImage(this.flotteurs[nom], x, y0 - h / 2 + dy, w, h);
      }
    }
  }

  private dessinerEcume() {
    const { ctx } = this;
    ctx.fillStyle = "#ffffff";
    for (const p of this.ecume) {
      const a = 1 - p.vie / p.max;
      ctx.globalAlpha = a * a * 0.75;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private ombre(n: Nageur) {
    const { ctx } = this;
    const S = this.S;
    const sous = n.etat !== "nage";
    ctx.save();
    ctx.translate(n.x + S * (sous ? 0.03 : 0.07), n.y + S * (sous ? 0.05 : 0.11));
    ctx.rotate(n.heading);
    ctx.fillStyle = sous ? "rgba(6, 48, 73, 0.08)" : "rgba(6, 48, 73, 0.11)";
    this.cheminCorps(1);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-S * 0.42, 0, S * 0.22, S * 0.07, 0, 0, TAU);
    ctx.ellipse(S * 0.36, 0, S * 0.085, S * 0.085, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private dessinerNageur(n: Nageur) {
    const { ctx } = this;
    const S = this.S;
    this.peau = n.peau;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.rotate(n.heading);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (n.etat === "virage") {
      // sous l'eau, regroupé
      ctx.globalAlpha = 0.5;
      ctx.scale(0.78, 1);
      this.corps(n, 0, 1);
      this.jambes(n, S * 0.05, S * 0.05, S * 0.05, S * 0.05);
      ctx.restore();
      return;
    }
    if (n.etat === "coulee") {
      // coulée : bras tendus en flèche, ondulation
      ctx.globalAlpha = 0.55;
      const ond = Math.sin(performance.now() / 120) * 0.02 * S;
      this.jambes(n, ond, ond, ond, ond);
      this.corps(n, 0, 1);
      this.bras(S * 0.22, S * 0.1, S * 0.66, S * 0.025, false, 0.9);
      this.bras(S * 0.22, -S * 0.1, S * 0.66, -S * 0.025, false, 0.9);
      this.tete(n, 0, false);
      ctx.restore();
      return;
    }

    if (n.nage === "brasse") this.brasse(n);
    else this.alterne(n);
    ctx.restore();
  }

  /** Crawl et dos : bras alternés. */
  private alterne(n: Nageur) {
    const S = this.S;
    const dos = n.nage === "dos";
    const L = S * 0.4;
    const sx = S * 0.22;
    const kick = Math.sin(n.phase * TAU * 3) * S * 0.018;
    const roll = Math.cos(n.phase * TAU);

    const brasInfos = [0, 0.5].map((decal) => {
      const cote = decal === 0 ? 1 : -1;
      const u = (n.phase + decal) % 1;
      const sy = cote * S * 0.12;
      if (u < 0.55) {
        const a = (u / 0.55) * Math.PI;
        return { cote, sy, tx: sx + L * Math.cos(a), ty: cote * (S * 0.12 + S * (dos ? 0.1 : 0.04) * Math.sin(a)), dessus: false, coude: 0 };
      }
      const v = (u - 0.55) / 0.45;
      const tx = sx - L * Math.cos(Math.PI * v);
      const ty = dos ? sy : cote * (S * 0.12 + S * 0.2 * Math.sin(Math.PI * v));
      return { cote, sy, tx, ty, dessus: true, coude: dos ? 0 : cote * S * 0.1 * Math.sin(Math.PI * v) };
    });

    // bras sous l'eau d'abord (vus à travers l'eau), puis jambes, corps, tête, bras au-dessus de l'eau
    for (const b of brasInfos) if (!b.dessus) this.bras(sx, b.sy, b.tx, b.ty, false, 0.55);
    this.jambes(n, kick, -kick, kick * 0.6, -kick * 0.6);
    this.corps(n, roll, 0.8 + 0.2 * Math.abs(roll));
    const respire = !dos && n.respiration === 0 && n.phase > 0.35 && n.phase < 0.75;
    this.tete(n, respire ? S * 0.025 : 0, dos);
    for (const b of brasInfos) if (b.dessus) this.brasDessus(sx, b.sy, b.tx, b.ty, b.coude);
  }

  private brasse(n: Nageur) {
    const S = this.S;
    const u = n.phase;
    const L = S * 0.42;
    const sx = S * 0.22;
    let hx: number, hy: number;
    if (u < 0.3) {
      const w = u / 0.3;
      hx = sx + L * (1 - 0.85 * w);
      hy = S * (0.03 + 0.3 * Math.sin(Math.PI * w));
    } else if (u < 0.5) {
      const w = (u - 0.3) / 0.2;
      hx = sx + L * (0.15 + 0.85 * w);
      hy = S * 0.04;
    } else {
      hx = sx + L;
      hy = S * 0.03;
    }
    // jambes : ramené puis ciseau
    let fx = -S * 0.62, fy = S * 0.045;
    if (u >= 0.35 && u < 0.55) {
      const w = (u - 0.35) / 0.2;
      fx = -S * (0.62 - 0.2 * w);
      fy = S * (0.045 + 0.17 * w);
    } else if (u >= 0.55 && u < 0.72) {
      const w = (u - 0.55) / 0.17;
      fx = -S * (0.42 + 0.22 * w);
      fy = S * (0.215 - 0.17 * w);
    }
    this.bras(sx, S * 0.12, hx, hy, false, 0.6);
    this.bras(sx, -S * 0.12, hx, -hy, false, 0.6);
    this.jambesPos(n, fx, fy);
    this.corps(n, 0, 1);
    const leve = u > 0.12 && u < 0.45;
    this.tete(n, 0, false, leve ? 1.08 : 1, leve ? 1 : 0.8);
  }

  /** Silhouette du buste vue de dessus : épaules larges, taille plus fine, bassin arrondi. */
  private cheminCorps(largeur: number) {
    const { ctx } = this;
    const S = this.S;
    const sw = S * 0.14 * largeur, ww = S * 0.085, hw = S * 0.095;
    ctx.beginPath();
    ctx.moveTo(S * 0.3, 0);
    for (const k of [-1, 1]) {
      if (k === 1) ctx.moveTo(S * 0.3, 0);
      ctx.bezierCurveTo(S * 0.3, k * sw * 0.55, S * 0.27, k * sw, S * 0.2, k * sw);
      ctx.bezierCurveTo(S * 0.1, k * sw, S * 0.03, k * ww, -S * 0.05, k * ww);
      ctx.bezierCurveTo(-S * 0.12, k * ww, -S * 0.19, k * hw, -S * 0.23, k * hw * 0.75);
      ctx.bezierCurveTo(-S * 0.265, k * hw * 0.4, -S * 0.265, 0, -S * 0.265, 0);
    }
    ctx.closePath();
  }

  private corps(n: Nageur, _roll: number, largeur: number) {
    const { ctx } = this;
    const S = this.S;
    ctx.fillStyle = n.peau;
    this.cheminCorps(largeur);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // maillot : short de bain ou maillot une pièce
    ctx.fillStyle = n.maillot;
    if (n.unePiece) ctx.fillRect(-S * 0.3, -S * 0.2, S * 0.47, S * 0.4);
    else ctx.fillRect(-S * 0.3, -S * 0.2, S * 0.235, S * 0.4);
    // colonne vertébrale et omoplates : un léger relief (de dos seulement)
    if (n.nage === "dos" && n.etat === "nage") {
      ctx.restore();
      return;
    }
    ctx.strokeStyle = "rgba(60, 25, 10, 0.14)";
    ctx.lineWidth = S * 0.018;
    ctx.beginPath();
    ctx.moveTo(S * 0.24, 0);
    ctx.lineTo(-S * 0.04, 0);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(S * 0.16, k * S * 0.07 * largeur, S * 0.06, S * 0.035, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private jambes(n: Nageur, d1: number, d2: number, k1: number, k2: number) {
    const S = this.S;
    this.membre(n.peau, -S * 0.2, S * 0.048, -S * 0.4, S * 0.045 + k1, S * 0.08);
    this.membre(n.peau, -S * 0.2, -S * 0.048, -S * 0.4, -S * 0.045 + k2, S * 0.08);
    this.membre(n.peau, -S * 0.4, S * 0.045 + k1, -S * 0.6, S * 0.04 + d1, S * 0.055);
    this.membre(n.peau, -S * 0.4, -S * 0.045 + k2, -S * 0.6, -S * 0.04 + d2, S * 0.055);
    // pieds en extension
    this.membre(n.peau, -S * 0.6, S * 0.04 + d1, -S * 0.67, S * 0.038 + d1, S * 0.045);
    this.membre(n.peau, -S * 0.6, -S * 0.04 + d2, -S * 0.67, -S * 0.038 + d2, S * 0.045);
  }

  private jambesPos(n: Nageur, fx: number, fy: number) {
    const S = this.S;
    const gx = (-S * 0.14 + fx) / 2 + S * 0.05, gy = fy + S * 0.06;
    for (const s of [1, -1]) {
      this.membre(n.peau, -S * 0.2, s * S * 0.048, gx, s * gy, S * 0.08);
      this.membre(n.peau, gx, s * gy, fx, s * fy, S * 0.055);
    }
  }

  private membre(couleur: string, x1: number, y1: number, x2: number, y2: number, w: number) {
    const { ctx } = this;
    ctx.strokeStyle = couleur;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  private bras(sx: number, sy: number, tx: number, ty: number, _dessus: boolean, alpha: number) {
    const { ctx } = this;
    const S = this.S;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * alpha;
    this.membre(this.peau, sx, sy, tx, ty, S * 0.055);
    ctx.globalAlpha = a;
  }

  private brasDessus(sx: number, sy: number, tx: number, ty: number, coude: number) {
    const { ctx } = this;
    const S = this.S;
    const ex = (sx + tx) / 2, ey = (sy + ty) / 2 + coude;
    // ombre du bras hors de l'eau
    ctx.strokeStyle = "rgba(6, 48, 73, 0.18)";
    ctx.lineWidth = S * 0.06;
    ctx.beginPath();
    ctx.moveTo(sx + S * 0.08, sy + S * 0.14);
    ctx.lineTo(ex + S * 0.1, ey + S * 0.18);
    ctx.lineTo(tx + S * 0.12, ty + S * 0.2);
    ctx.stroke();
    ctx.strokeStyle = this.peau;
    ctx.lineWidth = S * 0.06;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    // gouttes qui tombent de la main
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(tx, ty, S * 0.03, 0, TAU);
    ctx.fill();
  }

  private tete(n: Nageur, dy: number, dos: boolean, echelle = 1, alpha = 1) {
    const { ctx } = this;
    const S = this.S;
    const r = S * 0.08 * echelle;
    const x = S * 0.36;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * alpha;
    if (dos) {
      // sur le dos : on voit le visage, le bonnet couvre le haut du crâne
      ctx.fillStyle = n.peau;
      ctx.beginPath();
      ctx.arc(x, dy, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = n.bonnet;
      ctx.beginPath();
      ctx.arc(x, dy, r, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
    } else {
      ctx.fillStyle = n.bonnet;
      ctx.beginPath();
      ctx.ellipse(x, dy, r * 1.08, r, 0, 0, TAU);
      ctx.fill();
      if (dy !== 0) {
        // respiration : le visage sort de l'eau sur le côté
        ctx.fillStyle = n.peau;
        ctx.beginPath();
        ctx.arc(x - r * 0.1, dy + Math.sign(dy) * r * 0.55, r * 0.55, 0, TAU);
        ctx.fill();
      }
    }
    // reflet sur le bonnet
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.ellipse(x + r * 0.2, dy - r * 0.35, r * 0.4, r * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = a;
  }
}
