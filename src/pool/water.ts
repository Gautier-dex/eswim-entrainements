// Eau de la piscine vue de dessus, rendue en WebGL :
// carrelage du fond, lignes noires (avec leur T près des murs), reflets de lumière (caustiques)
// et légère réfraction qui fait onduler le fond.
// La nuit, l'eau n'est plus éclairée que par des projecteurs encastrés dans les murs, un en face de chaque ligne.
// La saison (saison.ts) change un peu la lumière du jour, et la couleur des projecteurs à Halloween et à Noël.

import type { Saison } from "./saison";

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;      // taille en pixels CSS
uniform float uScale;   // pixels du canvas par pixel CSS
uniform float uTime;
uniform float uLaneH;   // hauteur d'une ligne d'eau en pixels CSS
uniform float uTop;     // décalage vertical des lignes (pixels CSS)
uniform float uWall;    // largeur du mur de chaque côté
uniform float uNuit;    // 0 le jour, 1 la nuit
uniform vec3 uJour;     // saison : teinte de la lumière du jour (1 : habituelle)
uniform vec3 uEclat;    // saison : force et couleur des caustiques le jour (1 : habituelles)
uniform vec3 uProj[3];  // saison : couleurs des projecteurs, une ligne sur deux ou sur trois
uniform float uSortes;  // combien de couleurs différentes ; 0 : tous les projecteurs en cyan

float causticField(vec2 p, float t) {
  float v = 0.0;
  vec2 q = p;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    q = r * q * 1.35 + vec2(t * 0.35, -t * 0.25);
    v += sin(q.x + sin(q.y * 1.3 + t)) * cos(q.y + cos(q.x * 1.1 - t * 0.8));
  }
  return v;
}

