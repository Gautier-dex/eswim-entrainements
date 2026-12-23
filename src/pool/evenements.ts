// Le chef d'orchestre de la piscine : il décide qui vient, et quand.
//
//   - Les vedettes, toutes les 3 à 5 minutes : un champion olympique qui fait quelques longueurs (parfois avec son
//     entraîneur au bord), une finale entre trois champions, ou un entraîneur seul qui s'en prend aux nageurs du club.
//   - Les créneaux (creneaux.ts) : une ligne d'eau réservée à un groupe et à son coach. Le plus souvent l'entraînement
//     d'ESWIM ; parfois l'école de natation, l'aquagym, un club invité, ou un relais. Une fois sur deux, il y en a un
//     déjà lancé quand on ouvre la page.
//   - Les surprises, entre deux : un visiteur de la saison (passages.ts).
//
// Une première vedette passe peu après l'ouverture de la page, pour que même une visite courte voie quelque chose.
// Le bassin (swimmers.ts) fait nager les champions ; ici on les invite, on leur met une étiquette comme à la télé,
// et on fait parler les entraîneurs. Rien ne tourne avec l'horloge : tout s'arrête quand le fond est figé.

import { CHAMPIONS, Etiquette, etincelle, type Champion } from "./champions";
import { CRENEAUX, placerCreneau, type Creneau, type HoteCreneau, type SorteCreneau } from "./creneaux";
import { Entraineur, type IdEntraineur } from "./entraineurs";
import { PASSAGES, Passage, type SortePassage } from "./passages";
import { PHRASES, type Moment, type Phrase } from "./phrases";
import { xEau, yLigne, type Cote } from "./plage";
import type { Saison } from "./saison";
import { TAU, clamp, clamp01, lisse, pick, rand, type Corps } from "./scene";
import type { Course, Nageur } from "./swimmers";

export interface OptionsEvenements {
  /** Tout arrive beaucoup plus souvent (pour le montrer). */
  souvent?: boolean;
  /** L'eau se voit-elle là, entre les cartes ? */
  visible?: (x: number, y: number) => boolean;
  /** À lancer dès l'ouverture : « champion », « marchand », « finale », « lucas », « traineau »… */
  premier?: string | null;
}

/** Ce que le bassin prête au chef d'orchestre. */
export interface Hote extends HoteCreneau {
  inviter(c: Champion, lane: number, cote: Cote, course: Course | null): Nageur;
  placesLibres(cote: Cote): { lane: number; monde: number }[];
  gerbe(x: number, y: number, n: number, force: number): void;
}

/** Un champion en visite, et son étiquette qui le suit. */
interface Visite {
  n: Nageur;
  etiquette: Etiquette;
  x: number;
  y: number;
  alpha: number;
  place: number; // où est l'étiquette par rapport à lui (voir placer)
  regard: number; // s avant de revoir si elle est bien placée
  vu: boolean; // déjà posée une première fois
  plonge: boolean;
  fini: boolean;
}

/** Un entraîneur au bord, et ce qu'il a encore à dire. */
interface Coach {
  e: Entraineur;
  suit: Visite | null;
  reste: number; // phrases qu'il dira encore
  silence: number; // s avant la prochaine
  dites: Set<Phrase>;
  deplace: number; // s avant de changer de place
  muet: number; // combien de fois il a dû se taire
}

interface Paillette {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number;
  max: number;
  r: number;
}

const estCreneau = (nom: string | null): nom is SorteCreneau => (CRENEAUX as readonly (string | null)[]).includes(nom);
const estPassage = (nom: string): nom is SortePassage => Object.values(PASSAGES).some((l) => (l as string[]).includes(nom));
const trouverChampion = (nom: string) => CHAMPIONS.find((x) => x.id === nom) ?? CHAMPIONS.find((x) => x.id.endsWith(`-${nom}`));
/** Un nom inconnu dans l'adresse est ignoré : sinon on le redemanderait sans fin, et plus aucune vedette ne viendrait. */
const connu = (nom: string) =>
  ["champion", "finale", "lucas", "bowman", "eswim"].includes(nom) || estCreneau(nom) || estPassage(nom) || !!trouverChampion(nom);

