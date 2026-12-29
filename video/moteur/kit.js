// Le kit : tout ce qu'une scène peut demander. Une scène ne parle qu'à lui, jamais à WebGL.
//   k.camera, k.lumiere            la caméra et l'ambiance
//   k.bassin, k.bulles, k.flotteurs   le décor
//   k.ordinateur, k.telephone, k.montre   les appareils, avec une prise à l'écran
//   k.plein                        une prise plein cadre
//   k.texte, k.aplat, k.logo       ce qui se lit
//   k.eclat, k.noir, k.trembler    les effets
// Le temps `t` d'une scène est en temps de la musique (4 temps par mesure). k.s(t) donne des secondes.
import * as M from "./maths.js";
import * as V from "./maillages.js";
import * as N from "./nuanceurs.js";

export const IPS = 60, BPM = 150, TEMPS = 60 / BPM; // un temps = 24 images, une mesure = 96
export const COULEURS = { nuit: "#062236", marine: "#063049", eau: "#7ddcec", clair: "#f2fbfe", bonnet: "#ffd23f", rouge: "#ff5a66", crawl: "#6ba6ff", dos: "#2fd0c0", brasse: "#ffae4a", pap: "#ff7ab8", encre: "#04263a" };
const AMBIANCES = {
  jour: { bas: "#04425e", mil: "#0f8fb0", haut: "#7fe3ee", nuit: 0, eclat: 1 },
  profond: { bas: "#021a2b", mil: "#075a78", haut: "#4fcbdd", nuit: 0, eclat: 0.95 },
  nuit: { bas: "#010c18", mil: "#052c46", haut: "#2a86a8", nuit: 1, eclat: 0.8 },
};
/** Dans un film debout, ce qui est écrit sous « haut » remplace le reste : k.titre([…], { x: 1210, y: 470, haut: { x: 80, y: 330 } }). */
const debout = (k, { haut, ...o }) => (k.vertical && haut ? { ...o, ...haut } : o);

