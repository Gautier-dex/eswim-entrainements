"""Fabrique les icônes de l'écran d'accueil (public/icone-*.png) à partir du logo, public/logo-eswim.webp.

Usage : py scripts/icones.py   (il faut Pillow : py -m pip install pillow)

Le requin est posé sur un fond blanc, comme apple-touch-icon.png. L'icône « masquable » laisse plus de
marge : Android la découpe en rond ou en carré arrondi, et seul le cercle central est sûr d'être visible.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
logo = Image.open(PUBLIC / "logo-eswim.webp").convert("RGBA")


def icone(taille: int, part_du_logo: float, nom: str) -> None:
    fond = Image.new("RGBA", (taille, taille), (255, 255, 255, 255))
    cote = round(taille * part_du_logo)
    requin = logo.resize((cote, cote), Image.LANCZOS)
    fond.alpha_composite(requin, ((taille - cote) // 2, (taille - cote) // 2))
    fond.convert("RGB").save(PUBLIC / nom, optimize=True)


icone(192, 0.86, "icone-192.png")
icone(512, 0.86, "icone-512.png")
icone(512, 0.66, "icone-masquable-512.png")