const BULLE_MIN = 105, BULLE_MAX = 250; // px, largeur de la bulle d'un entraîneur
const RANGS = ["#ffd23f", "#dfe7ec", "#e09a5b"]; // or, argent, bronze

export class Evenements {
  private options: OptionsEvenements | null = null;
  private visites: Visite[] = [];
  private coachs: Coach[] = [];
  private passage: Passage | null = null;
  private paillettes: Paillette[] = [];
  private eclat: HTMLCanvasElement | null = null;
  private vedette = 20; // s avant la prochaine vedette
  private surprise = 70; // s avant la prochaine surprise
  private recents: string[] = []; // ceux qu'on vient de voir, pour varier
  private premier: string | null = null;
  private dernier: string | null = null; // la vedette en cours
  private creneau: Creneau | null = null;
  private attenteCreneau = 50; // s avant la prochaine ligne réservée
  private voulu: SorteCreneau | null = null; // celui qu'on attend
  private essais = 0; // combien de fois on l'a demandé en vain
  private ouverture = false; // la page vient de s'ouvrir : l'entraînement est peut-être déjà lancé

  constructor(private saison: Saison, private h: Hote) {}

  regler(options: OptionsEvenements | null) {
    this.options = options;
    if (!options) return;
    this.premier = options.premier && connu(options.premier) ? options.premier : null;
    if (estCreneau(this.premier)) {
      this.voulu = this.premier;
      this.premier = null;
    }
    this.ouverture = !this.premier && !this.voulu && !options.souvent && Math.random() < 0.5;
    this.attenteCreneau = this.voulu ? 1 : options.souvent ? 5 : rand(35, 65);
    this.vedette = this.premier ? 1 : options.souvent ? 2 : rand(12, 25);
    this.surprise = options.souvent ? 14 : rand(55, 90);
  }

  preparer(nouveau: boolean) {
    const s = this.h.scene();
    this.eclat = etincelle(s.dpr);
    if (nouveau) {
      // la piscine a changé de forme : tout le monde repart de zéro, et celui qu'on attendait revient
      if (this.occupe() && this.dernier) {
        this.premier = this.dernier;
        this.vedette = 2;
      }
      if (this.creneau) {
        this.voulu = this.creneau.sorte;
        this.attenteCreneau = 1.5;
      }
      this.creneau = null;
      this.visites = [];
      this.coachs = [];
      this.passage = null;
      this.paillettes = [];
      return;
    }
    for (const v of this.visites) v.etiquette.adapter(s);
    for (const c of this.coachs) c.e.adapter(s);
    this.passage?.adapter(s);
    this.creneau?.adapter(s);
  }

  // ---------- Qui vient ----------

  /** Lance un événement par son nom ; faux si ce n'est pas possible maintenant. */
  lancer(nom: string): boolean {
    const ok = this.essayer(nom);
    if (ok && this.occupe()) this.dernier = nom;
    return ok;
  }

  private essayer(nom: string): boolean {
    if (estCreneau(nom)) return this.ouvrirCreneau(nom, false);
    if (nom === "champion") return this.inviterChampion(this.tirerChampion());
    if (nom === "finale") return this.finale();
    if (nom === "lucas" || nom === "bowman" || nom === "eswim") return this.inviterEntraineur(nom, null, null, 5);
    const c = trouverChampion(nom);
    if (c) return this.inviterChampion(c);
    if (this.passage || !estPassage(nom)) return false;
    this.passage = new Passage(nom, this.h.scene());
    return true;
  }

  private occupe() {
    return this.visites.length > 0 || this.coachs.length > 0;
  }

  /** Une ligne est réservée, du côté du bassin où il ne se passe rien d'autre. */
  private ouvrirCreneau(sorte: SorteCreneau, vite: boolean): boolean {
    if (this.creneau) return false;
    const cotes = ([-1, 1] as Cote[]).filter((c) => !this.coachs.some((x) => x.e.cote === c) && !this.visites.some((v) => v.n.cote === c));
    const c = placerCreneau(sorte, this.h, { voit: (x, y) => this.voit(x, y), lisible: (cote, y) => this.lisible(cote, y) }, cotes, vite, this.recents);
    if (!c) return false;
    this.creneau = c;
    for (const e of c.equipes) if (e.club.id !== "eswim") this.recents.push(e.club.id);
    return true;
  }

