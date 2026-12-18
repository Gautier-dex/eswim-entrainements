# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Entraîneurs d'ESWIM (pôle natation de l'Efrei) qui cherchent une séance à donner à leur groupe, souvent sur téléphone, au bord du bassin ou la veille.
- Adhérents du club, en lecture seule, qui consultent les séances.

## Product Purpose

Un catalogue des séances de natation d'ESWIM : retrouver vite une séance adaptée grâce à des filtres combinables (fourchette de distance, niveau, objectif, nage principale, matériel) et une recherche libre, puis lire la séance complète bloc par bloc.

## Operating Context

- Consultation sans compte ni connexion : on ouvre le lien et on lit.
- Espace entraîneurs à `/admin/`, avec un compte par entraîneur (identifiant et mot de passe créés par l'administrateur) : chaque entraîneur peut modifier une séance ou une de ses versions courtes, et en ajouter. Distances, volumes des blocs et % des nages se recalculent tout seuls. Les modifications sont dans une base Cloudflare D1, par-dessus les fichiers JSON (qui ne changent pas).
- Hébergement : Cloudflare Pages, offre gratuite.

## Capabilities and Constraints

- 381 séances importées depuis « Entrainements SwimSwam - moins de 4500.docx » par `scripts/import_docx.py`, écrites dans `public/data/seances.json`.
- Les séances sont des traductions de la série « Daily Swim Coach Workout » de SwimSwam, souvent écrites pour un bassin de 25 yards.
- Les tags (objectif, nage principale, matériel) sont calculés automatiquement et peuvent se tromper.
- Site statique Vite + TypeScript, sans framework.

## Brand Commitments

- Nom : ESWIM.
- Thème demandé par le responsable : une piscine vue de dessus en fond de toute la page, eau claire de journée, lignes d'eau, et des nageurs qui font des allers-retours en changeant de nage au hasard. De 18 h à 7 h, le site passe tout seul en mode nuit : piscine éclairée par les projecteurs dans l'eau.
- Langue : français, ton simple et direct.

## Evidence on Hand

- Contenu réel : les 381 séances du Word. Le logo du club (le requin ESWIM) a été fourni par le club. Aucune photo ni témoignage fourni ; ne pas en inventer.

## Product Principles

- Trouver une séance en quelques secondes prime sur tout le reste.
- Lisible sur téléphone au bord du bassin, en pleine lumière.
- Le texte des séances reste fidèle au format du Word (blocs, distances, total).

## Accessibility & Inclusion

- Contraste suffisant en plein jour, navigation au clavier, animations coupées si l'utilisateur réduit les animations.
