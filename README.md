# ESWIM – Entraînements

Catalogue des séances de natation d'ESWIM, avec recherche et filtres (distance, niveau, objectif, nage principale, matériel).

## Lancer en local

```
npm install
npm run dev
```

Puis ouvrir http://localhost:5173.

## Mettre à jour les séances depuis le Word

Les séances viennent de `Entrainements SwimSwam - moins de 4500.docx`. Le script lit les titres du Word
(Titre 1 = niveau, Titre 2 = tranche, Titre 3 = « n : titre ») et calcule les tags automatiquement.

```
py -m pip install python-docx
py scripts/import_docx.py "chemin/vers/Entrainements SwimSwam - moins de 4500.docx"
```

Le résultat est écrit dans `public/data/seances.json`.

## Construire

```
npm run build
```

Le site statique est généré dans `dist/` (prévu pour Azure Static Web Apps, offre gratuite).