  private tirerCreneau(): SorteCreneau {
    const r = Math.random();
    return r < 0.5 ? "club" : r < 0.64 ? "ecole" : r < 0.78 ? "aquagym" : r < 0.88 ? "invites" : "relais";
  }

  /** Les vedettes vont de l'autre côté du bassin quand une ligne est réservée. */
  private tirerCote(): Cote {
    if (this.creneau) return -this.creneau.cote as Cote;
    return Math.random() < 0.5 ? -1 : 1;
  }

  private lancerVedette() {
    const r = Math.random();
    if (r < 0.55) return this.lancer("champion");
    if (r < 0.7) return this.finale() || this.lancer("champion");
    return this.lancer(r < 0.88 ? "lucas" : "eswim");
  }

  private lancerSurprise() {
    const saison = PASSAGES[this.saison] ?? [];
    return saison.length > 0 && this.lancer(this.varier(saison));
  }

  /** Tire au hasard, en évitant ce qu'on vient de voir. */
  private varier<T extends string>(liste: readonly T[]): T {
    const neufs = liste.filter((x) => !this.recents.includes(x));
    const x = pick(neufs.length ? neufs : liste);
    this.recents.push(x);
    if (this.recents.length > 7) this.recents.shift();
    return x;
  }

  private tirerChampion(parmi: readonly Champion[] = CHAMPIONS) {
    const id = this.varier(parmi.map((c) => c.id));
    return parmi.find((c) => c.id === id)!;
  }

  private voit(x: number, y: number) {
    return this.options?.visible?.(x, y) ?? true;
  }

  /** Les lignes où l'on verra le mieux passer un champion, les meilleures d'abord. */
  private lignesVisibles(cote: Cote): number[] {
    const { g } = this.h.scene();
    const notes: [number, number][] = [];
    for (const { lane, monde } of this.h.placesLibres(cote)) {
      if (monde > 2) continue;
      let vus = 0;
      for (const dy of [-0.2, 0.2]) {
        for (let i = 0; i < 9; i++) {
          if (this.voit(g.wall + ((i + 0.5) / 9) * (g.width - 2 * g.wall), yLigne(g, lane) + dy * g.laneH)) vus++;
        }
      }
      notes.push([lane, vus + Math.random()]);
    }
    return notes.sort((a, b) => b[1] - a[1]).map((n) => n[0]);
  }

  private accueillir(c: Champion, lane: number, cote: Cote, course: Course | null): Visite {
    const n = this.h.inviter(c, lane, cote, course);
    const v: Visite = {
      n,
      etiquette: new Etiquette(c, this.h.scene()),
      x: 0,
      y: 0,
      alpha: 0,
      place: 0,
      regard: 0,
      vu: false,
      plonge: false,
      fini: false,
    };
    this.visites.push(v);
    return v;
  }

  private inviterChampion(c: Champion): boolean {
    const cote = this.tirerCote();
    const lignes = this.lignesVisibles(cote);
    if (!lignes.length) return false;
    // parmi les meilleures ; sur un téléphone, où l'on ne voit l'eau que par endroits, les deux premières
    const lane = pick(lignes.slice(0, this.h.scene().g.width < 700 ? 2 : Math.ceil(lignes.length / 2)));
    const v = this.accueillir(c, lane, cote, null);
    // son entraîneur vient souvent avec lui
    if (c.entraineur && Math.random() < 0.7) this.inviterEntraineur(c.entraineur, v, cote, 4);
    return true;
  }

