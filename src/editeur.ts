/**
 * L'éditeur des entraîneurs : modifier une séance (ou une de ses versions courtes), ou en écrire une nouvelle.
 * À chaque frappe, tout est recalculé : mètres de chaque ligne, volume de chaque bloc, total,
 * répartition des nages en %, nage principale et matériel.
 */
import type { Bloc } from "./types";
import { calculerSeance, lireDansBloc, metresTour, texteVolume, titreTours, volumeBloc, type SeanceCalculee } from "./calcul";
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
  /** Un entraîneur qui corrige la séance d'un nageur peut lui écrire un mot, au-dessus des blocs. */
  mot?: { etiquette: string; placeholder: string };
  /** « Enregistrer », sauf mention contraire. */
  bouton?: string;
  enregistrer: (b: Brouillon, calc: SeanceCalculee, mot: string) => Promise<void>;
  quitter: () => void;
}

const ICONE_HAUT = svg(`<path d="M6 15l6-6 6 6"/>`, 16);
const ICONE_BAS = svg(`<path d="M6 9l6 6 6-6"/>`, 16);
const ICONE_GAUCHE = svg(`<path d="M15 6l-6 6 6 6"/>`, 16);
const ICONE_DROITE = svg(`<path d="M9 6l6 6-6 6"/>`, 16);
const ICONE_POUBELLE = svg(`<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>`, 16);
const ICONE_POIGNEE = svg(`<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>`, 16);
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
  /** les titres de tours (« 5 × 350 : ») dont les mètres suivent les lignes du dessous */
  const suivis = new WeakSet<Ligne>();
  suivreTours(b.blocs, suivis);
  const depart = JSON.stringify(b);
  const BOUTON = o.bouton ?? "Enregistrer";
  const mot = () => dlg.querySelector<HTMLTextAreaElement>("#ed-mot")?.value.trim() ?? "";
  // Les blocs dont le calcul ne retombe pas, dès l'ouverture, sur le volume écrit dans le texte d'origine
  // (une ligne que le calcul ne sait pas lire) : on les signale jusqu'à ce que les mètres collent.
  const origine = new WeakMap<Bloc, number>();
  const auDepart = calculerSeance(b.titre, b.blocs, b.notes);
  b.blocs.forEach((bl, i) => {
    const v = volumeBloc(bl.volume);
    if (v > 0 && Math.abs(auDepart.blocs[i].m - v) >= 1) origine.set(bl, v);
  });
  const controleur = new AbortController();
  enCours = { sale: () => JSON.stringify(b) !== depart || !!mot(), controleur };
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
        ${
          o.mot
            ? `<label class="ed-champ ed-mot"><span class="ed-etiquette">${esc(o.mot.etiquette)}</span>
          <textarea id="ed-mot" rows="3" maxlength="1000" placeholder="${esc(o.mot.placeholder)}"></textarea></label>`
            : ""
        }
        <div class="ed-aide">
          <p>
            Écris chaque ligne comme d'habitude (« 4 × 50 dos », « 200 crawl souple ») : les mètres, le total et les % des nages
            se calculent tout seuls. Si une ligne n'est pas comptée, tape ses mètres dans la case de droite.
          </p>
          <ul>
            <li><b class="ed-aide-ic">${ICONE_DROITE}</b><span><b>Détailler une ligne :</b> écris « 600 », puis « 200 dos », « 200 brasse », « 200 crawl » en dessous, et décale-les avec la flèche : elles sont comprises dans les 600. </span></li>
            <li><b class="ed-aide-ic">×</b><span><b>Faire des tours :</b> écris « 5 × : », puis les lignes du tour en dessous, décalées avec la flèche. Les mètres d'un tour s'écrivent tout seuls : « 5 × 350 : ».</span></li>
            <li><b class="ed-aide-ic">${ICONE_POIGNEE}</b><span><b>Changer l'ordre :</b> attrape la poignée et fais glisser la ligne, même dans un autre bloc, ou utilise les flèches haut et bas. Ses sous-lignes la suivent.</span></li>
          </ul>
        </div>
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
        <button type="button" class="btn" data-ed="enregistrer">${esc(BOUTON)}</button>
      </footer>
    </article>`;

  const zoneBlocs = dlg.querySelector<HTMLElement>("#ed-blocs")!;

  function rendreBlocs() {
    suivreTours(b.blocs, suivis);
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
              <button type="button" class="ed-icone ed-poignee" data-ed="poignee" aria-label="Déplacer la ligne ${j + 1} : fais-la glisser, ou flèches haut et bas du clavier" title="Fais glisser pour déplacer">${ICONE_POIGNEE}</button>
              <button type="button" class="ed-icone" data-ed="gauche" aria-label="Ramener la ligne vers la gauche" title="Ramener vers la gauche"${l.niveau <= 1 ? " disabled" : ""}>${ICONE_GAUCHE}</button>
              <button type="button" class="ed-icone" data-ed="droite" aria-label="Décaler en sous-ligne : elle détaille la ligne du dessus" title="Décaler : détaille la ligne du dessus"${j === 0 || l.niveau > bl.lignes[j - 1].niveau ? " disabled" : ""}>${ICONE_DROITE}</button>
              <input class="ed-texte" data-champ="texte" value="${esc(l.texte)}" placeholder="Ex. : 4 × 50 dos, 15 s récup" aria-label="Ligne ${j + 1}" autocomplete="off" enterkeyhint="next">
              <span class="ed-m">
                <input type="number" min="0" step="25" inputmode="numeric" class="ed-metres" data-champ="metres" value="${l.metres ?? ""}" aria-label="Mètres de la ligne ${j + 1} (vide : calcul automatique)">
                <span class="ed-statut"></span>
              </span>
              <button type="button" class="ed-icone" data-ed="ligne-haut" aria-label="Monter la ligne" title="Monter la ligne"${j === 0 ? " disabled" : ""}>${ICONE_HAUT}</button>
              <button type="button" class="ed-icone" data-ed="ligne-bas" aria-label="Descendre la ligne" title="Descendre la ligne"${finGroupe(bl.lignes, j) >= bl.lignes.length ? " disabled" : ""}>${ICONE_BAS}</button>
              <button type="button" class="ed-icone" data-ed="suppr-ligne" aria-label="Supprimer la ligne" title="Supprimer la ligne">${ICONE_CROIX}</button>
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
  // enregistré juste après la dernière frappe : l'éditeur n'est plus là pour l'annonce
  controleur.signal.addEventListener("abort", () => clearTimeout(attenteAnnonce), { once: true });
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
        // « 5 × 350 : » a pu être mis à jour d'après ses sous-lignes
        const ecrit = li.querySelector<HTMLInputElement>(".ed-texte")!;
        if (ecrit.value !== l.texte) ecrit.value = l.texte;
        const champ = li.querySelector<HTMLInputElement>(".ed-metres")!;
        const statut = li.querySelector<HTMLElement>(".ed-statut")!;
        const aSous = j + 1 < bl.lignes.length && bl.lignes[j + 1].niveau > l.niveau;
        let texte = "";
        let cacher = false;
        if (info.incluse) {
          texte = "inclus";
          cacher = true;
        } else if (info.lecture?.type === "groupe" && l.metres === undefined) {
          texte = info.m ? `= ${metres(info.m)}` : `× ${info.lecture.fois}`;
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
      // on ne touche pas à la ligne qu'on est en train d'écrire
      suivreTours(b.blocs, suivis, champ === "texte" ? b.blocs[i].lignes[j] : undefined);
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
      // la ligne est écrite : « 5 × : » prend les mètres de son tour
      else if (el.dataset.champ === "texte" && suivreTours(b.blocs, suivis)) majCalcul();
    },
    ecoute,
  );

  dlg.addEventListener(
    "keydown",
    (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset?.ed === "poignee" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const { i, j } = ou(el);
        const place = deplacer(i, j, e.key === "ArrowUp" ? -1 : 1);
        if (place !== null) bouton(i, place, "poignee")?.focus();
        return;
      }
      if (!el.classList?.contains("ed-texte") && !el.classList?.contains("ed-bloc-titre")) return;
      const { i, j } = ou(el);
      const lignes = b.blocs[i].lignes;
      if (e.altKey && j >= 0 && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        // Alt + flèche haut ou bas : la ligne change de place, le curseur la suit
        e.preventDefault();
        const place = deplacer(i, j, e.key === "ArrowUp" ? -1 : 1);
        if (place !== null) focaliser(i, place, true);
      } else if (e.key === "Enter") {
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

  const bouton = (i: number, j: number, action: string) =>
    zoneBlocs.querySelector<HTMLButtonElement>(`[data-b="${i}"] [data-l="${j}"] [data-ed="${action}"]`);

  /** Un éclair sur les lignes qui viennent de changer de place, et l'annonce pour les lecteurs d'écran. */
  const montrerDeplacement = (i: number, j: number, n: number) => {
    for (let k = j; k < j + n; k++) zoneBlocs.querySelector(`[data-b="${i}"] [data-l="${k}"]`)?.classList.add("ed-l-posee");
    dlg.querySelector("#ed-annonce")!.textContent = `Ligne déplacée en position ${j + 1}${b.blocs[i].titre ? ` du bloc ${b.blocs[i].titre}` : ""}`;
  };

  /** Monte ou descend une ligne d'un cran, avec ses sous-lignes. Rend sa nouvelle place, ou null si elle est au bout. */
  function deplacer(i: number, j: number, sens: 1 | -1): number | null {
    const lignes = b.blocs[i].lignes;
    const fin = finGroupe(lignes, j);
    let vers: number;
    if (sens < 0) {
      if (j === 0) return null;
      // au-dessus de sa voisine du même niveau (et de ses sous-lignes), ou de la ligne qu'elle détaillait
      vers = j - 1;
      while (vers > 0 && lignes[vers].niveau > lignes[j].niveau) vers--;
    } else {
      if (fin >= lignes.length) return null;
      // en dessous de sa voisine, sous-lignes comprises ; au bout d'un détail, elle passe dans celui de la ligne suivante
      vers = lignes[fin].niveau < lignes[j].niveau ? fin + 1 : finGroupe(lignes, fin);
    }
    const place = poser(i, j, i, vers);
    rendreBlocs();
    montrerDeplacement(i, place, fin - j);
    return place;
  }

  /** Pose la ligne j du bloc i, et ses sous-lignes, avant la ligne `vers` du bloc `dans`. Rend sa nouvelle place. */
  function poser(i: number, j: number, dans: number, vers: number): number {
    const n = finGroupe(b.blocs[i].lignes, j) - j;
    const groupe = b.blocs[i].lignes.splice(j, n);
    const cible = b.blocs[dans].lignes;
    const k = dans === i && vers > j ? vers - n : vers;
    const decalage = niveauPose(cible, k, groupe[0].niveau) - groupe[0].niveau;
    groupe.forEach((l) => (l.niveau = Math.max(1, l.niveau + decalage)));
    cible.splice(k, 0, ...groupe);
    // un détail dont la première ligne est partie : ses sous-lignes remontent d'un cran si besoin
    for (const x of new Set([b.blocs[i].lignes, cible])) x.forEach((l, q) => (l.niveau = Math.min(l.niveau, q === 0 ? 1 : x[q - 1].niveau + 1)));
    return k;
  }

  /** Glisser une ligne par sa poignée, à la souris ou au doigt : elle suit le pointeur, un trait montre où elle se posera. */
  function glisser(e: PointerEvent, poignee: HTMLElement) {
    const { i, j } = ou(poignee);
    const fin = finGroupe(b.blocs[i].lignes, j);
    const rangs = [...zoneBlocs.querySelectorAll<HTMLElement>(".ed-l")].map((el) => ({ el, ...ou(el) }));
    const prises = rangs.filter((r) => r.i === i && r.j >= j && r.j < fin);
    const autres = rangs.filter((r) => !prises.includes(r));
    const trait = document.createElement("div");
    trait.className = "ed-trait";
    trait.hidden = true;
    zoneBlocs.append(trait);
    poignee.setPointerCapture(e.pointerId);
    const departY = e.clientY + dlg.scrollTop;
    let y = e.clientY;
    let bouge = false;
    let cible: { i: number; vers: number } | null = null;
    let image = 0;

    const suivre = () => {
      image = 0;
      const dy = y + dlg.scrollTop - departY;
      if (!bouge && Math.abs(dy) < 4) return;
      if (!bouge) {
        bouge = true;
        zoneBlocs.classList.add("ed-glisse");
        prises.forEach((r) => r.el.classList.add("ed-l-prise"));
      }
      prises.forEach((r) => (r.el.style.transform = `translateY(${dy}px)`));
      // la place : devant la première ligne dont le milieu est sous le pointeur, dans le bloc survolé (ou le plus proche)
      const blocs = [...zoneBlocs.querySelectorAll<HTMLElement>(".ed-bloc")];
      const survole = Math.max(0, blocs.findIndex((x, k) => y < x.getBoundingClientRect().bottom || k === blocs.length - 1));
      const ici = autres.filter((r) => r.i === survole);
      const apres = ici.find((r) => {
        const c = r.el.getBoundingClientRect();
        return y < c.top + c.height / 2;
      });
      const reste = b.blocs[survole].lignes.length;
      cible = { i: survole, vers: apres ? apres.j : reste };
      // le trait se met au-dessus de cette ligne, ou sous la dernière
      const zone = zoneBlocs.getBoundingClientRect();
      const repere = apres ?? ici.at(-1);
      const liste = blocs[survole].querySelector(".ed-lignes")!.getBoundingClientRect();
      const haut = !repere ? liste.top : apres ? apres.el.getBoundingClientRect().top - 2 : repere.el.getBoundingClientRect().bottom + 1;
      const sansPrises = b.blocs[survole].lignes.filter((_, q) => survole !== i || q < j || q >= fin);
      const rang = survole === i && cible.vers > j ? Math.max(j, cible.vers - (fin - j)) : cible.vers;
      trait.hidden = false;
      trait.style.top = `${haut - zone.top}px`;
      trait.style.setProperty("--d", String(niveauPose(sansPrises, rang, b.blocs[i].lignes[j].niveau)));
      // près des bords, la fiche défile toute seule
      const cadre = dlg.getBoundingClientRect();
      const pas = y < cadre.top + 140 ? -10 : y > cadre.bottom - 110 ? 10 : 0;
      if (pas) {
        const avant = dlg.scrollTop;
        dlg.scrollTop += pas;
        if (dlg.scrollTop !== avant) image = requestAnimationFrame(suivre);
      }
    };
    const bouger = (ev: PointerEvent) => {
      y = ev.clientY;
      if (!image) image = requestAnimationFrame(suivre);
    };
    const finir = (garder: boolean) => {
      // le dernier mouvement compte, même lâché avant l'image suivante
      if (garder && image) suivre();
      cancelAnimationFrame(image);
      arret.abort();
      trait.remove();
      zoneBlocs.classList.remove("ed-glisse");
      prises.forEach((r) => {
        r.el.classList.remove("ed-l-prise");
        r.el.style.transform = "";
      });
      if (!garder || !bouge || !cible) return;
      // lâchée là où elle était : rien ne change
      if (cible.i === i && cible.vers >= j && cible.vers <= fin) return;
      const place = poser(i, j, cible.i, cible.vers);
      rendreBlocs();
      montrerDeplacement(cible.i, place, fin - j);
      bouton(cible.i, place, "poignee")?.focus({ preventScroll: true });
    };
    const arret = new AbortController();
    controleur.signal.addEventListener("abort", () => arret.abort(), { once: true, signal: arret.signal });
    const ecouteGlisse = { signal: arret.signal };
    poignee.addEventListener("pointermove", bouger, ecouteGlisse);
    poignee.addEventListener("pointerup", () => finir(true), ecouteGlisse);
    poignee.addEventListener("pointercancel", () => finir(false), ecouteGlisse);
    // Échap : on repose la ligne où elle était, sans fermer la fiche
    window.addEventListener(
      "keydown",
      (ev) => {
        if (ev.key !== "Escape") return;
        ev.preventDefault();
        ev.stopPropagation();
        finir(false);
      },
      { ...ecouteGlisse, capture: true },
    );
  }

  dlg.addEventListener(
    "pointerdown",
    (e) => {
      const poignee = (e.target as HTMLElement).closest<HTMLElement>("[data-ed=poignee]");
      if (!poignee || e.button !== 0 || !e.isPrimary) return;
      glisser(e, poignee);
    },
    ecoute,
  );

  const erreur = (t: string) => (dlg.querySelector("#ed-erreur")!.textContent = t);

  dlg.addEventListener(
    "click",
    async (e) => {
      const clique = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-ed]");
      if (!clique || clique.disabled) return;
      const { i, j } = ou(clique);
      const action = clique.dataset.ed;
      if (action === "objectif") {
        const v = clique.dataset.val!;
        b.objectifs = b.objectifs.includes(v) ? b.objectifs.filter((x) => x !== v) : [...b.objectifs, v];
        clique.setAttribute("aria-pressed", String(b.objectifs.includes(v)));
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
        bouton(i, j, action)?.focus();
      } else if (action === "ligne-haut" || action === "ligne-bas") {
        const place = deplacer(i, j, action === "ligne-haut" ? -1 : 1);
        if (place === null) return;
        // au bout de la liste, le bouton est grisé : le clavier passe à l'autre flèche
        const suite = bouton(i, place, action)!;
        (suite.disabled ? bouton(i, place, action === "ligne-haut" ? "ligne-bas" : "ligne-haut") : suite)?.focus();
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
        clique.disabled = true;
        try {
          await o.retablir.action();
          fermerEditeur();
        } catch (err) {
          erreur(String((err as Error).message ?? err));
          clique.disabled = false;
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
        clique.disabled = true;
        clique.textContent = o.bouton ? "Envoi…" : "Enregistrement…";
        erreur("");
        try {
          await o.enregistrer(final, calc, mot());
          fermerEditeur();
        } catch (err) {
          erreur(String((err as Error).message ?? err));
          clique.disabled = false;
          clique.textContent = BOUTON;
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

type Ligne = Bloc["lignes"][number];

/**
 * Écrit les mètres d'un tour dans son titre : « 5 × : » devient « 5 × 350 : », et ces 350 suivent quand une ligne du tour
 * change. Un titre où l'entraîneur a tapé un autre nombre est laissé tel quel, comme la ligne `enFrappe`.
 * Rend vrai si un titre a changé.
 */
function suivreTours(blocs: Bloc[], suivis: WeakSet<Ligne>, enFrappe?: Ligne): boolean {
  let change = false;
  for (const bl of blocs)
    // de bas en haut : un tour dans un tour est à jour avant celui qui le contient
    for (let j = bl.lignes.length - 1; j >= 0; j--) {
      const l = bl.lignes[j];
      if (l === enFrappe) {
        suivis.delete(l);
        continue;
      }
      if (finGroupe(bl.lignes, j) === j + 1 || l.metres !== undefined) continue;
      if (lireDansBloc(bl, j).type === "groupe") suivis.add(l);
      if (!suivis.has(l)) continue;
      const titre = titreTours(l.texte, metresTour(bl, j));
      if (titre === null || titre === l.texte) continue;
      l.texte = titre;
      change = true;
    }
  return change;
}

/** Où finit une ligne avec ses sous-lignes : la place de la première ligne qui n'en fait plus partie. */
function finGroupe(lignes: Bloc["lignes"], j: number): number {
  let k = j + 1;
  while (k < lignes.length && lignes[k].niveau > lignes[j].niveau) k++;
  return k;
}

/**
 * Le niveau d'une ligne posée à la place k : le sien, mais pas plus d'un cran sous la ligne d'au-dessus ; et posée au milieu
 * d'un détail, elle en fait partie (sinon elle prendrait les sous-lignes d'une autre).
 */
function niveauPose(lignes: Bloc["lignes"], k: number, niveau: number): number {
  const max = k > 0 ? lignes[k - 1].niveau + 1 : 1;
  return Math.min(max, Math.max(niveau, k > 0 ? (lignes[k]?.niveau ?? 1) : 1));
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
