"""Importe les séances du fichier Word vers public/data/seances.json.

Usage : py scripts/import_docx.py "chemin/vers/Entrainements.docx"

Structure attendue du Word :
  Titre 1 = niveau, Titre 2 = tranche de distance, Titre 3 = « n : titre » ;
  paragraphes « Bloc : volume » puis lignes indentées par tabulations ;
  « Total : N m » en fin de séance.
"""
import json
import re
import sys
from pathlib import Path

import docx

NBSP = "\xa0"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "seances.json"

NAGES = {
    "crawl": r"\b(cr|crawl|nl)\b",
    "dos": r"\bdos\b",
    "brasse": r"\b(br|brasse)\b",
    "papillon": r"\b(pap|papillon)\b",
    "4 nages": r"(\b4n\b|4 nages|quatre nages)",
    "spécialité": r"\b(spé|spécialité|spe)\b",
}

OBJECTIFS = {
    "Endurance": r"endurance|aérobie|\bfond\b|demi-fond|volume|eau libre|pyramide",
    "Seuil / lactique": r"seuil|lactique|tolérance",
    "Vitesse / sprint": r"sprint|vitesse|à fond|explosi|maximaux|puissance|rapide",
    "Allure course": r"allure|course|spé course|meilleurs temps|temps objectif",
    "Technique": r"technique|éducatif|educ|amplitude|position|respiration|coups de bras|godille|swolf|bases",
    "Jambes": r"jambes|battements",
    "Départs, virages, coulées": r"départ|virage|coulée|relais|arrivée",
    "Récupération": r"récup",
    "Affûtage": r"affûtage|championnat|avant compétition",
}

MATERIEL = {
    "Palmes": r"palmes",
    "Plaquettes": r"plaquettes",
    "Pull-buoy": r"\bpull\b",
    "Tuba": r"tuba",
    # « 100 jb dos sans planche » : pas de planche (même règle que src/calcul.ts)
    "Planche": r"(?<!sans )planche",
    "Balle": r"\bballe\b",
}

HEADER_RE = re.compile(r"^(?P<titre>[^\t].*?)\s*" + NBSP + r"?:\s*(?P<reste>.*)$")
TOTAL_RE = re.compile(r"^Total\s*" + NBSP + r"?:\s*(\d[\d\s" + NBSP + r"]*(?:,\d+)?)\s*m")
DIST_RE = re.compile(r"^(?:(\d+)\s*[×x]\s*)?(\d+)\b(?!\s*(min|s\b|sec))")
MULT_RE = re.compile(r"^(\d+)\s*[×x]\s*\d+\s*m")


def find_all(patterns: dict, text: str) -> list[str]:
    low = text.lower()
    return [k for k, p in patterns.items() if re.search(p, low)]


def slug_niveau(n: str) -> str:
    return re.sub(r"[^a-z]+", "-", n.lower().encode("ascii", "ignore").decode()).strip("-")


def new_seance(numero, titre, niveau, niveau_index, tranche):
    return {
        "numero": numero,
        "titre": titre,
        "niveau": niveau,
        "niveauIndex": niveau_index,
        "tranche": tranche,
        "distance": None,
        "notes": [],
        "blocs": [],
    }


def nage_meters(seance) -> dict:
    """Répartit les mètres de chaque ligne entre les nages citées."""
    meters = {k: 0.0 for k in NAGES}
    for bloc in seance["blocs"]:
        mult = bloc.get("repetitions", 1)
        lignes = bloc["lignes"]
        compte_jusqua = 0  # profondeur d'une ligne parent déjà comptée
        for i, l in enumerate(lignes):
            text = l["texte"]
            if compte_jusqua and l["niveau"] > compte_jusqua:
                continue  # sous-ligne d'une ligne déjà comptée
            compte_jusqua = 0
            m = DIST_RE.match(text)
            if not m:
                continue
            compte_jusqua = l["niveau"]
            reps = int(m.group(1) or 1)
            dist = int(m.group(2))
            if dist > 3000 or dist < 10:
                continue
            total = reps * dist * mult
            nages = find_all(NAGES, text)
            if not nages:
                # les nages sont précisées dans les sous-lignes
                enfants = []
                for e in lignes[i + 1:]:
                    if e["niveau"] <= l["niveau"]:
                        break
                    enfants.append(e["texte"])
                nages = find_all(NAGES, " ".join(enfants))
            for n in nages:
                meters[n] += total / len(nages)
    return meters


TITRE_NAGES = {
    "Crawl": r"\b(crawl|cr|nl)\b",
    "Dos": r"\bdos\b",
    "Brasse": r"\bbrasse\b",
    "Papillon": r"\b(pap|papillon)\b",
    "4 nages": r"(\b4n\b|4 nages|quatre nages)",
}


