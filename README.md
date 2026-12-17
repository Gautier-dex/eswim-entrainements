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

## Dépannage

### Page blanche, ou une partie des séances manquantes, sur un seul PC

**Symptôme** : sur un ordinateur, le site s'affiche une fois sur deux. Selon le rechargement, la page
reste blanche, ou elle s'affiche avec moins de séances que prévu (par exemple sans les séances
Instagram). Dans les outils de développement du navigateur (F12, onglet Réseau), des fichiers
échouent avec l'erreur `net::ERR_HTTP2_PROTOCOL_ERROR`, et ce ne sont pas toujours les mêmes.

**Cause** : l'antivirus **Bitdefender** analyse le trafic chiffré des navigateurs (Chrome, Brave…)
et coupe certaines connexions HTTP/2 vers Cloudflare. Le site lui-même n'y est pour rien : les
mêmes fichiers se téléchargent normalement hors du navigateur, ou depuis un autre appareil.

**Solution**, dans Bitdefender :

1. Aller dans **Protection → Protection Web (Online Threat Prevention) → Paramètres**.
2. Dans **Gérer les exceptions**, ajouter `eswim-entrainements.pages.dev`.
3. Fermer et rouvrir le navigateur, puis recharger le site avec `Ctrl + F5`.

Une exception pour le seul site suffit : inutile de désactiver toute la protection web. Pour
confirmer la cause, on peut ouvrir le site sur un téléphone en 4G : il y fonctionne normalement.
