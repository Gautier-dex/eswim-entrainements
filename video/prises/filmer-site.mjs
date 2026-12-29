// Filme le vrai site, image par image : node video/prises/filmer-site.mjs [nom de la prise…] [--essai]
// (--essai --fin : à la vraie finesse, quand le tirage en dépend.)
// --haut : le même bassin, filmé debout pour la vidéo verticale (rangé dans « nom-haut »).
// Une prise = un fichier de video/prises/site/. --essai : une image sur 30, petite, pour régler vite.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PRISES } from "../moteur/chemins.mjs";
import { ouvrirNavigateur } from "../moteur/navigateur.mjs";

export const SITE = process.env.SITE ?? "http://127.0.0.1:5190";
export const FORMATS = {
  pc: { largeur: 1360, hauteur: 850, finesse: 2.2 },
  tel: { largeur: 412, hauteur: 852, finesse: 3, mobile: true } /* la barre d'état du téléphone, 40 de plus, est dessinée par la vidéo */,
  plein: { largeur: 1920, hauteur: 1080, finesse: 2 },
};
const IPS = 60;
const RETOUCHES = [
  [{ fichier: "/src/main.ts", texte: "import.meta.env.DEV || ADRESSE" }, "ADRESSE"],
  [{ fichier: "/src/pool/index.ts", texte: "dessin: 2," }, "dessin: 8,"],
  [{ fichier: "/src/pool/evenements.ts", texte: "this.vedette -= dt;" }, ""], // pas de vrais champions dans une vidéo du club
  // la bulle du coach passerait derrière les titres
  [{ fichier: "/src/pool/evenements.ts", texte: "c.e.dessinerBulle(ctx, nuit)" }, "0"],
  [{ fichier: "/src/pool/creneaux.ts", texte: "this.coach?.dessinerBulle(ctx, nuit)" }, "0"],
];
const HORLOGE = readFileSync(join(import.meta.dirname, "horloge.js"), "utf8");
const doux = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const sortie = (x) => 1 - (1 - x) ** 4;

