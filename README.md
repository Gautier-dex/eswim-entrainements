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

Le site statique est généré dans `dist/`.

## Mise en ligne (Cloudflare Pages, gratuit)

Le site est hébergé sur Cloudflare Pages, relié au dépôt GitHub : chaque push sur `main` republie le site.

Réglages du projet Cloudflare Pages :

- Framework preset : `Vite` (ou aucun)
- Commande de build : `npm run build`
- Dossier de sortie : `dist`
- Version de Node : lue dans `.node-version` (22)

Le site reste déployable plus tard sur Azure Static Web Apps (offre gratuite) avec les mêmes réglages.