def nage_principale(parts: dict, titre: str) -> str:
    # une seule nage citée dans le titre : c'est elle qui prime
    dans_titre = find_all(TITRE_NAGES, titre)
    if len(dans_titre) == 1:
        return dans_titre[0]
    total = sum(parts.values())
    if total == 0:
        return "Mixte"
    share = {k: v / total for k, v in parts.items()}
    if all(share[n] >= 0.12 for n in ("crawl", "dos", "brasse", "papillon")):
        return "4 nages"
    best = max(share, key=share.get)
    if best == "4 nages" or share[best] < 0.45:
        return "4 nages" if share["4 nages"] >= 0.3 else "Mixte"
    return {"crawl": "Crawl", "dos": "Dos", "brasse": "Brasse",
            "papillon": "Papillon", "spécialité": "Spécialité"}[best]


def parse(path: str) -> list[dict]:
    d = docx.Document(path)
    seances = []
    niveau = tranche = None
    niveaux = []
    cur = None
    bloc = None
    for p in d.paragraphs:
        style = p.style.name
        text = p.text.rstrip()
        if style == "Heading 1":
            niveau = text.strip()
            niveaux.append(niveau)
            continue
        if style == "Heading 2":
            tranche = text.strip()
            continue
        if style == "Heading 3" and text.strip():
            m = re.match(r"^(\d+)\s*" + NBSP + r"?:\s*(.+)$", text.strip())
            numero, titre = (int(m.group(1)), m.group(2)) if m else (len(seances) + 1, text)
            cur = new_seance(numero, titre, niveau, len(niveaux) - 1, tranche)
            seances.append(cur)
            bloc = None
            continue
        if cur is None or not text.strip() or style.startswith("Heading"):
            continue
        if text.startswith("\t"):
            depth = len(text) - len(text.lstrip("\t"))
            ligne = {"niveau": depth, "texte": text.strip()}
            if bloc is None:
                bloc = {"titre": "", "volume": "", "lignes": []}
                cur["blocs"].append(bloc)
            bloc["lignes"].append(ligne)
            continue
        t = TOTAL_RE.match(text)
        if t:
            entier = t.group(1).split(",")[0]
            cur["distance"] = round(float(re.sub(r"\D", "", entier) + "." + (t.group(1).split(",") + ["0"])[1]))
            bloc = None
            continue
        h = HEADER_RE.match(text)
        if h and len(h.group("titre")) <= 60 and not h.group("titre").endswith("."):
            titre, reste = h.group("titre").strip(), h.group("reste").strip()
            if titre == "Matériel":
                cur["materielTexte"] = reste
                continue
            bloc = {"titre": titre, "volume": reste, "lignes": []}
            mm = MULT_RE.match(reste)
            if mm:
                bloc["repetitions"] = int(mm.group(1))
            cur["blocs"].append(bloc)
            continue
        cur["notes"].append(text.strip())

    for s in seances:
        corps = " ".join(
            [b["titre"] + " " + " ".join(l["texte"] for l in b["lignes"]) for b in s["blocs"]]
            + s["notes"] + [s.get("materielTexte", "")]
        )
        s["objectifs"] = find_all(OBJECTIFS, s["titre"]) or find_all(
            OBJECTIFS, " ".join(b["titre"] for b in s["blocs"])
        ) or ["Endurance"]
        s["materiel"] = find_all(MATERIEL, corps)
        parts = nage_meters(s)
        total = sum(parts.values()) or 1
        s["nages"] = {k: round(100 * v / total) for k, v in parts.items() if v > 0}
        s["nagePrincipale"] = nage_principale(parts, s["titre"])
        s["id"] = f"{s['numero']}"
        s["niveauSlug"] = slug_niveau(s["niveau"])
    return seances


def garder_metres(seances: list[dict]) -> None:
    """Remet les mètres saisis à la main (champ « metres ») sur les lignes que le site ne sait pas lire.

    Le Word ne les contient pas (« puis redescendre de 175 à 25 ») : sans cela, un nouvel import les
    effacerait et npm run verifier signalerait la séance. Même séance, même bloc, même texte de ligne.
    """
    if not OUT.exists():
        return
    avant = {s["id"]: s for s in json.loads(OUT.read_text(encoding="utf-8"))}
    for s in seances:
        ancienne = avant.get(s["id"])
        if not ancienne:
            continue
        metres = {
            (b["titre"], l["texte"]): l["metres"]
            for b in ancienne["blocs"]
            for l in b["lignes"]
            if l.get("metres") is not None
        }
        for b in s["blocs"]:
            for l in b["lignes"]:
                m = metres.get((b["titre"], l["texte"]))
                if m is not None:
                    l["metres"] = m


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    seances = parse(sys.argv[1])
    garder_metres(seances)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(seances, ensure_ascii=False, indent=1), encoding="utf-8")
    sans_total = [s["numero"] for s in seances if s["distance"] is None]
    print(f"{len(seances)} séances -> {OUT}")
    if sans_total:
        print("Sans total :", sans_total)


if __name__ == "__main__":
    main()