// couleur du projecteur de la ligne k
vec3 projecteur(float k) {
  float i = mod(k + 60.5, uSortes);
  return i < 1.0 ? uProj[0] : i < 2.0 ? uProj[1] : uProj[2];
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uScale - gl_FragCoord.y) / uScale;
  float t = uTime;

  // réfraction : le fond ondule doucement
  vec2 off = 1.3 * vec2(
    sin(p.y * 0.021 + t * 0.9) + sin((p.x + p.y) * 0.013 - t * 0.7),
    cos(p.x * 0.018 - t * 1.0) + sin((p.x - p.y) * 0.012 + t * 0.6)
  );
  vec2 q = p + off;

  // carrelage
  float tile = 22.0;
  vec2 g = abs(fract(q / tile) - 0.5);
  float grout = smoothstep(0.455, 0.5, max(g.x, g.y));
  vec3 floorCol = mix(vec3(0.93, 0.985, 0.99), vec3(0.74, 0.88, 0.91), grout * 0.55);

  // ligne noire au centre de chaque ligne d'eau, terminée par un T à 2 m du mur
  float y = q.y - uTop;
  float lane = floor(y / uLaneH);
  float cy = (lane + 0.5) * uLaneH;
  float dy = abs(y - cy);
  float lineW = max(3.0, uLaneH * 0.045);
  float poolW = uRes.x - 2.0 * uWall;
  float endX = uWall + poolW * 0.08;
  float x = q.x;
  float inLen = step(endX, x) * step(x, uRes.x - endX);
  float line = (1.0 - smoothstep(lineW - 1.0, lineW + 0.5, dy)) * inLen;
  float barHalf = uLaneH * 0.2;
  float bar = (1.0 - smoothstep(barHalf - 1.0, barHalf + 0.5, dy))
    * (1.0 - smoothstep(lineW - 1.0, lineW + 0.5, min(abs(x - endX), abs(x - (uRes.x - endX)))));
  float mark = clamp(line + bar, 0.0, 1.0);
  floorCol = mix(floorCol, vec3(0.08, 0.17, 0.24), mark * 0.85);

  // teinte de l'eau : plus profonde au centre
  float depth = 0.5 + 0.5 * sin(p.x / uRes.x * 3.14159);
  vec3 shallow = vec3(0.64, 0.91, 0.95);
  vec3 deep = vec3(0.33, 0.78, 0.87);
  vec3 tint = mix(shallow, deep, depth * 0.75);
  vec3 col = floorCol * tint;

  // caustiques
  float c = causticField(q / 120.0, t * 0.55);
  float caustic = pow(1.0 - min(abs(c) * 0.6, 1.0), 11.0);
  float c2 = causticField(q / 70.0 + 3.1, t * 0.7);
  caustic += 0.45 * pow(1.0 - min(abs(c2) * 0.6, 1.0), 12.0);
  col = col * uJour + caustic * vec3(0.22, 0.27, 0.26) * uEclat;

  // ombre douce le long des murs
  float wallShade = smoothstep(0.0, 40.0, min(p.x - uWall, uRes.x - uWall - p.x));
  col *= mix(0.8, 1.0, wallShade);

  // ---- la nuit : un projecteur dans chaque mur, en face du centre de chaque ligne ----
  if (uNuit > 0.0) {
    float face = 0.5 + 0.5 * cos(6.28318 * ((q.y - uTop) / uLaneH - 0.5)); // 1 en face d'un projecteur
    float lum = 0.0;   // lumière qui arrive au fond
    float coeur = 0.0; // le projecteur lui-même
    for (int s = 0; s < 2; s++) {
      float dx = max(s == 0 ? q.x - uWall : uRes.x - uWall - q.x, 0.0);
      float d = dx / uLaneH; // distance au mur, en largeurs de ligne
      // faisceau étroit contre le mur, qui s'ouvre et se fond avec les voisins en s'éloignant
      float faisceau = mix(1.0, pow(face, 1.0 + 9.0 / (1.0 + 2.0 * d)), exp(-0.45 * d));
      lum += faisceau * (0.75 * exp(-dx / (poolW * 0.16)) + 0.35 * exp(-dx / (poolW * 0.45)));
      coeur += exp(-d * 7.0) * pow(face, 30.0);
    }
    vec3 lumiere = vec3(0.2, 0.52, 0.62);
    vec3 reflet = vec3(0.45, 0.85, 0.95);
    vec3 lampe = vec3(0.75, 0.97, 1.0);
    if (uSortes > 0.5) {
      // projecteurs de couleur : les faisceaux voisins se mélangent, et l'eau redevient cyan vers le milieu du bassin
      float k = y / uLaneH - 0.5;
      vec3 teinte = mix(projecteur(floor(k)), projecteur(floor(k) + 1.0), smoothstep(0.2, 0.8, fract(k)));
      float loin = 1.0 - exp(-max(min(q.x - uWall, uRes.x - uWall - q.x), 0.0) / (uLaneH * 3.0));
      lumiere = mix(teinte, lumiere, loin);
      reflet = mix(0.22 + 1.1 * teinte, reflet, loin);
      lampe = 0.45 + 0.75 * teinte;
    }
    vec3 nuit = floorCol * (vec3(0.03, 0.12, 0.22) + lum * lumiere);
    nuit += caustic * (0.03 + 0.32 * lum) * reflet;
    nuit += lum * vec3(0.01, 0.035, 0.045);
    nuit += coeur * lampe;
    col = mix(col, nuit, uNuit);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export interface WaterParams {
  width: number;
  height: number;
  laneH: number;
  top: number;
  wall: number;
}

/** L'eau d'une saison : lumière du jour, caustiques, et projecteurs de la nuit (aucun : ils restent cyan). */
interface Teinte {
  jour: [number, number, number];
  eclat: [number, number, number];
  projecteurs?: number[]; // trois nombres par couleur, deux ou trois couleurs
}

const TEINTES: Record<Saison, Teinte> = {
  // Noël : rouge doux, vert doux, blanc chaud
  noel: {
    jour: [0.97, 0.985, 1.02],
    eclat: [1, 1, 1.05],
    projecteurs: [0.82, 0.15, 0.15, 0.12, 0.58, 0.26, 0.64, 0.5, 0.32],
  },
  hiver: { jour: [0.93, 0.965, 1.02], eclat: [0.9, 0.95, 1.1] },
  printemps: { jour: [1.01, 1.015, 0.995], eclat: [1.08, 1.02, 1] },
  ete: { jour: [1.07, 1.035, 0.985], eclat: [1.75, 1.45, 1.15] },
  automne: { jour: [1.03, 0.985, 0.95], eclat: [1.2, 1.02, 0.85] },
  // Halloween : orange et violet
  halloween: {
    jour: [1, 0.965, 0.965],
    eclat: [1.15, 0.98, 0.95],
    projecteurs: [0.95, 0.38, 0.05, 0.46, 0.2, 0.8],
  },
};

export class Water {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private scale = 1;
  private params: WaterParams = { width: 1, height: 1, laneH: 100, top: 0, wall: 0 };
  private saison: Teinte = { jour: [1, 1, 1], eclat: [1, 1, 1] };

  static create(canvas: HTMLCanvasElement): Water | null {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    try {
      return new Water(canvas, gl);
    } catch {
      return null;
    }
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    this.prog = prog;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uRes", "uScale", "uTime", "uLaneH", "uTop", "uWall", "uNuit", "uJour", "uEclat", "uProj", "uSortes"])
      this.u[n] = gl.getUniformLocation(prog, n);
  }

  resize(p: WaterParams, scale: number) {
    this.params = p;
    this.scale = scale;
    this.canvas.width = Math.round(p.width * scale);
    this.canvas.height = Math.round(p.height * scale);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** L'ambiance de l'eau pour la saison. Jamais appelée : l'eau de toujours. */
  teinte(saison: Saison) {
    this.saison = TEINTES[saison];
  }

  draw(time: number, nuit = 0) {
    const { gl, u, params: p, saison } = this;
    gl.useProgram(this.prog);
    gl.uniform2f(u.uRes, p.width, p.height);
    gl.uniform1f(u.uScale, this.scale);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uLaneH, p.laneH);
    gl.uniform1f(u.uTop, p.top);
    gl.uniform1f(u.uWall, p.wall);
    gl.uniform1f(u.uNuit, nuit);
    gl.uniform3fv(u.uJour, saison.jour);
    gl.uniform3fv(u.uEclat, saison.eclat);
    const proj = saison.projecteurs;
    gl.uniform1f(u.uSortes, proj ? proj.length / 3 : 0);
    if (proj) gl.uniform3fv(u.uProj, proj);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