export async function filmer(nom, prise, { essai = false } = {}) {
  const f = { ...FORMATS[prise.format], ...prise.taille };
  const dossier = join(PRISES, essai ? `${nom}-essai` : nom);
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  const finesse = essai && !process.argv.includes("--fin") ? 1 : f.finesse;
  const nav = await ouvrirNavigateur([`--force-device-scale-factor=${finesse}`, `--window-size=${f.largeur},${f.hauteur}`]);
  try {
    const { cdp, evaluer, aller, ecouter } = await nav.page();
    await cdp("Emulation.setDeviceMetricsOverride", { width: f.largeur, height: f.hauteur, deviceScaleFactor: 0, mobile: !!f.mobile, screenWidth: f.largeur, screenHeight: f.hauteur });
    if (f.mobile) {
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await cdp("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36" });
    }
    const debut = new Date(prise.date ?? "2026-06-16T10:12:00").getTime();
    // Le site de développement diffère du site en ligne sur un point (il montre l'essai Garmin), et dessine le bassin en
    // finesse 2 au plus : on sert à cette page-ci quelques fichiers retouchés. Le code du site ne change pas.
    ecouter(async (m) => {
      if (m.method !== "Fetch.requestPaused") return;
      const { requestId, request } = m.params;
      try {
        const { body, base64Encoded } = await cdp("Fetch.getResponseBody", { requestId });
        let code = base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body;
        for (const [de, a] of RETOUCHES) if (request.url.includes(de.fichier)) {
          if (!code.includes(de.texte)) console.error(`  ${nom} : la retouche de ${de.fichier} ne s'applique plus`);
          code = code.replace(de.texte, a);
        }
        await cdp("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/javascript" }], body: Buffer.from(code).toString("base64") });
      } catch { await cdp("Fetch.continueRequest", { requestId }).catch(() => {}); }
    });
    await cdp("Fetch.enable", { patterns: RETOUCHES.map(([de]) => ({ urlPattern: `*${de.fichier}*`, requestStage: "Response" })) });
    const vars = await prise.preparer?.();
    await cdp("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.__DEBUT=${debut};window.__GRAINE=${prise.graine ?? 7};${HORLOGE}
        if (!sessionStorage.__pret) { sessionStorage.__pret = 1; for (const [k, v] of Object.entries(${JSON.stringify(prise.memoire ?? {})})) localStorage.setItem(k, v); }
        ${prise.avant ?? ""}`,
    });
    await aller(SITE + (prise.adresse ?? "/"));
    for (let i = 0; i < 200 && !(await evaluer(`!!document.querySelector(${JSON.stringify(prise.attendre ?? ".card")})`)); i++) await new Promise((r) => setTimeout(r, 50));
    await evaluer("document.fonts.ready.then(() => 1)");
    if (prise.style) await evaluer(`document.head.append(Object.assign(document.createElement("style"), { textContent: ${JSON.stringify(prise.style)} }))`);
    await new Promise((r) => setTimeout(r, 600));
    await cdp("Page.bringToFront");
    await evaluer("__figer()");
    // Le flux d'écran du navigateur : une image à chaque changement. Un pixel qui clignote dans un coin en garantit un par pas.
    await evaluer(`(() => { const p = Object.assign(document.createElement("div"), { popover: "manual" }); p.style.cssText = "position:fixed;inset:auto 0 0 auto;width:1px;height:1px;margin:0;padding:0;border:0;background:#063049"; document.body.append(p); p.showPopover(); let n = 0; window.__pas = (ms) => { __avancer(ms); p.style.background = ++n % 2 ? "#063049" : "#07314a"; }; })()`);
    let recue = null, reveil = null;
    ecouter((m) => {
      if (m.method !== "Page.screencastFrame") return;
      cdp("Page.screencastFrameAck", { sessionId: m.params.sessionId }).catch(() => {});
      recue = m.params;
      reveil?.();
    });
    await cdp("Page.startScreencast", { format: "jpeg", quality: essai ? 75 : 94, maxWidth: 6000, maxHeight: 6000, everyNthFrame: 1 });
    // on laisse vivre le bassin avant la première image
    const avance = async (s, pas = 1000 / 30) => evaluer(`for (let i = 0; i < ${Math.round((s * 1000) / pas)}; i++) __avancer(${pas})`);
    if (prise.avance) await avance(prise.avance);

    let image = 0, depart = 0, ratees = 0;
    const pointeur = [], reperes = [];
    const souris = { x: f.largeur * 0.62, y: f.hauteur * 1.08, appui: 0, vue: 0 };
    let defile = null; // un défilement en cours : { de, a, t, duree, sel }
    const attentes = [];

    const prendre = async () => {
      const garder = !essai || image % 30 === 0;
      if (garder) {
        // la première image présentée après ce pas, jamais une plus ancienne
        const limite = Date.now() + 20000;
        while (!(recue?.metadata.timestamp * 1000 >= depart) && Date.now() < limite) await new Promise((ok) => ((reveil = ok), setTimeout(ok, 40)));
        if (!recue) throw new Error("le navigateur n'envoie pas d'image");
        if (recue.metadata.timestamp * 1000 < depart) ratees++;
        writeFileSync(join(dossier, `${String(essai ? image / 30 : image).padStart(5, "0")}.jpg`), Buffer.from(recue.data, "base64"));
      }
      pointeur.push([+(souris.x / f.largeur).toFixed(5), +(souris.y / f.hauteur).toFixed(5), souris.appui, +souris.vue.toFixed(3)]);
      image++;
    };
    /** Une image de film : le temps avance d'un soixantième de seconde. */
    const pas = async () => {
      if (defile) {
        defile.t += 1 / IPS;
        const x = Math.min(1, defile.t / defile.duree), y = defile.de + (defile.a - defile.de) * defile.courbe(x);
        await evaluer(defile.sel ? `document.querySelector(${JSON.stringify(defile.sel)}).scrollTop = ${y}` : `window.scrollTo(0, ${y})`);
        if (x >= 1) defile = null;
      }
      depart = Date.now();
      await evaluer(`__pas(${1000 / IPS})`);
      await prendre();
    };
    /** Le milieu d'un élément, en pixels de l'écran filmé (le site dessine le téléphone à 50 %). */
    const ou = async (sel, dx = 0.5, dy = 0.5) => {
      const r = await evaluer(`(() => { const e = typeof ${JSON.stringify(sel)} === "string" ? document.querySelector(${JSON.stringify(sel)}) : null; if (!e) return null; const r = e.getBoundingClientRect(), z = visualViewport.scale; return [r.left * z, r.top * z, r.width * z, r.height * z]; })()`);
      if (!r) throw new Error(`${nom} : ${sel} est introuvable dans la page`);
      return [r[0] + r[2] * dx, r[1] + r[3] * dy];
    };
    const bouger = () => f.mobile ? null : cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: souris.x, y: souris.y });
    const jeu = {
      cdp, evaluer, avance, ou, vars, format: f,
      repere: (type) => reperes.push({ t: image / IPS, type }),
      async attendre(s) { for (let i = Math.round(s * IPS); i > 0; i--) await pas(); },
      /** Déplace le curseur (ou le doigt) jusqu'à un élément, en courbe. */
      async aller(cible, s = 0.45, dx, dy) {
        const [x1, y1] = Array.isArray(cible) ? [cible[0] * f.largeur, cible[1] * f.hauteur] : await ou(cible, dx, dy);
        const x0 = souris.x, y0 = souris.y, n = Math.max(1, Math.round(s * IPS)), bombe = Math.min(40, Math.hypot(x1 - x0, y1 - y0) * 0.09);
        for (let i = 1; i <= n; i++) {
          const k = doux(i / n), b = Math.sin(k * Math.PI) * bombe;
          souris.x = x0 + (x1 - x0) * k + b * 0.4;
          souris.y = y0 + (y1 - y0) * k - b;
          souris.vue = Math.min(1, souris.vue + 0.12);
          await bouger();
          await pas();
        }
      },
      /** Appuie là où est le curseur. */
      async clic(type = "clic") {
        reperes.push({ t: image / IPS, type });
        const p = { x: souris.x, y: souris.y };
        souris.appui = 1;
        if (!f.mobile) await cdp("Input.dispatchMouseEvent", { type: "mousePressed", ...p, button: "left", clickCount: 1 });
        for (let i = 0; i < 4; i++) await pas();
        if (f.mobile) {
          // sous une horloge figée, le navigateur ne change pas toujours un toucher en clic : on clique ce qui est sous le doigt
          await evaluer(`(() => { const z = visualViewport.scale, e = document.elementFromPoint(${p.x} / z, ${p.y} / z)?.closest("a,button,input,label,summary,[data-terme]"); e?.focus({ preventScroll: true }); e?.click(); })()`);
        } else await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", ...p, button: "left", clickCount: 1 });
        souris.appui = 0;
        await pas();
      },
      async toucher(cible, s, dx, dy) { await jeu.aller(cible, s, dx, dy); await jeu.clic(); },
      cacherPointeur() { souris.vue = 0; },
      montrerPointeur(x, y) { souris.x = x * f.largeur; souris.y = y * f.hauteur; souris.vue = 1; },
      /** Fait défiler la page (ou un élément), sans attendre la fin. */
      async defiler(a, duree = 0.8, { sel, courbe = sortie } = {}) {
        const de = await evaluer(sel ? `document.querySelector(${JSON.stringify(sel)}).scrollTop` : "window.scrollY");
        defile = { de, a: typeof a === "string" ? de + parseFloat(a) : a, t: 0, duree, sel, courbe };
      },
      async taper(texte, s = 0.07) {
        for (const c of texte) {
          reperes.push({ t: image / IPS, type: "touche" });
          await cdp("Input.insertText", { text: c });
          await jeu.attendre(s);
        }
      },
      js: evaluer,
    };
    // deux pas pour rien : le flux d'écran commence par une image d'avant
    for (let i = 0; i < 2; i++) { await evaluer(`__pas(${1000 / IPS})`); await new Promise((ok) => setTimeout(ok, 700)); }
    await prise.jouer(jeu);
    if (prise.duree) while (image < prise.duree * IPS) await pas();
    writeFileSync(join(dossier, "prise.json"), JSON.stringify({ nom, images: image, ips: IPS, largeur: Math.round(f.largeur * finesse), hauteur: Math.round(f.hauteur * finesse), mobile: !!f.mobile, pointeur, reperes }));
    console.log(`${nom} : ${image} images (${(image / IPS).toFixed(1)} s)${ratees ? `, ${ratees} répétées` : ""}`);
  } finally {
    await nav.fermer();
  }
}

if (process.argv[1] === import.meta.filename) {
  // --graine=23 : un autre tirage (nageurs, requin…) de la même prise, rangé à part
  const haut = process.argv.includes("--haut"), graine = process.argv.find((a) => a.startsWith("--graine="))?.slice(9);
  const args = process.argv.slice(2), essai = args.includes("--essai"), noms = args.filter((a) => !a.startsWith("--"));
  const toutes = readdirSync(join(import.meta.dirname, "site")).map((n) => n.replace(/\.mjs$/, ""));
  const file = noms.length ? noms : toutes;
  // plusieurs navigateurs à la fois : chaque prise a le sien
  await Promise.all(Array.from({ length: Math.min(+(process.env.EN_MEME_TEMPS ?? 4), file.length) }, async () => {
    for (let nom; (nom = file.shift()); ) {
      try {
        let prise = (await import(`./site/${nom}.mjs`)).default;
        if (haut) { if (!prise.haut) throw new Error("cette prise n'existe pas debout"); prise = { ...prise, taille: prise.haut, graine: prise.haut.graine ?? prise.graine }; nom += "-haut"; }
        await filmer(graine ? `${nom}-${graine}` : nom, graine ? { ...prise, graine: +graine } : prise, { essai });
      }
      catch (e) { console.error(`${nom} : ${e.message}`); process.exitCode = 1; }
    }
  }));
}
