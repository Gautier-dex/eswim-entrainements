/**
 * Une page qui se répare toute seule. Au build, vite.config.ts (plugin « secours ») place ce script en tête de toutes les pages.
 *
 * Pendant une mise en ligne, le navigateur peut recevoir la page d'une version et chercher les fichiers d'une autre :
 * le script n'existe plus (ou pas encore) et la page reste vide. Ici, on s'en aperçoit au chargement : on jette la copie
 * hors ligne, peut-être abîmée, et on recharge. Trois essais au plus, puis un message et un bouton.
 * Il doit marcher quand rien d'autre ne marche : pas d'import, pas de feuille de style.
 */
(function () {
  var CLE = "eswim-secours";
  var ATTENTES = [0, 4000, 10000]; // ms avant chaque essai : une mise en ligne met quelques secondes à arriver partout
  var anglais = document.documentElement.dataset.langue === "en";
  var manque = false; // un script ou une feuille de style n'est pas arrivé

  addEventListener(
    "error",
    function (e) {
      var t = e.target;
      if (t && (t.tagName === "SCRIPT" || (t.tagName === "LINK" && t.rel === "stylesheet"))) manque = true;
    },
    true,
  );

  addEventListener("load", function () {
    var app = document.getElementById("app");
    var vide = !app || !app.childElementCount;
    var essais = lire();
    if (!vide && !manque) {
      if (essais) ecrire(0);
      return;
    }
    var attente = ATTENTES[essais];
    // sans sessionStorage, on ne saurait pas s'arrêter : pas de rechargement automatique
    if (attente === undefined || !ecrire(essais + 1)) return vide ? message(false) : undefined;
    if (attente && vide) message(true);
    setTimeout(function () {
      oublierLaCopie().then(recharger, recharger);
    }, attente);
  });

  function recharger() {
    location.reload();
  }

  /** Sans réseau, on garde la copie : elle ne pourrait pas être refaite. */
  function oublierLaCopie() {
    if (navigator.onLine === false || !("serviceWorker" in navigator) || !window.caches) return Promise.resolve();
    return Promise.race([
      Promise.all([
        navigator.serviceWorker.getRegistrations().then(function (l) {
          return Promise.all(l.map(function (r) { return r.unregister(); }));
        }),
        caches.keys().then(function (noms) {
          return Promise.all(noms.map(function (n) { return n.indexOf("eswim-") === 0 && caches.delete(n); }));
        }),
      ]),
      new Promise(function (fini) { setTimeout(fini, 2000); }),
    ]);
  }

  function message(patience) {
    var nuit = document.documentElement.dataset.ambiance === "nuit";
    var boite = document.getElementById("secours") || document.createElement("div");
    boite.id = "secours";
    boite.setAttribute("role", "status");
    boite.style.cssText =
      "position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:1rem;padding:1.5rem;text-align:center;" +
      "font:1.05rem/1.5 Lexend,system-ui,sans-serif;" + (nuit ? "background:#063049;color:#e4f2f7" : "background:#e4f2f7;color:#063049");
    boite.textContent = patience
      ? anglais ? "The site has just been updated. One moment, the page is reloading…" : "Le site vient d'être mis à jour. Un instant, la page se recharge…"
      : anglais ? "The page couldn't load. Check your connection, then try again." : "La page n'a pas pu se charger. Vérifie ta connexion, puis réessaie.";
    if (!patience) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = anglais ? "Reload the page" : "Recharger la page";
      b.style.cssText = "border:0;border-radius:999px;padding:.7rem 1.2rem;font:inherit;font-weight:600;cursor:pointer;" +
        (nuit ? "background:#7ddcec;color:#063049" : "background:#063049;color:#fff");
      b.onclick = function () {
        ecrire(0);
        oublierLaCopie().then(recharger, recharger);
      };
      boite.appendChild(b);
    }
    document.body.appendChild(boite);
  }

  function lire() {
    try {
      return Number(sessionStorage.getItem(CLE)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function ecrire(n) {
    try {
      if (n) sessionStorage.setItem(CLE, String(n));
      else sessionStorage.removeItem(CLE);
      return true;
    } catch (e) {
      return false;
    }
  }
})();
