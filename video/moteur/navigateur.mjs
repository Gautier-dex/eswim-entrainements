// Un Chromium piloté directement par son protocole (CDP) : rien à installer, node sait déjà parler en WebSocket.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "./chemins.mjs";

export async function ouvrirNavigateur(options = []) {
  const profil = mkdtempSync(join(tmpdir(), "eswim-video-"));
  const p = spawn(chromium(), [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", "--ignore-gpu-blocklist", "--use-angle=d3d11",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    "--disable-features=Translate,CalculateNativeWinOcclusion", ...options, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const adresse = await new Promise((ok, non) => {
    let texte = "";
    p.stderr.on("data", (d) => {
      texte += d;
      const m = texte.match(/ws:\/\/\S+/);
      if (m) ok(m[0]);
    });
    p.on("exit", () => non(new Error("Chromium s'est fermé : " + texte.slice(-400))));
  });
  p.stderr.resume();
  process.on("exit", () => p.kill()); // jamais de navigateur oublié, même après une erreur

  const ws = new WebSocket(adresse);
  await new Promise((ok, non) => ((ws.onopen = ok), (ws.onerror = non)));
  let n = 0;
  const attentes = new Map(), ecoutes = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const a = attentes.get(m.id);
      attentes.delete(m.id);
      if (m.error) a?.non(new Error(`${a.methode} : ${m.error.message}`));
      else a?.ok(m.result);
    } else for (const f of ecoutes.get(m.sessionId ?? "") ?? []) f(m);
  };
  const envoyer = (methode, params = {}, sessionId) =>
    new Promise((ok, non) => {
      attentes.set(++n, { ok, non, methode });
      ws.send(JSON.stringify({ id: n, method: methode, params, sessionId }));
    });

  async function page() {
    const { targetId } = await envoyer("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await envoyer("Target.attachToTarget", { targetId, flatten: true });
    const cdp = (m, p) => envoyer(m, p, sessionId);
    const ecouter = (f) => ecoutes.set(sessionId, [...(ecoutes.get(sessionId) ?? []), f]);
    const evaluer = async (expression) => {
      const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await Promise.all([cdp("Page.enable"), cdp("Runtime.enable")]);
    ecouter((m) => {
      if (m.method === "Runtime.exceptionThrown") console.error("  page :", m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) console.error("  page :", m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 1500));
    });
    const aller = async (url) => {
      const charge = new Promise((ok) => ecouter((m) => m.method === "Page.loadEventFired" && ok()));
      await cdp("Page.navigate", { url });
      await charge;
    };
    return { cdp, evaluer, aller, ecouter, fermer: () => envoyer("Target.closeTarget", { targetId }) };
  }

  const fermer = async () => {
    await envoyer("Browser.close").catch(() => {});
    await new Promise((ok) => (p.exitCode !== null ? ok() : (p.on("exit", ok), setTimeout(ok, 3000))));
    p.kill();
    ws.close();
    try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows garde parfois un fichier un instant */ }
  };
  return { page, fermer };
}