  /** Trois champions de la même nage dans trois lignes voisines : ils partent ensemble, et l'on classe à l'arrivée. */
  private finale(): boolean {
    const cote = this.tirerCote();
    const libres = new Set(this.lignesVisibles(cote));
    const departs = [...libres].filter((k) => libres.has(k + 1) && libres.has(k + 2));
    if (!departs.length) return false;
    const nage = pick(["crawl", "papillon"] as const);
    const parmi = CHAMPIONS.filter((c) => c.nages[0] === nage);
    if (parmi.length < 3) return false;
    const k = pick(departs);
    const course: Course = { membres: [], arrives: 0 };
    const choisis: Champion[] = [];
    while (choisis.length < 3) {
      const c = this.tirerChampion(parmi.filter((x) => !choisis.includes(x)));
      choisis.push(c);
    }
    // sur une même distance et dans la même nage, à des allures proches : la course reste indécise
    const duree = choisis.reduce((s, c) => s + c.duree, 0) / 3;
    choisis.forEach((c, i) => {
      this.accueillir({ ...c, nages: [nage], longueurs: 2, duree: duree * rand(0.96, 1.05) }, k + i, cote, course);
    });
    this.inviterEntraineur("eswim", this.visites[this.visites.length - 2], cote, 4);
    return true;
  }

  private inviterEntraineur(id: IdEntraineur, suit: Visite | null, cote: Cote | null, phrases: number): boolean {
    if (this.coachs.some((c) => c.e.id === id) || (id === "eswim" && this.creneau?.coach?.id === "eswim")) return false;
    const s = this.h.scene(), g = s.g;
    const c = cote ?? this.tirerCote();
    const y = this.placeAuBord(c, suit ? yLigne(g, suit.n.lane) : rand(0.3, 0.7) * g.height);
    if (!this.lisible(c, y)) return false;
    const e = new Entraineur(id, s, c, y);
    this.coachs.push({ e, suit, reste: phrases, silence: rand(0.4, 1.2), dites: new Set(), deplace: rand(9, 14), muet: 0 });
    return true;
  }

  /**
   * Sa bulle se verrait-elle à cette hauteur ? Elle se resserre selon la place entre le bord de l'écran et les cartes ;
   * sur un téléphone, il n'y en a pas assez : il ne vient pas.
   */
  private lisible(cote: Cote, y: number) {
    const { g } = this.h.scene();
    // à plusieurs hauteurs : entre deux cartes, on croirait avoir toute la place
    const ys = [y - 110, y - 75, y - 40, y + 40, y + 75].filter((v) => v > 0.1 * g.height && v < g.height);
    let place = 0;
    while (place < BULLE_MAX + 10 && ys.every((v) => this.voit(cote < 0 ? place + 9 : g.width - place - 9, v))) place += 10;
    Entraineur.barre = window.innerWidth - document.documentElement.clientWidth;
    const largeur = place - 10 - (cote > 0 ? Entraineur.barre : 0);
    Entraineur.largeurBulle = clamp(largeur, BULLE_MIN, BULLE_MAX);
    return largeur >= BULLE_MIN;
  }

  /** Entre deux plots, à la hauteur d'une ligne d'eau, là où la bulle tiendra dans l'écran et où rien ne le cache. */
  private placeAuBord(cote: Cote, y: number) {
    const { g } = this.h.scene();
    const libres: number[] = [];
    for (let k = 0; k <= g.lanes; k++) {
      const yk = g.top + k * g.laneH;
      if (yk > g.height * 0.2 && yk < g.height * 0.86) libres.push(yk);
    }
    if (!libres.length) return g.height / 2;
    const clairs = libres.filter((yk) => !this.h.couvert(cote, yk));
    return (clairs.length ? clairs : libres).reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
  }

  // ---------- À chaque image ----------

