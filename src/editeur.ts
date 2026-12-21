/**
 * L'éditeur des entraîneurs : modifier une séance (ou une de ses versions courtes), ou en écrire une nouvelle.
 * À chaque frappe, tout est recalculé : mètres de chaque ligne, volume de chaque bloc, total,
 * répartition des nages en %, nage principale et matériel.
 */
import type { Bloc } from "./types";
import { calculerSeance, texteVolume, volumeBloc, type SeanceCalculee } from "./calcul";
import { DIFFICULTES, ICONE_CROIX, NAGE_CLASSE, barreNages, esc, legendeNages, metres, nombre, svg } from "./commun";

export interface Brouillon {
  titre: string;
  /** le groupe SwimSwam d'origine, gardé tel quel */
  niveau: string;
  /** 0 débutant, 1 intermédiaire, 2 confirmé */
  difficulte: number;
  objectifs: string[];
  notes: string[];
  materielTexte: string;
  blocs: Bloc[];
}

export interface OptionsEditeur {
  dlg: HTMLDialogElement;
  /** « Modifier la séance », « Nouvelle séance »… */
  entete: string;
  brouillon: Brouillon;
  /** une version courte garde le niveau et les objectifs de l'originale */
  version: boolean;
  objectifsChoix: { val: string; label: string; icone: string }[];
  /** « Revenir au texte d'origine », ou « Supprimer la séance » pour une séance ajoutée */
  retablir?: { libelle: string; question: string; action: () => Promise<void> };
  enregistrer: (b: Brouillon, calc: SeanceCalculee) => Promise<void>;
  quitter: () => void;
}

const ICONE_HAUT = svg(`<path d="M6 15l6-6 6 6"/>`, 16);
const ICONE_BAS = svg(`<path d="M6 9l6 6 6-6"/>`, 16);
const ICONE_GAUCHE = svg(`<path d="M15 6l-6 6 6 6"/>`, 16);
const ICONE_DROITE = svg(`<path d="M9 6l6 6-6 6"/>`, 16);
const ICONE_POUBELLE = svg(`<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>`, 16);
const ICONE_PLUS = svg(`<path d="M12 5v14M5 12h14"/>`, 16);

let enCours: { sale: () => boolean; controleur: AbortController } | null = null;

/** Peut-on fermer l'éditeur ? Demande confirmation s'il reste des changements non enregistrés. */
export function peutQuitterEditeur(): boolean {
  if (!enCours) return true;
  if (enCours.sale() && !confirm("Quitter sans enregistrer ? Les changements seront perdus.")) return false;
  fermerEditeur();
  return true;
}

export function fermerEditeur() {
  enCours?.controleur.abort();
  enCours = null;
}

export const editeurOuvert = () => enCours !== null;