export class Kit {
  constructor(toile, { largeur, hauteur, base = "/" }) {
    this.L = largeur; this.H = hauteur; this.base = base;
    // les mesures des textes, quelle que soit la taille du film : 1920 × 1080, ou 1080 × 1920 quand il est debout
    this.vertical = hauteur > largeur; this.cadre = this.vertical ? [1080, 1920] : [1920, 1080]; this.ech = hauteur / this.cadre[1];
    toile.width = largeur; toile.height = hauteur;
    const gl = (this.gl = toile.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }));
    if (!gl) throw new Error("WebGL 2 est nécessaire");
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("EXT_color_buffer_float est nécessaire");
    gl.getExtension("OES_texture_float_linear");
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.vide = gl.createVertexArray();
    this.prog = {
      bassin: this.programme(N.PLEIN_VS, N.BASSIN_FS), objet: this.programme(N.OBJET_VS, N.OBJET_FS), carte: this.programme(N.CARTE_VS, N.CARTE_FS), aplat: this.programme(N.CARTE_VS, N.APLAT_FS),
      prise: this.programme(N.PLEIN_VS, N.PRISE_FS), bulle: this.programme(N.BULLE_VS, N.BULLE_FS), passage: this.programme(N.PLEIN_VS, N.PASSAGE_FS),
      copie: this.programme(N.PLEIN_VS, N.COPIE_FS), seuil: this.programme(N.PLEIN_VS, N.SEUIL_FS), final: this.programme(N.PLEIN_VS, N.FINAL_FS), nv12: this.programme(N.PLEIN_VS, N.NV12_FS),
    };
    this.cibles = { a: this.cible(largeur, hauteur, true), b: this.cible(largeur, hauteur, true), fond: this.cible(largeur >> 1, hauteur >> 1), somme: this.cible(largeur, hauteur, false, gl.RGBA32F) };
    this.halo = [];
    for (let i = 0, w = largeur >> 1, h = hauteur >> 1; i < 6; i++, w >>= 1, h >>= 1) this.halo.push(this.cible(w, h));
    this.images = new Map(); this.enRoute = new Map(); this.voulues = new Set(); this.textes = new Map(); this.fixes = new Map(); this.prises = {};
    this.fabriquer();
  }

  // ---------- WebGL ----------
  programme(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const n = gl.createShader(t);
      gl.shaderSource(n, s); gl.compileShader(n);
      if (!gl.getShaderParameter(n, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(n) + "\n" + s.split("\n").map((l, i) => `${i + 1}: ${l}`).slice(0, 60).join("\n"));
      gl.attachShader(p, n);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
    return { p, u };
  }
  utiliser(nom, valeurs) {
    const gl = this.gl, { p, u } = this.prog[nom];
    gl.useProgram(p);
    let unite = 0;
    for (const [n, v] of Object.entries(valeurs)) {
      const x = u[n];
      if (!x || v == null) continue;
      switch (x.t) {
        case gl.FLOAT: gl.uniform1f(x.l, v); break;
        case gl.INT: gl.uniform1i(x.l, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(x.l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(x.l, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(x.l, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(x.l, false, v); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, v.t ?? v); gl.uniform1i(x.l, unite++); break;
      }
    }
    // une texture non donnée vise une unité vide plutôt que celle d'une autre
    for (const [n, x] of Object.entries(u)) if (x.t === gl.SAMPLER_2D && !valeurs[n]) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, this.blanc?.t ?? null); gl.uniform1i(x.l, unite++); }
  }
  cible(w, h, profondeur = false, format = this.gl.RGBA16F) {
    const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (profondeur) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    return { t, f, w, h };
  }
  vers(c) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, c?.f ?? null); gl.viewport(0, 0, c?.w ?? this.L, c?.h ?? this.H); }
  pleinCadre() { const gl = this.gl; gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  texture(source, { mips = true, ancienne = null } = {}) {
    const gl = this.gl, t = ancienne?.t ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // une taille fixée une fois pour toutes : sinon le pilote garde une copie de chaque image en mémoire (des Go en 4K)
    if (!ancienne) gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(source.width, source.height))) + 1 : 1, gl.RGBA8, source.width, source.height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (this.aniso && mips) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return { t, w: source.width, h: source.height };
  }
  maillage(m) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.s), gl.STATIC_DRAW);
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW);
    const inst = gl.createBuffer();
    gl.bindVertexArray(null);
    return { vao, n: m.i.length, inst };
  }

  // ---------- Les modèles (1 unité = 1 cm) ----------
  fabriquer() {
    const m = (this.modele = {});
    // téléphone : 7,2 × 15,6
    m.tel = this.maillage(V.plaque(7.2, 15.6, 0.78, 1.02, 0.16, { seg: 14 }));
    m.telVerre = this.maillage(V.plaque(7.06, 15.46, 0.05, 0.96, 0.02, { seg: 14 }));
    m.telBouton = this.maillage(V.plaque(0.12, 1.1, 0.26, 0.05, 0.03));
    m.lentille = this.maillage(V.tour([[0, 0.05, 1], [0.82, 0.05, 1], [0.78, -0.08], [0.6, -0.12], [0, -0.12, 1]].map(([r, z, c]) => [r, z, c]), 72));
    // ordinateur : écran 1,6 : 1
    m.pcBase = this.maillage(V.plaque(31, 21.6, 0.95, 1.1, 0.2, { seg: 12 }));
    m.pcEcran = this.maillage(V.plaque(31, 20.4, 0.42, 1.1, 0.1, { seg: 12 }));
    m.pcVerre = this.maillage(V.plaque(30.5, 19.9, 0.04, 0.9, 0.015, { seg: 12 }));
    m.pcTouche = this.maillage(V.plaque(1.72, 1.6, 0.16, 0.24, 0.05, { seg: 4, arete: 3 }));
    m.pcPave = this.maillage(V.plaque(11.5, 7, 0.04, 0.5, 0.015));
    m.pcPuits = this.maillage(V.plaque(28.2, 10.6, 0.03, 0.5, 0.01));
    m.pcCharniere = this.maillage(V.tour([[0, -11, 1], [0.42, -11, 1], [0.42, 11, 1], [0, 11, 1]], 40));
    // montre : boîtier rond de 4,5, lunette crantée, comme une Classic
    m.boitier = this.maillage(V.tour([[0, -0.62, 1], [1.45, -0.62], [1.62, -0.58, 1], [1.72, -0.5], [2.02, -0.34], [2.13, -0.16], [2.16, 0.04], [2.13, 0.17, 1], [2.02, 0.2, 1]], 200));
    const cran = (a) => 0.022 * Math.max(-1, Math.min(1, 2.2 * Math.sin(a * 72)));
    m.couronne = this.maillage(V.tour([[2.1, 0.2], [2.19, 0.23], [2.21, 0.3], [2.21, 0.38], [2.17, 0.44]], 1440, (a, k) => cran(a) * Math.sin(Math.PI * Math.min(1, Math.max(0, k)))));
    m.lunette = this.maillage(V.tour([[2.17, 0.44], [2.13, 0.485], [2.06, 0.5, 1], [1.86, 0.475], [1.8, 0.44, 1], [1.785, 0.385]], 240));
    m.verre = this.maillage(V.disque(1.8, 0.4, 180));
    m.poussoir = this.maillage(V.plaque(0.2, 0.86, 0.3, 0.09, 0.05, { seg: 6 }));
    m.corne = this.maillage(V.plaque(0.52, 1.0, 0.56, 0.2, 0.12, { seg: 6 }));
    const arc = (sens) => (u) => { // le bracelet fait le tour d'un poignet
      const a = u * 2.62, ry = 2.86, rz = 2.75;
      return [sens * (2.06 + 0.42 * Math.sin(Math.min(1, u * 5) * 1.57) * (1 - u) + (ry - 2.06) * Math.sin(Math.min(a, 1.57)) - (a > 1.57 ? ry * (1 - Math.cos(a - 1.57)) : 0) * 0.92), -0.12 - rz * (1 - Math.cos(Math.min(a, 1.57))) - (a > 1.57 ? rz * 0.86 * Math.sin(a - 1.57) : 0)];
    };
    const large = (u) => 2.02 - 0.34 * M.lisse(u * 1.4);
    m.sangleH = this.maillage(V.ruban(arc(1), large, (u) => 0.3 - 0.08 * u));
    m.sangleB = this.maillage(V.ruban(arc(-1), large, (u) => 0.3 - 0.08 * u));
    // un flotteur de ligne d'eau, autour de x
    const f = V.tour([[0.0, -1.15, 1], [1.5, -1.15], [2.35, -0.8], [2.62, 0], [2.35, 0.8], [1.5, 1.15, 1], [0, 1.15, 1]], 36);
    for (let i = 0; i < f.s.length; i += 8) for (const o of [0, 3]) { const [x, y, z] = f.s.slice(i + o, i + o + 3); f.s[i + o] = z; f.s[i + o + 1] = y; f.s[i + o + 2] = -x; }
    m.flotteur = this.maillage(f);
    m.cable = this.maillage(V.tour([[0, -400, 1], [0.32, -400, 1], [0.32, 400, 1], [0, 400, 1]], 12));
  }

  // ---------- Les images, les polices, les prises ----------
  async preparer(noms) {
    const c = document.createElement("canvas"); c.width = c.height = 4; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4);
    this.blanc = this.texture(c);
    const police = async (n, url, d) => { const f = new FontFace(n, `url(${this.base}${url})`, d); await f.load(); document.fonts.add(f); };
    await Promise.all([police("Barlow Condensed", "src/polices/barlow-condensed-700.woff2", { weight: "700" }), police("Barlow Condensed", "src/polices/barlow-condensed-600.woff2", { weight: "600" }), police("Lexend", "src/polices/lexend.woff2", { weight: "100 900" })]);
    this.fixes.set("logo", this.texture(await this.charger("video/sortie/logo.png")));
    this.fixes.set("curseur", this.texture(this.dessinerCurseur()));
    const lire = (n) => fetch(`${this.base}video/sortie/prises/${n}/prise.json`);
    await Promise.all([...noms].map(async (n) => {
      // debout, une prise « nom-haut » prend toute seule la place de la prise large
      const h = this.vertical ? await lire(n + "-haut") : null, r = h?.ok ? h : await lire(n);
      if (!r.ok) throw new Error(`La prise « ${n} » n'est pas encore filmée (video/prises/)`); this.prises[n] = { ...(await r.json()), dossier: h?.ok ? n + "-haut" : n };
    }));
  }
  async charger(u) {
    const r = await fetch(this.base + u);
    if (!r.ok) throw new Error(`${u} : introuvable`);
    return createImageBitmap(await r.blob());
  }
  dessinerCurseur() {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    x.scale(8, 8); x.translate(2, 2); x.shadowColor = "rgba(0,20,40,.45)"; x.shadowBlur = 14; x.shadowOffsetY = 8;
    const p = new Path2D("M2 1 L2 22.5 L7.6 17.6 L11.2 25.8 L15 24.1 L11.5 16.1 L19 15.6 Z");
    x.lineJoin = "round"; x.fillStyle = "#04263a"; x.strokeStyle = "#fff"; x.lineWidth = 3; x.stroke(p); x.shadowColor = "transparent"; x.fill(p);
    return c;
  }
  /** La barre d'état du téléphone : l'heure, le réseau, la batterie, aux couleurs du site. */
  barreEtat(heure, fond = "#063049") {
    const cle = `barre:${heure}:${fond}`;
    if (!this.fixes.has(cle)) {
      const c = document.createElement("canvas"); c.width = 1236; c.height = 120; const x = c.getContext("2d"), e = 3;
      x.scale(e, e); x.fillStyle = fond; x.fillRect(0, 0, 412, 40);
      x.fillStyle = "#f2fbfe"; x.font = "600 14.5px Lexend"; x.textBaseline = "middle"; x.fillText(heure, 26, 21);
      for (let i = 0; i < 4; i++) { x.beginPath(); x.roundRect(318 + i * 5, 26 - 4 - i * 2.6, 3.4, 4 + i * 2.6, 1); x.fill(); }
      x.lineWidth = 2; x.strokeStyle = "#f2fbfe"; x.lineCap = "round";
      for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(351, 25.5, 1.4 + i * 4, -Math.PI * 0.75, -Math.PI * 0.25); x.stroke(); }
      x.lineWidth = 1.3; x.beginPath(); x.roundRect(365, 15, 22, 11.5, 3.2); x.stroke(); x.beginPath(); x.roundRect(367, 17, 14.5, 7.5, 1.6); x.fill(); x.beginPath(); x.roundRect(388.4, 18.6, 1.8, 4.4, 1); x.fill();
      x.fillStyle = "#000"; x.beginPath(); x.arc(206, 21, 7.2, 0, 7); x.fill(); x.fillStyle = "#0b1a2a"; x.beginPath(); x.arc(206, 21, 3.4, 0, 7); x.fill();
      this.fixes.set(cle, this.texture(c));
    }
    return this.fixes.get(cle);
  }
  /** Une image d'une prise. La première fois, elle est seulement demandée ; le film la charge, puis redessine. */
  imageDe(nom, sec) {
    const p = this.prises[nom];
    if (!p) throw new Error(`Prise « ${nom} » : à ajouter dans la liste « prises » de la scène`);
    const n = M.borne(Math.round((sec - this.decal) * p.ips), 0, p.images - 1), cle = `${p.dossier}/${String(n).padStart(5, "0")}.jpg`;
    this.voulues.add(cle);
    const im = this.images.get(cle);
    if (im) im.vu = this.numero;
    return { tex: im?.tex ?? this.blanc, prise: p, n };
  }
  /** Commence à charger les images voulues, sans les attendre. */
  precharger() {
    for (const c of this.voulues) if (!this.images.has(c) && !this.enRoute.has(c)) { const p = this.charger("video/sortie/prises/" + c); p.catch(() => {}); this.enRoute.set(c, p); }
    this.voulues.clear();
    for (const [c, p] of this.enRoute) { if (this.enRoute.size <= 16) break; this.enRoute.delete(c); p.then((b) => b.close(), () => {}); }
  }
  async chargerVoulues() {
    const manque = [...this.voulues].filter((c) => !this.images.has(c));
    this.voulues.clear();
    const bitmaps = await Promise.all(manque.map((c) => this.enRoute.get(c) ?? this.charger("video/sortie/prises/" + c)));
    manque.forEach((c) => this.enRoute.delete(c));
    const libres = [...this.images].filter(([, v]) => v.vu < this.numero - 2).sort((a, b) => a[1].vu - b[1].vu);
    manque.forEach((c, i) => {
      const reprise = libres.find(([, v]) => v.tex.w === bitmaps[i].width && v.tex.h === bitmaps[i].height);
      if (reprise) { libres.splice(libres.indexOf(reprise), 1); this.images.delete(reprise[0]); }
      this.images.set(c, { tex: this.texture(bitmaps[i], { ancienne: reprise?.[1].tex }), vu: this.numero });
      bitmaps[i].close();
    });
    for (const [c, v] of this.images) if (this.images.size > 12 && v.vu < this.numero - 4) { this.gl.deleteTexture(v.tex.t); this.images.delete(c); }
    return manque.length;
  }

  // ---------- Une image du film ----------
  /** Remet le kit à zéro avant qu'une scène dessine. */
  debut(cible, t) {
    const gl = this.gl;
    this.t = t; this.effets = this.effets ?? {};
    this.vise = cible;
    this.lumiere("jour");
    this.camera({});
    this.vers(cible);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  s(t) { return t * TEMPS; }
  /** Une valeur pour le film large, une autre pour le film debout. */
  selon(large, haut) { return this.vertical ? haut : large; }

  /** nom : « jour », « profond » ou « nuit » ; vers + x : à mi-chemin d'une autre ; teinte + force : l'eau prend une couleur. */
  lumiere(nom, { vers = null, x = 0, caustiques = 0.55, teinte = null, force = 0 } = {}) {
    const lire = (n) => { const a = AMBIANCES[n]; return { bas: M.couleur(a.bas), mil: M.couleur(a.mil), haut: M.couleur(a.haut), nuit: a.nuit, eclat: a.eclat }; };
    const a = lire(nom), b = vers ? lire(vers) : a;
    this.amb = Object.fromEntries(Object.keys(a).map((c) => [c, M.mix(a[c], b[c], x)]));
    this.amb.caustiques = caustiques;
    if (teinte && force > 0) { const c = Array.isArray(teinte) ? teinte : M.couleur(teinte); this.amb.bas = M.mix(this.amb.bas, M.fois(c, 0.05), force); this.amb.mil = M.mix(this.amb.mil, M.fois(c, 0.36), force); this.amb.haut = M.mix(this.amb.haut, M.plus(M.fois(c, 0.75), [0.12, 0.12, 0.12]), force); }
  }
  /** pos, cible : en cm ; fov en degrés, sur le petit côté de l'image (ce qui tient en hauteur dans le film large tient en largeur dans le film debout) ; roulis en degrés ; flou : ouverture de l'objectif (0 : tout est net), mise au point sur `net` ou la cible. */
  camera(options = {}) {
    let { pos = [0, 0, 40], cible = [0, 0, 0], fov = 34, roulis = 0, flou = 0, net = null } = debout(this, options);
    if (this.tremble) { pos = M.plus(pos, this.tremble.pos); roulis += this.tremble.roulis; }
    fov *= 1 - 0.016 * this.temps_fort();
    if (this.vertical) fov = this.fovHaut(fov);
    const asp = this.L / this.H, r0 = M.regarder(pos, cible, roulis), dist = net ?? Math.hypot(...M.sous(pos, cible)), [lx, ly] = this.lentille ?? [0, 0];
    // la profondeur de champ : l'œil bouge un peu sur la lentille, le plan net reste en place
    const oeil = M.plus(pos, M.plus(M.fois(r0.x, lx * flou), M.fois(r0.y, ly * flou)));
    const m = M.suite([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -lx * flou, -ly * flou, 0, 1], r0.m), f = 1 / Math.tan(M.rad(fov) / 2);
    const p = M.perspective(fov, asp, 0.5, 1500, (-lx * flou * f) / asp / dist, (-ly * flou * f) / dist);
    p[8] = (-lx * flou * f) / asp / dist + (this.gigue?.[0] ?? 0); p[9] = (-ly * flou * f) / dist + (this.gigue?.[1] ?? 0);
    this.cam = { oeil, vp: M.mul(p, m), x: r0.x, y: r0.y, z: r0.z, champ: [asp / f, 1 / f], pos };
    // la scène ne bouge pas quand l'œil se décale : on annule le décalage au plan de mise au point
    this.cam.vp = M.mul(p, m);
  }
  /** L'angle de l'image dans sa hauteur, quand on le connaît dans sa largeur. */
  fovHaut(fov) { return (Math.atan((Math.tan(M.rad(fov) / 2) * this.H) / this.L) * 360) / Math.PI; }
  /** 1 sur la grosse caisse et la claque (un temps sur deux), puis ça retombe : l'image respire avec la musique. 0 dans les passages calmes. */
  temps_fort() { if (!this.rythme || this.t < 0) return 0; const u = this.t % 2; return Math.min(1, u / 0.12) * Math.exp(-2.6 * u) * this.rythme; }
  /** Où est l'écran d'un appareil : quoi = "ordinateur" | "telephone" | "montre", pose = celle qu'on lui donne en le dessinant. */
  ecranDe(quoi, { ouvert = 1, ...p } = {}) {
    const m = M.pose(p);
    if (quoi === "ordinateur") return { m: M.suite(m, M.tourX(M.rad(90 - 112 * ouvert)), M.place(0, 10.4, 0.24)), l: 14.9, h: 9.3125 };
    return quoi === "telephone" ? { m: M.suite(m, M.place(0, 0, 0.41)), l: 3.44, h: 7.64 } : { m: M.suite(m, M.place(0, 0, 0.4)), l: 1.7, h: 1.7 };
  }
  /**
   * Une caméra tournée vers un point de l'écran d'un appareil (u, v : de 0 à 1 depuis le coin haut gauche).
   * dist : en cm ; lacet, tangage : l'angle par rapport à l'écran, en degrés ; dx, dy : où tombe ce point dans l'image (-1 à 1, 0 au centre).
   */
  viser(quoi, pose, u, v, options = {}) {
    const { dist = 30, lacet = 0, tangage = 0, dx = 0, dy = 0, fov = 34, ...reste } = debout(this, options), e = this.ecranDe(quoi, pose), c = M.point(e.m, [(u * 2 - 1) * e.l, (1 - v * 2) * e.h, 0]);
    const d = M.suite(e.m, M.tourY(M.rad(lacet)), M.tourX(M.rad(-tangage))), n = M.norme([d[8], d[9], d[10]]);
    const pos = M.plus(c, M.fois(n, dist)), r = M.regarder(pos, c, reste.roulis ?? 0), hy = Math.tan(M.rad(this.vertical ? this.fovHaut(fov) : fov) / 2) * dist, hx = (hy * this.L) / this.H;
    const s = M.plus(M.fois(r.x, -dx * hx), M.fois(r.y, -dy * hy));
    this.camera({ pos: M.plus(pos, s), cible: M.plus(c, s), fov, ...reste });
  }
  /** Le petit flottement d'un objet dans l'eau, à ajouter à sa pose. */
  flotter(graine = 0, force = 1) {
    const t = this.s(this.t) + graine * 17.3;
    return { pos: [Math.sin(t * 0.7) * 0.5 * force, Math.sin(t * 0.93 + 1) * 0.6 * force, Math.cos(t * 0.6) * 0.4 * force], rot: [Math.sin(t * 0.8 + 2) * 1.6 * force, Math.sin(t * 0.55) * 2.6 * force, Math.sin(t * 0.67 + 4) * 1.3 * force] };
  }
  /** Plusieurs lignes qui arrivent l'une après l'autre à t0 et repartent à t1. x, y : la première ligne. haut : { lignes, x, y… } pour le film debout. */
  titre(texte, options = {}) {
    const { lignes = texte, x = 150, y = 480, corps = 150, cale = 0, t0 = 0, t1 = 1e9, saut = 1.0, ecart = 0.5, genre = "monte", pas = 0.05, ...reste } = debout(this, options);
    lignes.forEach((l, i) => this.texte(l, { x, y: y + i * corps * saut, corps, cale, entree: { t: t0 + i * ecart, genre, pas, duree: 1.3 }, sortie: { t: t1 + i * 0.12, duree: 0.8, genre, pas: 0.015 }, ombre: 0.35, ...reste }));
  }
  /** Le bassin vu de sous l'eau. fond : 0 la brume seule, 1 le sol et la surface. */
  bassin({ rayons = 1, fond = 1, sol = 46, vitesse = 1 } = {}) {
    const gl = this.gl, a = this.amb, c = this.cam;
    this.vers(this.cibles.fond); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.utiliser("bassin", { uOeil: c.pos, uX: c.x, uY: c.y, uZ: c.z, uChamp: c.champ, uBas: a.bas, uMil: a.mil, uHaut: a.haut, uT: this.s(this.t) * vitesse + 20, uNuit: a.nuit, uRayons: rayons, uFond: fond, uSol: sol });
    this.pleinCadre();
    this.vers(this.vise);
    this.utiliser("copie", { uTex: this.cibles.fond, uK: 1 });
    this.pleinCadre(); gl.enable(gl.DEPTH_TEST);
  }
  objet(nom, m, { couleur = "#ffffff", metal = 0, rug = 0.5, motif = 0, inst = null, ...reste } = {}) {
    const gl = this.gl, a = this.amb, g = this.modele[nom];
    this.utiliser("objet", { uM: m, uVP: this.cam.vp, uOeil: this.cam.oeil, uBase: M.couleur(couleur), uMetal: metal, uRug: rug, uMotif: motif, uBas: a.bas, uMil: a.mil, uHaut: a.haut, uNuit: a.nuit, uEclat: a.eclat, uCaus: a.caustiques, uT: this.s(this.t) + 20, uOpacite: 1, uInst: inst ? 1 : 0, uLum: 1, uMontant: 0, uPointeur: [0, 0, 0, 0], uOnde: [0, 0, 0], uDoigt: 0, ...reste });
    gl.bindVertexArray(g.vao);
    if (inst) {
      gl.bindBuffer(gl.ARRAY_BUFFER, g.inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(3, 1);
      gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, inst.length / 4);
      gl.disableVertexAttribArray(3);
    } else gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
  }
  /** Ce que montre un écran : { prise, sec, pointeur: false pour le cacher, lum }. */
  ecran(e) {
    if (!e) return { uEcran: this.noirci ??= this.uni("#02060a"), uLum: 1 };
    const { tex, prise, n } = this.imageDe(e.prise, e.sec), u = { uEcran: tex, uLum: e.lum ?? 1.04, uPixels: [prise.mobile ? 1236 : prise.largeur, prise.mobile ? 2556 : prise.hauteur], uCurseur: this.fixes.get("curseur") };
    const p = prise.pointeur?.[n];
    if (p && e.pointeur !== false) {
      u.uPointeur = [p[0], p[1], p[2], p[3]]; u.uDoigt = prise.mobile || prise.montre ? (prise.montre ? 62 : 58) : 0;
      let k = n;
      while (k > 0 && n - k < 26 && !(prise.pointeur[k][2] && !prise.pointeur[k - 1][2])) k--;
      if (prise.pointeur[k][2] && k > 0 && !prise.pointeur[k - 1][2]) u.uOnde = [prise.pointeur[k][0], prise.pointeur[k][1], (n - k + 1) / 27];
    }
    return u;
  }
  uni(c) { const t = document.createElement("canvas"); t.width = t.height = 4; const x = t.getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 4, 4); return this.texture(t); }

  telephone({ ecran, heure = "17:42", teinte = "#24384c", ...p } = {}) {
    const m = M.pose(p), acier = { couleur: "#8d9aa6", metal: 1, rug: 0.24 };
    this.objet("tel", m, { couleur: teinte, metal: 0.85, rug: 0.3 });
    for (const [y, h] of [[2.6, 1], [0.4, 1.5]]) this.objet("telBouton", M.suite(m, M.place(3.62, y, 0), M.taille(1, h, 1)), acier);
    // le dos : deux objectifs et le requin du club
    for (const y of [5.9, 3.9]) { this.objet("lentille", M.suite(m, M.place(2.05, y, -0.36)), acier); this.objet("lentille", M.suite(m, M.place(2.05, y, -0.4), M.taille(0.78, 0.78, 1)), { couleur: "#05090e", rug: 0.05 }); }
    const n = M.norme([m[8], m[9], m[10]]), vers = M.scal(n, M.sous(this.cam.pos, [m[12], m[13], m[14]]));
    if (vers < 0) this.logo({ taille: 3.6, monde: M.suite(m, M.tourY(Math.PI), M.place(0, -0.6, 0.41)), lum: 0.9 });
    const e = this.ecran(ecran);
    if (ecran) e.uCurseur = this.barreEtat(heure, ecran.barre);
    this.objet("telVerre", M.suite(m, M.place(0, 0, 0.385)), { motif: 1, uZone: [0, 0, 3.44, 7.64], uCoin: 0.84, uMontant: ecran ? 40 / 892 : 0, ...e });
  }
  /** ouvert : 0 fermé, 1 ouvert à 112°. La position est celle du milieu de la charnière. */
  ordinateur({ ecran, ouvert = 1, couleur = "#c3ccd3", ...p } = {}) {
    const m = M.pose(p), alu = { couleur, metal: 1, rug: 0.34 };
    const base = M.suite(m, M.tourX(-Math.PI / 2), M.place(0, -10.9, -0.5));
    this.objet("pcBase", base, alu);
    this.objet("pcPuits", M.suite(base, M.place(0, 3.7, 0.475)), { couleur: "#0c141b", rug: 0.6 });
    const t = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) t.push(-12.87 + c * 1.98, 7.6 - r * 1.95, 0.55, 0);
    this.objet("pcTouche", base, { couleur: "#10181f", rug: 0.45, motif: 6, inst: t.filter((_, i) => { const k = Math.floor(i / 4); return !(k >= 60 && k <= 65) || k === 62; }) });
    this.objet("pcPave", M.suite(base, M.place(0, -6.2, 0.478)), { couleur: "#aab4bc", metal: 1, rug: 0.42 });
    this.objet("pcCharniere", M.suite(m, M.tourY(Math.PI / 2)), { couleur: "#1a232b", metal: 0.6, rug: 0.4 });
    const dos = M.suite(m, M.tourX(M.rad(90 - 112 * ouvert)), M.place(0, 10.3, 0));
    this.objet("pcEcran", dos, alu);
    this.objet("pcVerre", M.suite(dos, M.place(0, 0, 0.215)), { motif: 1, uZone: [0, 0.1, 14.9, 9.3125], uCoin: 0.32, ...this.ecran(ecran) });
  }
  /** acier : la couleur du boîtier ; sangle : celle du bracelet ; tourLunette : en degrés. */
  montre({ ecran, acier = "#c9d2d8", sangle = "#0a2740", tourLunette = 0, bracelet = true, ...p } = {}) {
    const m = M.pose(p), a = { couleur: acier, metal: 1 };
    if (bracelet) { this.objet("sangleH", m, { couleur: sangle, rug: 0.62, motif: 3 }); this.objet("sangleB", m, { couleur: sangle, rug: 0.62, motif: 3 }); }
    this.objet("boitier", m, { ...a, rug: 0.27, motif: 4 });
    for (const [x, y, s] of [[1.16, 1.86, 1], [-1.16, 1.86, 1], [1.16, -1.86, -1], [-1.16, -1.86, -1]]) this.objet("corne", M.suite(m, M.place(x, y, -0.2), M.tourX(s * 0.42), M.tourZ(-Math.sign(x) * s * 0.16)), { ...a, rug: 0.22 });
    for (const s of [1, -1]) this.objet("poussoir", M.suite(m, M.tourZ(s * 0.5), M.place(2.2, 0, 0.02), M.tourY(0)), { ...a, rug: 0.2 });
    const l = M.suite(m, M.tourZ(M.rad(tourLunette)));
    this.objet("couronne", l, { ...a, rug: 0.2 });
    this.objet("lunette", l, { ...a, rug: 0.13, motif: 4 });
    this.objet("verre", m, { motif: 2, uZone: [0, 0, 1.7, 1.7], ...this.ecran(ecran) });
  }
  /** Une ligne d'eau le long de x : bouts rouges, milieu bleu et blanc. */
  flotteurs({ pos = [0, 0, 0], rot = [0, 0, 0], ech = 1, n = 90, houle = 1, glisse = 0, rouge = 14 } = {}) {
    if (this.vertical) pos = [pos[0], pos[1] * 1.8, pos[2]]; // debout, elle passe au-dessus des titres
    const m = M.pose({ pos, rot, ech }), t = this.s(this.t), i = [];
    for (let k = 0; k < n; k++) {
      const x = (k - n / 2 + ((glisse % 1) + 1) % 1) * 2.5, e = Math.min(k, n - 1 - k);
      i.push(x, houle * (Math.sin(x * 0.055 + t * 2.1) * 1.1 + Math.sin(x * 0.13 - t * 2.9) * 0.35), houle * Math.cos(x * 0.045 + t * 1.6) * 0.6, e < rouge ? 0 : Math.floor((k - Math.floor(glisse)) / 3) % 2 ? 1 : 2);
    }
    this.objet("flotteur", m, { rug: 0.3, motif: 5, inst: i });
  }
  /** Des bulles qui montent. zone : [largeur, hauteur, profondeur] autour de pos. rafale : { t, pos } un jet qui part de là. */
  bulles({ n = 90, zone = [90, 60, 60], pos = [0, 0, 0], ech = 1, vitesse = 1, graine = 0, force = 1, rafale = null } = {}) {
    const gl = this.gl, t = this.s(this.t), i = [];
    if (rafale) {
      const a = this.s(this.t - rafale.t);
      if (a <= 0 || a > 4) return;
      for (let k = 0; k < n; k++) {
        const h = (j) => M.hasard(k * 7.3 + j + graine), an = h(1) * 6.283, el = h(2) * 1.6 - 0.5, v = (6 + 26 * h(3)) * (rafale.vitesse ?? 1), f = 1 - Math.exp(-a * 3.2), r = (0.12 + 0.75 * h(4) ** 3) * ech;
        i.push(rafale.pos[0] + Math.cos(an) * v * f + Math.sin(t * 5 + k) * 0.3, rafale.pos[1] + el * v * 0.7 * f + a * (7 + 12 * r), rafale.pos[2] + Math.sin(an) * v * f * 0.7, r * M.borne(a * 9) * M.borne((3.2 - a) / 0.8));
      }
    } else for (let k = 0; k < n; k++) {
      const h = (j) => M.hasard(k * 3.7 + j + graine), r = (0.1 + 0.62 * h(4) ** 4) * ech, v = (5 + 14 * Math.sqrt(r)) * vitesse, y = (((h(2) * zone[1] + t * v) % zone[1]) + zone[1]) % zone[1];
      i.push(pos[0] + (h(1) - 0.5) * zone[0] + Math.sin(t * (1.5 + 2 * h(5)) + k) * (0.4 + r), pos[1] + y - zone[1] / 2, pos[2] + (h(3) - 0.5) * zone[2], r);
    }
    this.utiliser("bulle", { uVP: this.cam.vp, uX: this.cam.x, uY: this.cam.y, uHaut: this.amb.haut, uForce: force });
    gl.bindVertexArray(this.vaoBulles ??= gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tamponBulles ??= gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(i), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(3, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, i.length / 4);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Une prise plein cadre. cx, cy : le point au centre (0 à 1, depuis le haut) ; rond : { x, y, k } une onde qui s'ouvre. */
  plein(nom, sec, options = {}) {
    const { zoom = 1, cx = 0.5, cy = 0.5, tour = 0, lum = 1, ondule = 0, rond = null } = debout(this, options), gl = this.gl, { tex, prise } = this.imageDe(nom, sec), g = this.gigue ?? [0, 0];
    gl.disable(gl.DEPTH_TEST);
    this.utiliser("prise", { uTex: tex, uCadre: [cx + (g[0] / 2 / zoom), 1 - cy + (g[1] / 2 / zoom), zoom, 0], uTour: M.rad(tour), uAspect: this.L / this.H, uForme: prise.largeur / prise.hauteur, uLum: lum, uT: this.s(this.t), uOndule: ondule, uRond: rond ? [rond.x, 1 - rond.y, rond.k] : [0, 0, 0] });
    this.pleinCadre(); gl.enable(gl.DEPTH_TEST);
  }

  // ---------- Ce qui se lit ----------
  /** Les lettres d'un texte, chacune dans sa case d'une même texture. */
  lettres(texte, police, px) {
    const cle = `${texte}|${police}|${px}`;
    let l = this.textes.get(cle);
    if (l) return l;
    const c = document.createElement("canvas"), x = c.getContext("2d"), marge = Math.ceil(px * 0.16);
    x.font = police.replace("$", px); x.fontKerning = "normal";
    const cars = [...texte], fin = cars.map((_, i) => x.measureText(cars.slice(0, i + 1).join("")).width), larg = cars.map((k) => x.measureText(k).width);
    const h = Math.ceil(px * 1.36), pos = cars.map((_, i) => fin[i] - larg[i]);
    c.width = Math.max(4, Math.ceil(larg.reduce((a, b) => a + b, 0) + marge * 2 * cars.length)); c.height = h;
    x.font = police.replace("$", px); x.fontKerning = "normal"; x.textBaseline = "alphabetic"; x.fillStyle = "#fff";
    let ici = 0;
    const cases = cars.map((k, i) => { x.fillText(k, ici + marge, px * 1.02); const r = { car: k, x: pos[i], w: larg[i], u0: ici / c.width, u1: (ici + larg[i] + 2 * marge) / c.width }; ici += larg[i] + 2 * marge; return r; });
    l = { tex: this.texture(c), cases, large: fin.at(-1) ?? 0, marge, px, h };
    this.textes.set(cle, l);
    return l;
  }
  /**
   * Un texte. x, y : la ligne de base, dans un cadre de 1920 × 1080, ou 1080 × 1920 debout (l'origine est en haut à gauche) ; cale : 0 à gauche, 0.5 au centre, 1 à droite.
   * entree / sortie : { t, duree, genre, pas } ; genre : "monte" (sort d'un cache), "frappe" (tombe de loin), "vague", "fondu" ; pas : décalage entre lettres.
   * monde : une matrice, pour poser le texte dans l'espace (1 unité = 1 cm) au lieu de l'écran.
   */
  texte(texte, options = {}) {
    const { x = this.cadre[0] / 2, y = this.cadre[1] / 2, corps = 120, couleur = COULEURS.clair, police = "700 $px 'Barlow Condensed'", cale = 0.5, espace = 0, entree = null, sortie = null, monde = null, lum = 1, opacite = 1, tour = 0, ech = 1, ombre = 0 } = debout(this, options);
    if (opacite <= 0) return;
    const gl = this.gl, px = Math.min(900, Math.round(corps * (monde ? 26 : this.ech) * Math.max(1, ech))), l = this.lettres(texte, police, px), k = corps / px, larg = l.large * k + espace * (l.cases.length - 1);
    const g = this.gigue ?? [0, 0];
    // de l'écran (y vers le bas) vers WebGL
    const [L, H] = this.cadre, ecran = [2 / L, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, 1, 0, -1 + g[0], 1 + g[1], 0, 1];
    const pied = monde ? M.mul(this.cam.vp, monde) : M.suite(ecran, M.place(x, -y, 0), M.tourZ(M.rad(-tour)), M.taille(ech));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (!monde) gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vide);
    const coul = M.couleur(couleur), n = l.cases.length;
    l.cases.forEach((c, i) => {
      if (c.car === " ") return;
      let dx = 0, dy = 0, e = 1, a = opacite, r = 0, cache = false;
      const jouer = (mv, sens) => {
        const pas = mv.pas ?? 0.06, ordre = mv.ordre === "centre" ? Math.abs(i - (n - 1) / 2) : mv.ordre === "fin" ? n - 1 - i : i, q = M.borne((this.t - mv.t - ordre * pas) / (mv.duree ?? 1.2)), v = sens ? 1 - M.sortie(q, 5) : M.entree(q, 3);
        const genre = mv.genre ?? "monte";
        if (sens ? q <= 0 : q >= 1) a = 0;
        if (genre === "monte") { dy += (sens ? -1 : 1) * v * corps * 1.3; cache = true; }
        else if (genre === "descend") { dy += (sens ? 1 : -1) * v * corps * 1.3; cache = true; }
        else if (genre === "frappe") { e *= 1 + v * 2.6; a *= sens ? M.borne(q * 5) : 1 - v; dy -= v * corps * 0.2; }
        else if (genre === "vague") { dy += -v * corps * 0.7; r += v * 24; a *= sens ? M.borne(q * 3) : 1 - q; }
        else a *= sens ? M.lisse(q) : 1 - M.lisse(q);
      };
      if (entree) jouer(entree, true);
      if (sortie && this.t > sortie.t) jouer(sortie, false);
      if (a <= 0.002) return;
      const gx = c.x * k + espace * i - larg * cale, w = c.w * k, mg = l.marge * k, cx = gx + w / 2, cy = corps * 0.34;
      const m = M.suite(pied, M.place(cx + dx, cy + dy, 0), M.tourZ(M.rad(r)), M.taille(e), M.place(-cx, -cy, 0));
      let clip = [0, 0, 1e6, 1e6];
      if (cache && !monde) { const b = (this.H - (y + corps * 0.17) * this.ech) , hh = (this.H - (y - corps * 0.98) * this.ech); clip = [0, b, 1e6, hh]; }
      const rect = [gx - mg, corps * 1.02 - l.h * k, gx + w + mg, corps * 1.02], src = [c.u0, 0, c.u1, 1];
      if (ombre > 0) { this.utiliser("carte", { uMVP: M.suite(m, M.place(0, -corps * 0.035, 0)), uRect: rect, uSrc: src, uTex: l.tex, uCouleur: [...M.couleur("#021422"), a * ombre], uClip: clip, uMode: 0, uLum: 1 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      this.utiliser("carte", { uMVP: m, uRect: rect, uSrc: src, uTex: l.tex, uCouleur: [...coul, a], uClip: clip, uMode: 0, uLum: lum });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    return larg;
  }
  /** Un rectangle à coins ronds, dans le même cadre que les textes. x, y : son centre. */
  aplat(options) {
    const { x, y, l, h, coin = 0, couleur = COULEURS.eau, opacite = 1, tour = 0, lum = 1 } = debout(this, options), [L, H] = this.cadre;
    if (l <= 0 || h <= 0 || opacite <= 0) return;
    const gl = this.gl, g = this.gigue ?? [0, 0], ecran = [2 / L, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, 1, 0, -1 + g[0], 1 + g[1], 0, 1];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    this.utiliser("aplat", { uMVP: M.suite(ecran, M.place(x, -y, 0), M.tourZ(M.rad(-tour))), uRect: [-l / 2, -h / 2, l / 2, h / 2], uSrc: [0, 0, 1, 1], uCouleur: [...M.couleur(couleur), opacite], uClip: [0, 0, 1e6, 1e6], uDim: [l, h], uCoin: coin, uLum: lum });
    gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
  /** Le requin du club, dans le même cadre que les textes (ou dans l'espace avec `monde`). */
  logo(options = {}) {
    const [L, H] = this.cadre, { x = L / 2, y = H / 2, taille = 300, tour = 0, opacite = 1, lum = 1, monde = null } = debout(this, options);
    if (opacite <= 0 || taille <= 0) return;
    const gl = this.gl, g = this.gigue ?? [0, 0], ecran = [2 / L, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, 1, 0, -1 + g[0], 1 + g[1], 0, 1];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (!monde) gl.disable(gl.DEPTH_TEST);
    this.utiliser("carte", { uMVP: monde ? M.mul(this.cam.vp, monde) : M.suite(ecran, M.place(x, -y, 0), M.tourZ(M.rad(-tour))), uRect: [-taille / 2, -taille / 2, taille / 2, taille / 2], uSrc: [0, 0, 1, 1], uTex: this.fixes.get("logo"), uCouleur: [1, 1, 1, opacite], uClip: [0, 0, 1e6, 1e6], uMode: 1, uLum: lum });
    gl.bindVertexArray(this.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }

  // ---------- Les effets sur toute l'image ----------
  /** Un éclair blanc d'eau, au temps t0. */
  eclat(t0, force = 0.6, duree = 0.8) { const x = this.t - t0; if (x >= 0) this.effets.flash = Math.max(this.effets.flash ?? 0, force * (1 - M.borne(x / duree)) ** 2.2); }
  noir(x) { this.effets.noir = Math.max(this.effets.noir ?? 0, M.borne(x)); }
  aberration(x) { this.effets.aberr = Math.max(this.effets.aberr ?? 0, x); }
  saturation(x) { this.effets.satur = x; }
  /** À appeler avant camera() : la caméra encaisse un choc au temps t0. */
  trembler(t0, force = 1) {
    const x = this.s(this.t - t0);
    if (x < 0 || x > 1) return;
    const a = (this.tremble ??= { pos: [0, 0, 0], roulis: 0 });
    a.pos = M.plus(a.pos, [M.secousse(x, 0.9 * force, 47), M.secousse(x, 1.3 * force, 39), 0]); a.roulis += M.secousse(x, 1.6 * force, 33);
    this.aberration(0.02 * force * Math.exp(-x * 6));
  }
}