  /** corps : tout ce qui remue l'eau ; on y ajoute les visiteurs. */
  update(dt: number, corps: Corps[]) {
    if (this.options) {
      const vite = !!this.options.souvent;
      if (!this.occupe()) {
        this.vedette -= dt;
        if (this.vedette <= 0) {
          const ok = this.premier ? this.lancer(this.premier) : this.lancerVedette();
          if (ok) this.premier = null;
          this.vedette = !ok ? 3 : vite ? rand(8, 14) : rand(180, 300);
        }
      }
      if (this.ouverture) {
        this.ouverture = false;
        this.ouvrirCreneau(Math.random() < 0.85 ? "club" : "invites", true);
      }
      if (!this.creneau) {
        this.attenteCreneau -= dt;
        if (this.attenteCreneau <= 0) {
          // l'aquagym, l'école et le relais demandent de la place : sinon, ce sera l'entraînement
          const sorte = this.voulu ?? this.tirerCreneau();
          const insister = this.voulu && this.essais++ < 5; // il attend que la place se libère, mais pas toute la journée
          const ok = this.ouvrirCreneau(sorte, false) || (!insister && this.ouvrirCreneau("club", false));
          if (ok) {
            this.voulu = null;
            this.essais = 0;
          }
          this.attenteCreneau = !ok ? 4 : vite ? rand(8, 14) : rand(100, 190); // compté une fois la ligne rendue
        }
      }
      if (!this.passage) {
        this.surprise -= dt;
        if (this.surprise <= 0) this.surprise = !this.lancerSurprise() ? 5 : vite ? rand(16, 24) : rand(110, 200);
      }
    }

    if (this.creneau) {
      this.creneau.update(dt);
      if (this.creneau.fini) this.creneau = null;
    }

    for (const v of this.visites) this.majVisite(v, dt);
    if (this.visites.some((v) => v.fini)) this.visites = this.visites.filter((v) => !v.fini);

    for (const c of this.coachs) this.majCoach(c, dt);
    if (this.coachs.some((c) => c.e.etat === "fini")) this.coachs = this.coachs.filter((c) => c.e.etat !== "fini");

    const p = this.passage;
    if (p) {
      p.update(dt);
      for (const [x, y, force] of p.gerbes()) this.h.gerbe(x, y, Math.round(4 + 7 * force), force);
      for (const c of p.corps()) corps.push(c);
      if (p.fini) this.passage = null;
    }

    for (const q of this.paillettes) {
      q.vie += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    if (this.paillettes.length) this.paillettes = this.paillettes.filter((q) => q.vie < q.max);
  }

  // ---------- Les champions ----------

  private majVisite(v: Visite, dt: number) {
    const n = v.n, { g, S } = this.h.scene();
    if (n.parti || !this.h.nageurs().includes(n)) {
      v.alpha -= dt * 3;
      if (v.alpha <= 0) v.fini = true;
      return;
    }
    const dehors = n.y < -0.2 * S || n.y > g.height + 0.2 * S;
    v.alpha = clamp01(v.alpha + (dehors ? -3 : 2.2) * dt);
    if (n.etat === "plongeon") v.plonge = true;

    // l'étiquette se place là où on la voit, sans cacher le nageur
    v.regard -= dt;
    if (v.regard <= 0) {
      v.regard = 0.3;
      // tant qu'on la voit bien où elle est, on ne cherche pas ailleurs
      let meilleure = v.place, note = this.vue(v, v.place);
      for (let i = 0; i < 4 && note < 6; i++) {
        const vus = i === v.place ? -1 : this.vue(v, i);
        if (vus > note + 0.5) [note, meilleure] = [vus, i];
      }
      v.place = meilleure;
    }
    const [x, y] = this.placer(v, v.place);
    const k = v.vu ? 1 - Math.exp(-9 * dt) : 1;
    v.x += (x - v.x) * k;
    v.y += (y - v.y) * k;
    v.vu = true;

    // un sillage de paillettes dorées
    if ((n.etat === "nage" || n.etat === "coulee") && this.paillettes.length < 140 && Math.random() < dt * 16) {
      this.paillettes.push({
        x: n.x - n.dir * rand(0.3, 0.75) * S,
        y: n.y + rand(-0.16, 0.16) * S,
        vx: -n.dir * rand(2, 10),
        vy: rand(-7, 7),
        vie: 0,
        max: rand(0.7, 1.5),
        r: rand(0.035, 0.075) * S,
      });
    }
  }

  /** Combien de points de l'étiquette (sur 6) se verraient à cette place. */
  private vue(v: Visite, i: number) {
    const [x, y] = this.placer(v, i), { w, h } = v.etiquette;
    let vus = 0;
    for (const a of [0.05, 0.5, 0.95]) for (const b of [0.1, 0.9]) if (this.voit(x + a * w, y + b * h)) vus++;
    // en finale, celle du voisin compte aussi : on ne se met pas dessus
    for (const o of this.visites) {
      if (o === v || !o.vu || o.alpha <= 0) continue;
      const [ox, oy] = this.placer(o, o.place);
      if (x < ox + o.etiquette.w + 4 && ox < x + w + 4 && y < oy + o.etiquette.h + 4 && oy < y + h + 4) vus -= 4;
    }
    return vus;
  }

  /** Coin haut gauche de l'étiquette : 0 dans l'autre moitié de la ligne, 1 dans son sillage, 2 et 3 au-dessus ou au-dessous. */
  private placer(v: Visite, i: number): [number, number] {
    const n = v.n, { g, S } = this.h.scene(), { w, h } = v.etiquette;
    let x = n.x - w / 2, y: number;
    if (n.etat === "marche" || n.etat === "plot") {
      // sur la plage : l'étiquette est sur l'eau, à côté de lui
      const e = xEau(g, n.cote);
      x = n.cote < 0 ? e + 0.2 * S : e - 0.2 * S - w;
      y = n.y - h / 2 + (i === 2 ? -0.5 * S : i === 3 ? 0.5 * S : 0);
    } else if (i === 0) y = n.y - n.dir * 0.45 * g.laneH - h / 2;
    else if (i === 1) {
      x = n.dir > 0 ? n.x - 0.95 * S - w : n.x + 0.95 * S;
      y = n.y - h / 2;
    } else y = i === 2 ? n.y - 0.36 * S - h : n.y + 0.36 * S;
    return [clamp(x, g.wall + 6, g.width - g.wall - w - 6), y];
  }

  // ---------- Les entraîneurs ----------

  private majCoach(c: Coach, dt: number) {
    const { g, S } = this.h.scene(), e = c.e;
    e.update(dt);
    if (e.etat !== "bord") return;

    const cible = this.nageurSuivi(c);
    e.regarder(cible ? { x: cible.x, y: cible.y } : null);

    const fini = c.reste <= 0 || (c.suit && c.suit.fini);
    if (fini) {
      if (!e.parle) {
        c.silence -= dt;
        if (c.silence <= 0) e.partir();
      }
      return;
    }

    // il fait quelques pas le long du bord
    c.deplace -= dt;
    if (c.deplace <= 0 && !e.parle) {
      c.deplace = rand(10, 16);
      e.aller(this.placeAuBord(e.cote, cible ? yLigne(g, cible.lane) : e.y + rand(-1.5, 1.5) * g.laneH));
    }

    if (e.parle) return;
    c.silence -= dt;
    if (c.silence > 0 || !cible) return;
    const n = cible;
    if (!this.lisible(e.cote, e.y)) {
      // une fenêtre ou une carte est passée devant : il attend qu'on puisse le lire, puis se lasse
      c.silence = 0.5;
      if (++c.muet > 40) c.reste = 0;
      return;
    }
    const moment: Moment = n.etat === "marche" || n.etat === "plot" ? "avant" : n.partant ? "apres" : "pendant";
    // il attend que son nageur soit près de lui pour lui parler
    if (moment === "pendant" && Math.abs(n.x - xEau(g, e.cote)) > 4.5 * S && c.silence > -4) return;
    const p = this.choisir(e.id, moment, c, n);
    if (!p) {
      c.reste = 0;
      return;
    }
    c.dites.add(p);
    c.reste--;
    const nom = n.champion ? n.champion.prenom : "";
    e.dire(p.texte.replace("{prenom}", nom), p.ton);
    c.silence = c.reste > 0 ? rand(3, 6) : rand(1.5, 3);
    // quand il crie, ça accélère
    if (p.ton === "crie") {
      for (const m of this.h.nageurs()) {
        if (m.etat === "nage" && Math.abs(m.x - e.x) < 5 * S && Math.abs(m.y - e.y) < 1.7 * g.laneH) m.booste = rand(2.5, 4);
      }
    }
  }

  /** Son champion ; sinon le nageur le plus proche de lui, dans l'eau. */
  private nageurSuivi(c: Coach): Nageur | null {
    if (c.suit) return c.suit.fini ? null : c.suit.n;
    let proche: Nageur | null = null, dMin = Infinity;
    for (const n of this.h.nageurs()) {
      if (n.etat !== "nage" && n.etat !== "coulee" && n.etat !== "culbute" && n.etat !== "touche") continue;
      const d = Math.hypot(n.x - c.e.x, 1.6 * (n.y - c.e.y));
      if (d < dMin) [dMin, proche] = [d, n];
    }
    return proche;
  }

  private choisir(id: IdEntraineur, moment: Moment, c: Coach, n: Nageur, sauf: readonly Phrase[] = []): Phrase | null {
    const convient = (p: Phrase) =>
      !c.dites.has(p) &&
      !sauf.includes(p) &&
      (!p.texte.includes("{prenom}") || !!n.champion) &&
      (!p.pour || (p.pour === "club" ? !n.champion : !!n.champion && (p.pour === "champion" || p.pour === n.champion.id)));
    const toutes = PHRASES[id].filter(convient);
    const bonnes = toutes.filter((p) => p.moment === moment);
    const sinon = toutes.filter((p) => !p.moment);
    const liste = bonnes.length && (moment !== "pendant" || Math.random() < 0.6 || !sinon.length) ? bonnes : sinon;
    // il ouvre toujours sur une vraie phrase à lui, s'il en a une : on ne le voit pas longtemps
    const vraies = c.dites.size ? [] : liste.filter((p) => p.texte.includes("«"));
    const p = vraies.length ? pick(vraies) : liste.length ? pick(liste) : null;
    // dans une bulle très étroite, une longue phrase ferait une colonne : il en dit une autre
    if (p && Entraineur.largeurBulle < 150 && !c.e.tient(p.texte.replace("{prenom}", n.champion?.prenom ?? ""), p.ton)) {
      return this.choisir(id, moment, c, n, [...sauf, p]);
    }
    return p;
  }

  // ---------- Dessin ----------

  /** Sur la plage, avant le voile de nuit. */
  dessinerPlage(ctx: CanvasRenderingContext2D, t: number) {
    this.passage?.dessinerPlage(ctx, t);
    this.creneau?.dessinerPlage(ctx);
    for (const c of this.coachs) c.e.dessiner(ctx);
  }

  /** À la surface de l'eau, avec les nageurs, avant le voile de nuit. */
  dessinerEau(ctx: CanvasRenderingContext2D, t: number) {
    this.passage?.dessinerEau(ctx, t);
  }

  /** Au-dessus de tout, après le voile de nuit : ce qui vole, les étiquettes, les bulles. */
  dessinerAir(ctx: CanvasRenderingContext2D, t: number, nuit: number) {
    if (this.eclat) {
      for (const q of this.paillettes) {
        const u = q.vie / q.max, r = q.r * (0.6 + 0.4 * Math.sin(q.vie * 14 + q.x)) * 2;
        ctx.globalAlpha = lisse(0, 0.15, u) * (1 - lisse(0.5, 1, u));
        ctx.drawImage(this.eclat, q.x - r, q.y - r, 2 * r, 2 * r);
      }
      ctx.globalAlpha = 1;
    }
    this.passage?.dessinerAir(ctx, t, nuit);
    this.creneau?.dessinerAir(ctx, nuit);
    for (const v of this.visites) {
      if (v.alpha <= 0) continue;
      v.etiquette.dessiner(ctx, v.x, v.y, v.alpha, nuit, t);
      if (v.n.rang > 0) this.dessinerRang(ctx, v);
    }
    for (const c of this.coachs) c.e.dessinerBulle(ctx, nuit);
  }

  /** La place à l'arrivée d'une finale, en pastille d'or, d'argent ou de bronze. */
  private dessinerRang(ctx: CanvasRenderingContext2D, v: Visite) {
    const r = v.etiquette.h * 0.56, x = v.n.cote < 0 ? v.x + v.etiquette.w + r + 3 : v.x - r - 3, y = v.y + v.etiquette.h / 2;
    ctx.globalAlpha = v.alpha;
    ctx.fillStyle = RANGS[v.n.rang - 1] ?? RANGS[2];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#063049";
    ctx.font = `700 ${(r * 1.35).toFixed(1)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(v.n.rang), x, y + r * 0.08);
    ctx.globalAlpha = 1;
  }
}