export function ouvrirEditeur(o: OptionsEditeur) {
  fermerEditeur();
  const { dlg } = o;
  const b: Brouillon = structuredClone(o.brouillon);
  if (!b.blocs.length) b.blocs.push({ titre: "", volume: "", lignes: [{ niveau: 1, texte: "" }] });
  const depart = JSON.stringify(b);
  // Les blocs dont le calcul ne retombe pas, dès l'ouverture, sur le volume écrit dans le texte d'origine
  // (une ligne que le calcul ne sait pas lire) : on les signale jusqu'à ce que les mètres collent.
  const origine = new WeakMap<Bloc, number>();
  const auDepart = calculerSeance(b.titre, b.blocs, b.notes);
  b.blocs.forEach((bl, i) => {
    const v = volumeBloc(bl.volume);
    if (v > 0 && Math.abs(auDepart.blocs[i].m - v) >= 1) origine.set(bl, v);
  });
  const controleur = new AbortController();
  enCours = { sale: () => JSON.stringify(b) !== depart, controleur };
  const ecoute = { signal: controleur.signal };

  dlg.innerHTML = `
    <article class="sheet editeur">
      <header class="sheet-head">
        <div class="sheet-head-top">
          <span class="sheet-level">${esc(o.entete)}</span>
          <button type="button" class="sheet-close" data-ed="quitter" aria-label="Fermer sans enregistrer">${ICONE_CROIX}</button>
        </div>
        <label class="ed-champ">
          <span class="ed-etiquette">Titre</span>
          <input class="ed-titre" id="detail-titre" data-champ="titre" value="${esc(b.titre)}" placeholder="Ex. : Technique crawl et pull" autocomplete="off">
        </label>
        ${
          o.version
            ? ""
            : `<div class="ed-rangee">
          <label class="ed-champ">
            <span class="ed-etiquette">Niveau</span>
            <select data-champ="difficulte">${DIFFICULTES.map((n, k) => `<option value="${k}"${k === b.difficulte ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
          </label>
        </div>
        <fieldset class="ed-objectifs">
          <legend class="ed-etiquette">Ce que la séance travaille</legend>
          <div class="opts">${o.objectifsChoix
            .map(
              (c) =>
                `<button type="button" class="opt" data-ed="objectif" data-val="${esc(c.val)}" aria-pressed="${b.objectifs.includes(c.val)}">${c.icone}${esc(c.label)}</button>`,
            )
            .join("")}</div>
        </fieldset>`
        }
      </header>

      <div class="ed-resume">
        <span class="visually-hidden" id="ed-annonce" aria-live="polite"></span>
        <div class="ed-resume-total">
          <span class="ed-etiquette">Total</span>
          <span class="sheet-dist" id="ed-dist"></span>
          <span class="sheet-fact" id="ed-principale"></span>
        </div>
        <div class="ed-resume-nages">
          <span id="ed-corde"></span>
          <ul class="legend" id="ed-legende"></ul>
        </div>
      </div>

      <div class="sheet-body">
        <p class="ed-aide">
          Écris chaque ligne comme d'habitude (« 4 × 50 dos », « 200 nl souple », « 3 × : » puis des sous-lignes) :
          les mètres, le total et les % des nages se calculent tout seuls. Si une ligne n'est pas comptée, tape ses mètres
          dans la case de droite.
        </p>
        <div class="ed-blocs" id="ed-blocs"></div>
        <button type="button" class="btn btn-ghost ed-ajout" data-ed="ajout-bloc">${ICONE_PLUS}<span>Ajouter un bloc</span></button>

        <label class="ed-champ">
          <span class="ed-etiquette">Matériel</span>
          <input data-champ="materiel" value="${esc(b.materielTexte)}" placeholder="Ex. : palmes, plaquettes (vide : rien de spécial)" autocomplete="off">
        </label>
        <label class="ed-champ">
          <span class="ed-etiquette">Consignes générales <small>(une par ligne, facultatif)</small></span>
          <textarea data-champ="notes" rows="3">${esc(b.notes.join("\n"))}</textarea>
        </label>
      </div>

      <footer class="sheet-actions ed-actions">
        ${o.retablir ? `<button type="button" class="btn btn-ghost ed-retablir" data-ed="retablir"><span>${esc(o.retablir.libelle)}</span></button>` : ""}
        <p class="ed-erreur" id="ed-erreur" role="alert"></p>
        <button type="button" class="btn btn-ghost" data-ed="quitter"><span>Annuler</span></button>
        <button type="button" class="btn" data-ed="enregistrer">Enregistrer</button>
      </footer>
    </article>`;

  const zoneBlocs = dlg.querySelector<HTMLElement>("#ed-blocs")!;

  function rendreBlocs() {
    zoneBlocs.innerHTML = b.blocs
      .map(
        (bl, i) => `
      <section class="bloc ed-bloc" data-b="${i}">
        <div class="ed-bloc-tete">
          <input class="ed-bloc-titre" data-champ="bloc-titre" value="${esc(bl.titre)}" placeholder="Nom du bloc (Échauffement, Corps…)" aria-label="Nom du bloc ${i + 1}" autocomplete="off">
          <label class="ed-rep" title="Nombre de fois que le bloc entier est nagé">
            <span>×</span><input type="number" min="1" max="20" inputmode="numeric" data-champ="rep" value="${bl.repetitions ?? 1}" aria-label="Répétitions du bloc ${i + 1}">
          </label>
          <span class="bloc-vol" data-vol></span>
          <span class="ed-outils">
            <button type="button" class="ed-icone" data-ed="monter" aria-label="Monter le bloc"${i === 0 ? " disabled" : ""}>${ICONE_HAUT}</button>
            <button type="button" class="ed-icone" data-ed="descendre" aria-label="Descendre le bloc"${i === b.blocs.length - 1 ? " disabled" : ""}>${ICONE_BAS}</button>
            <button type="button" class="ed-icone" data-ed="suppr-bloc" aria-label="Supprimer le bloc">${ICONE_POUBELLE}</button>
          </span>
        </div>
        <p class="ed-origine" data-origine hidden></p>
        <ul class="ed-lignes">
          ${bl.lignes
            .map(
              (l, j) => `
            <li class="ed-l" data-l="${j}" style="--d:${l.niveau}">
              <button type="button" class="ed-icone" data-ed="gauche" aria-label="Remonter la ligne d'un niveau"${l.niveau <= 1 ? " disabled" : ""}>${ICONE_GAUCHE}</button>
              <button type="button" class="ed-icone" data-ed="droite" aria-label="Décaler la ligne en sous-ligne"${j === 0 || l.niveau > bl.lignes[j - 1].niveau ? " disabled" : ""}>${ICONE_DROITE}</button>
              <input class="ed-texte" data-champ="texte" value="${esc(l.texte)}" placeholder="Ex. : 4 × 50 dos, 15 s récup" aria-label="Ligne ${j + 1}" autocomplete="off" enterkeyhint="next">
              <span class="ed-m">
                <input type="number" min="0" step="25" inputmode="numeric" class="ed-metres" data-champ="metres" value="${l.metres ?? ""}" aria-label="Mètres de la ligne ${j + 1} (vide : calcul automatique)">
                <span class="ed-statut"></span>
              </span>
              <button type="button" class="ed-icone" data-ed="suppr-ligne" aria-label="Supprimer la ligne">${ICONE_CROIX}</button>
            </li>`,
            )
            .join("")}
        </ul>
        <button type="button" class="link ed-ajout-ligne" data-ed="ajout-ligne">${ICONE_PLUS}Ajouter une ligne</button>
      </section>`,
      )
      .join("");
    majCalcul();
  }

  /**
   * Pour les lecteurs d'écran : le nouveau total, une seule fois, quand on s'arrête d'écrire (pas à chaque touche,
   * et pas tout le résumé, nages comprises, à chaque changement).
   */
  let totalAnnonce: number | null = null;
  let attenteAnnonce: number | undefined;
  const annoncerTotal = (m: number) => {
    clearTimeout(attenteAnnonce);
    if (totalAnnonce === null) totalAnnonce = m; // à l'ouverture : rien à annoncer
    if (m === totalAnnonce) return;
    attenteAnnonce = window.setTimeout(() => {
      totalAnnonce = m;
      dlg.querySelector("#ed-annonce")!.textContent = `Total de la séance : ${nombre(m)} mètres`;
    }, 900);
  };

  /** Recalcule tout et met à jour les nombres sur place, sans toucher aux champs (le curseur reste où il est). */
  function majCalcul() {
    const calc = calculerSeance(b.titre, b.blocs, b.notes);
    annoncerTotal(calc.distance);
    dlg.querySelector("#ed-dist")!.innerHTML = `${nombre(calc.distance)}<small>m</small>`;
    dlg.querySelector("#ed-principale")!.innerHTML = `<i class="dot ${NAGE_CLASSE[calc.nagePrincipale]}"></i>${esc(calc.nagePrincipale)}`;
    dlg.querySelector("#ed-corde")!.innerHTML = barreNages(calc.nages);
    const legende = legendeNages(calc.nages);
    dlg.querySelector("#ed-legende")!.innerHTML = legende || `<li class="legend-empty">Nage au choix ou non précisée</li>`;
    b.blocs.forEach((bl, i) => {
      const sec = zoneBlocs.querySelector<HTMLElement>(`[data-b="${i}"]`);
      if (!sec) return;
      const c = calc.blocs[i];
      const rep = Math.max(1, bl.repetitions ?? 1);
      sec.querySelector("[data-vol]")!.textContent = c.tour > 0 ? (rep > 1 ? `${texteVolume(c.tour, rep)} = ${metres(c.m)}` : metres(c.m)) : "0 m";
      const avant = origine.get(bl);
      const msg = sec.querySelector<HTMLElement>("[data-origine]")!;
      msg.hidden = avant === undefined || Math.abs(avant - c.m) < 1;
      if (!msg.hidden)
        msg.textContent = `Le texte d'origine indiquait ${metres(avant!)} pour ce bloc. Si une ligne n'est pas comptée, tape ses mètres dans sa case.`;
      bl.lignes.forEach((l, j) => {
        const li = sec.querySelector<HTMLElement>(`[data-l="${j}"]`);
        if (!li) return;
        const info = c.lignes[j];
        const champ = li.querySelector<HTMLInputElement>(".ed-metres")!;
        const statut = li.querySelector<HTMLElement>(".ed-statut")!;
        const aSous = j + 1 < bl.lignes.length && bl.lignes[j + 1].niveau > l.niveau;
        let texte = "";
        let cacher = false;
        if (info.incluse) {
          texte = "inclus";
          cacher = true;
        } else if (info.lecture?.type === "groupe" && l.metres === undefined) {
          texte = `× ${info.lecture.fois}${info.m ? ` = ${metres(info.m)}` : ""}`;
          cacher = true;
        } else if (info.lecture?.type === "aucune" && aSous && l.metres === undefined) {
          cacher = true;
        }
        champ.hidden = cacher;
        statut.hidden = !cacher;
        statut.textContent = texte;
        champ.placeholder = info.lecture?.type === "distance" ? nombre(info.lecture.m) : "—";
        li.toggleAttribute("data-manuel", l.metres !== undefined);
        li.toggleAttribute("data-zero", !cacher && l.metres === undefined && info.lecture?.type !== "distance" && l.texte.trim() !== "");
      });
    });
    return calc;
  }

  const ou = (el: HTMLElement) => {
    const bi = el.closest<HTMLElement>("[data-b]")?.dataset.b;
    const li = el.closest<HTMLElement>("[data-l]")?.dataset.l;
    return { i: bi === undefined ? -1 : Number(bi), j: li === undefined ? -1 : Number(li) };
  };

  const focaliser = (i: number, j: number, fin = false) => {
    const champ = zoneBlocs.querySelector<HTMLInputElement>(`[data-b="${i}"] [data-l="${j}"] .ed-texte`);
    if (!champ) return;
    champ.focus();
    if (fin) champ.setSelectionRange(champ.value.length, champ.value.length);
  };

  dlg.addEventListener(
    "input",
    (e) => {
      const el = e.target as HTMLInputElement;
      const champ = el.dataset.champ;
      if (!champ) return;
      const { i, j } = ou(el);
      if (champ === "titre") b.titre = el.value;
      else if (champ === "difficulte") b.difficulte = Number(el.value);
      else if (champ === "materiel") b.materielTexte = el.value;
      else if (champ === "notes") b.notes = el.value.split("\n");
      else if (champ === "bloc-titre") b.blocs[i].titre = el.value;
      else if (champ === "rep") {
        const n = Math.round(Number(el.value));
        if (n > 1) b.blocs[i].repetitions = Math.min(n, 50);
        else delete b.blocs[i].repetitions;
      } else if (champ === "texte") b.blocs[i].lignes[j].texte = el.value;
      else if (champ === "metres") {
        if (el.value === "" || Number.isNaN(Number(el.value))) delete b.blocs[i].lignes[j].metres;
        else b.blocs[i].lignes[j].metres = Math.max(0, Number(el.value));
      }
      majCalcul();
    },
    ecoute,
  );
  // le select du niveau n'envoie pas toujours « input »
  dlg.addEventListener(
    "change",
    (e) => {
      const el = e.target as HTMLSelectElement;
      if (el.dataset.champ === "difficulte") b.difficulte = Number(el.value);
    },
    ecoute,
  );

  dlg.addEventListener(
    "keydown",
    (e) => {
      const el = e.target as HTMLInputElement;
      if (!el.classList?.contains("ed-texte") && !el.classList?.contains("ed-bloc-titre")) return;
      const { i, j } = ou(el);
      const lignes = b.blocs[i].lignes;
      if (e.key === "Enter") {
        // Entrée : nouvelle ligne juste en dessous, au même niveau
        e.preventDefault();
        const niveau = j < 0 ? 1 : lignes[j].niveau;
        lignes.splice(j + 1, 0, { niveau, texte: "" });
        rendreBlocs();
        focaliser(i, j + 1);
      } else if (e.key === "Backspace" && j >= 0 && el.value === "" && lignes.length > 1) {
        // Retour arrière sur une ligne vide : on la retire et on remonte
        e.preventDefault();
        lignes.splice(j, 1);
        rendreBlocs();
        focaliser(i, Math.max(0, j - 1), true);
      } else if (e.altKey && j >= 0 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        decaler(i, j, e.key === "ArrowRight" ? 1 : -1);
        focaliser(i, j, true);
      }
    },
    ecoute,
  );

  function decaler(i: number, j: number, sens: 1 | -1) {
    const lignes = b.blocs[i].lignes;
    const max = j === 0 ? 1 : lignes[j - 1].niveau + 1;
    lignes[j].niveau = Math.min(max, Math.max(1, lignes[j].niveau + sens));
    rendreBlocs();
  }

  const erreur = (t: string) => (dlg.querySelector("#ed-erreur")!.textContent = t);

  dlg.addEventListener(
    "click",
    async (e) => {
      const bouton = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-ed]");
      if (!bouton || bouton.disabled) return;
      const { i, j } = ou(bouton);
      const action = bouton.dataset.ed;
      if (action === "objectif") {
        const v = bouton.dataset.val!;
        b.objectifs = b.objectifs.includes(v) ? b.objectifs.filter((x) => x !== v) : [...b.objectifs, v];
        bouton.setAttribute("aria-pressed", String(b.objectifs.includes(v)));
      } else if (action === "ajout-ligne") {
        const l = b.blocs[i].lignes;
        l.push({ niveau: 1, texte: "" });
        rendreBlocs();
        focaliser(i, l.length - 1);
      } else if (action === "suppr-ligne") {
        b.blocs[i].lignes.splice(j, 1);
        rendreBlocs();
        focaliser(i, Math.max(0, j - 1), true);
      } else if (action === "gauche" || action === "droite") {
        decaler(i, j, action === "droite" ? 1 : -1);
        zoneBlocs.querySelector<HTMLElement>(`[data-b="${i}"] [data-l="${j}"] [data-ed="${action}"]`)?.focus();
      } else if (action === "ajout-bloc") {
        b.blocs.push({ titre: "", volume: "", lignes: [{ niveau: 1, texte: "" }] });
        rendreBlocs();
        zoneBlocs.querySelector<HTMLInputElement>(`[data-b="${b.blocs.length - 1}"] .ed-bloc-titre`)?.focus();
      } else if (action === "suppr-bloc") {
        const bl = b.blocs[i];
        const plein = bl.lignes.some((l) => l.texte.trim());
        if (plein && !confirm(`Supprimer le bloc « ${bl.titre || "sans nom"} » et ses ${bl.lignes.length} lignes ?`)) return;
        b.blocs.splice(i, 1);
        rendreBlocs();
      } else if (action === "monter" || action === "descendre") {
        const k = action === "monter" ? i - 1 : i + 1;
        [b.blocs[i], b.blocs[k]] = [b.blocs[k], b.blocs[i]];
        rendreBlocs();
        zoneBlocs.querySelector<HTMLElement>(`[data-b="${k}"] [data-ed="${action}"]:not([disabled])`)?.focus();
      } else if (action === "quitter") {
        if (peutQuitterEditeur()) o.quitter();
      } else if (action === "retablir" && o.retablir) {
        if (!confirm(o.retablir.question)) return;
        bouton.disabled = true;
        try {
          await o.retablir.action();
          fermerEditeur();
        } catch (err) {
          erreur(String((err as Error).message ?? err));
          bouton.disabled = false;
        }
      } else if (action === "enregistrer") {
        const final = nettoyer(b);
        if (!final.titre) return erreur("Donne un titre à la séance.");
        if (!final.blocs.some((bl) => bl.lignes.length)) return erreur("Écris au moins une ligne.");
        const calc = calculerSeance(final.titre, final.blocs, final.notes);
        if (calc.distance <= 0) return erreur("Aucune distance trouvée : écris les mètres au début des lignes (« 4 × 50 dos »).");
        // le volume affiché en haut de chaque bloc suit les lignes
        final.blocs.forEach((bl, k) => {
          if (calc.blocs[k].tour > 0) bl.volume = texteVolume(calc.blocs[k].tour, bl.repetitions ?? 1);
        });
        bouton.disabled = true;
        bouton.textContent = "Enregistrement…";
        erreur("");
        try {
          await o.enregistrer(final, calc);
          fermerEditeur();
        } catch (err) {
          erreur(String((err as Error).message ?? err));
          bouton.disabled = false;
          bouton.textContent = "Enregistrer";
        }
      }
    },
    ecoute,
  );

  rendreBlocs();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (!b.titre) dlg.querySelector<HTMLInputElement>(".ed-titre")?.focus();
}

/** Retire les lignes vides et les blocs vides, et les espaces en trop. */
function nettoyer(b: Brouillon): Brouillon {
  const blocs = b.blocs
    .map((bl) => {
      const lignes = bl.lignes.filter((l) => l.texte.trim()).map((l) => ({ ...l, texte: l.texte.trim() }));
      // une sous-ligne ne peut pas descendre de plus d'un niveau sous la ligne d'au-dessus
      lignes.forEach((l, k) => (l.niveau = Math.max(1, Math.min(l.niveau, k === 0 ? 1 : lignes[k - 1].niveau + 1))));
      const res: Bloc = { titre: bl.titre.trim(), volume: bl.volume, lignes };
      if ((bl.repetitions ?? 1) > 1) res.repetitions = bl.repetitions;
      return res;
    })
    // un bloc sans ligne disparaît, sauf s'il porte une consigne d'origine (« Récup : 2 min »)
    .filter((bl) => bl.lignes.length || (bl.titre && bl.volume));
  return {
    ...b,
    titre: b.titre.trim(),
    materielTexte: b.materielTexte.trim(),
    notes: b.notes.map((n) => n.trim()).filter(Boolean),
    blocs,
  };
}
