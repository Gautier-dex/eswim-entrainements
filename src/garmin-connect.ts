/**
 * Une séance au format .json de Garmin Connect, pour l'y importer avec l'extension Chrome « Share your Garmin Connect workout »
 * (https://github.com/fulippo/share-your-garmin-workout). Le navigateur la fabrique au clic (garmin.ts), donc toujours à jour des
 * corrections des entraîneurs ; scripts/garmin-connect.mts écrit et contrôle tout le catalogue. Ici, rien qui touche à la page.
 *
 * Garmin ne documente pas ce format. Les numéros viennent de projets qui l'ont relevé dans l'éditeur de Garmin Connect :
 * DynamicsNinja/garminconnect-js, pablo-albaladejo/kaiord et gabrieldonadel/swim2garmin. Importé pour de vrai le 30 décembre 2026.
 * Les étapes sont celles du fichier FIT (partiesDe, fit.ts) : mêmes répétitions, mêmes repos, 50 au plus par entraînement.
 */
import { derouler } from "./derouler.ts";
import { metresDe, partiesDe, tenir, type Bassin, type Etape, type Noeud } from "./fit.ts";
import type { Seance } from "./types.ts";

/** Une référence de Garmin : son numéro, son nom, et sa place dans la liste. */
const ref = (quoi: string, id: number, cle: string) => ({ [`${quoi}Id`]: id, [`${quoi}Key`]: cle, displayOrder: id });

const NATATION = { sportTypeId: 4, sportTypeKey: "swimming", displayOrder: 3 };
const METRE = { unitId: 1, unitKey: "meter", factor: 100 };
const SANS_CIBLE = ref("workoutTargetType", 1, "no.target");
const DISTANCE = ref("conditionType", 3, "distance"), FOIS = ref("conditionType", 7, "iterations");
const REPOS_FIXE = ref("conditionType", 8, "fixed.rest"), BOUTON_LAP = ref("conditionType", 1, "lap.button");
const REPOS = ref("stepType", 5, "rest"), REPETER = ref("stepType", 6, "repeat");
// dans l'ordre des numéros de fit.ts, qui sont ceux du format FIT
const ALLURES = [ref("stepType", 3, "interval"), REPOS, ref("stepType", 1, "warmup"), ref("stepType", 2, "cooldown")];
const NAGES = ([[6, "free"], [2, "backstroke"], [3, "breaststroke"], [5, "fly"], [4, "drill"], [8, "mixed"], [7, "individual_medley"]] as const).map(([id, cle]) => ref("strokeType", id, cle));
const NAGE_LIBRE = ref("strokeType", 1, "any_stroke");
const MATERIELS = ["fins", "kickboard", "paddles", "pull_buoy", "snorkel"].map((cle, i) => ref("equipmentType", i + 1, cle));
const JAMBES = ref("drillType", 1, "kick"), EDUCATIF = ref("drillType", 3, "drill");

/** Longueur des textes, en octets. Le nom reste court : la montre n'en montre que le début. */
const NOM_MAX = 40, NOTE_MAX = 200;

/** Le numéro d'ordre court sur toutes les étapes, y compris dans les répétitions. */
function entrainement(noeuds: Noeud[], nom: string, bassin: Bassin) {
  let ordre = 0;
  const etape = (e: Etape) => {
    const note = tenir(e.note, NOTE_MAX);
    return {
      type: "ExecutableStepDTO",
      stepId: null,
      stepOrder: ++ordre,
      ...(note && { description: note }),
      targetType: SANS_CIBLE,
      ...(e.type === "repos"
        ? { stepType: REPOS, endCondition: e.s ? REPOS_FIXE : BOUTON_LAP, endConditionValue: e.s || null }
        : {
            stepType: ALLURES[e.allure],
            endCondition: DISTANCE,
            endConditionValue: e.m,
            strokeType: e.nage === null ? NAGE_LIBRE : NAGES[e.nage],
            ...(e.nage === 4 && { drillType: /jambes?|jb|battements|ondulations?|planche/iu.test(e.note) ? JAMBES : EDUCATIF }),
            ...(e.materiel && { equipmentType: MATERIELS[e.materiel - 1] }),
          }),
    };
  };
  const workoutSteps = noeuds.map((n) =>
    n.type !== "fois"
      ? etape(n)
      : {
          type: "RepeatGroupDTO", stepId: null, stepOrder: ++ordre, stepType: REPETER, numberOfIterations: n.n, smartRepeat: false,
          endCondition: FOIS, endConditionValue: n.n, skipLastRestStep: false, workoutSteps: n.etapes.map(etape),
        },
  );
  const longueur = { poolLength: bassin, poolLengthUnit: METRE };
  return {
    workoutName: nom, sportType: NATATION, ...longueur, estimatedDistanceInMeters: metresDe(noeuds),
    workoutSegments: [{ segmentOrder: 1, sportType: NATATION, ...longueur, workoutSteps }],
  };
}

export interface FichierConnect {
  nom: string;
  m: number;
  texte: string;
  /** une distance qui ne finit pas au mur dans ce bassin : la montre ne compte que des longueurs entières */
  horsMur: boolean;
}

/** « Pyramide en crawl (niv. 3) » → « pyramide-en-crawl-niv-3 » : pour retrouver la séance dans ses téléchargements. */
const enNomDeFichier = (t: string) => {
  const mots = tenir(t, 200).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean);
  while (mots.length > 1 && mots.join("-").length > 40) mots.pop();
  return mots.join("-");
};

/** Les fichiers d'une séance (un seul, sauf pour les plus longues). `version` : "originale", "2000" ou "1000". */
export function fichiersConnect(s: Seance, version: string, bassin: Bassin): FichierConnect[] {
  const parties = partiesDe(derouler(s), bassin), v = version === "originale" ? "" : version;
  return parties.map((noeuds, i) => {
    const partie = parties.length > 1 ? i + 1 : 0;
    const devant = partie ? `${partie}/${parties.length} ` : "", derriere = v ? ` ${v} m` : "";
    return {
      nom: ["eswim", s.id, v && `${v}m`, enNomDeFichier(s.titre), bassin === 50 && "bassin50", partie && `partie${partie}`].filter(Boolean).join("-") + ".json",
      m: metresDe(noeuds),
      texte: JSON.stringify(entrainement(noeuds, devant + tenir(s.titre, NOM_MAX - devant.length - derriere.length) + derriere, bassin), null, 1),
      horsMur: noeuds.flatMap((n) => (n.type === "fois" ? n.etapes : [n])).some((e) => e.type === "nage" && e.m % bassin !== 0),
    };
  });
}
