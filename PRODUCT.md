# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Entraîneurs d'ESWIM (pôle natation de l'Efrei) qui cherchent une séance à donner à leur groupe, souvent sur téléphone, au bord du bassin ou la veille.
- Adhérents du club, qui consultent les séances et peuvent écrire les leurs : privées, ou soumises aux entraîneurs pour rejoindre le catalogue.

## Product Purpose

Un catalogue des séances de natation d'ESWIM : retrouver vite une séance adaptée grâce à des filtres combinables (fourchette de distance, durée estimée, niveau, objectif, nage principale, matériel) et une recherche libre, puis lire la séance complète bloc par bloc, la mettre en favori sur son appareil, et la suivre au bord du bassin ligne par ligne (mode bassin).

## Operating Context

- Consultation sans compte ni connexion : on ouvre le lien et on lit.
- Séances personnelles, sans compte non plus (choix du responsable, décembre 2026) : elles sont sur l'appareil et sur le serveur, et un code personnel les ouvre ailleurs. Privées par défaut. Soumises, elles attendent un entraîneur, qui accepte (publique tout de suite), refuse (raison facultative) ou propose une version corrigée, que l'auteur prend (publique tout de suite) ou non. Le prénom ou pseudo est facultatif. La séance qu'un entraîneur écrit dans son espace reste publique directement.
- Espace entraîneurs à `/admin/`, avec un compte par entraîneur (identifiant et mot de passe créés par l'administrateur) : chaque entraîneur peut modifier une séance ou une de ses versions courtes, et en ajouter. Distances, volumes des blocs et % des nages se recalculent tout seuls. Les modifications sont dans une base Cloudflare D1, par-dessus les fichiers JSON (qui ne changent pas). Elles se voient tout de suite chez quiconque ouvre ou recharge le site ; une page déjà ouverte les redemande quand elle redevient visible (téléphone rallumé, retour sur l'onglet), au plus une fois toutes les 30 s, et se met à jour sans se recharger, en gardant filtres, tri et position (pas pendant une saisie dans l'éditeur ; le mode bassin reste tel quel jusqu'à ce qu'on le quitte). Ce n'est pas du temps réel : une page qu'on regarde ne change pas sous les yeux.
- Hébergement : Cloudflare Pages, offre gratuite.

## Capabilities and Constraints

- 1 032 séances, en trois fichiers : 270 importées du Word « Entrainements SwimSwam » par `scripts/import_docx.py` (`public/data/seances.json`), 701 traduites de sites de clubs et de fédérations (`seances-web.json`, chacune avec sa source), 61 reprises de comptes Instagram de coachs (`seances-instagram.json`). Versions courtes (vers 2 000 m, vers 1 000 m) dans `versions.json`.
- Une partie des séances a été écrite pour un bassin en yards (SwimSwam, USMS). Les fiches et l'impression ne le disent plus, à la demande du club : ne pas remettre cette note en important des séances.
- Les séances sont relues comme par un entraîneur (décembre 2026) : la nage est toujours dite, les nages dures alternent (jamais plus de 200 m de papillon d'affilée), et le détail est dans des sous-lignes. Règles dans `src/README.md` (« Une bonne séance »), contrôle : `npm run qualite`. Une séance venue d'un site ou d'Instagram a pu être adaptée : sa fiche dit « d'après une séance de », pas « publiée par ».
- La durée affichée est une estimation pour un nageur amateur de club qui prend son temps, quel que soit le niveau de la séance (`dureeEstimee`, `src/calcul.ts`). Elle est réglée sur le repère donné par le club : **une séance de 2 400 m dure environ 1 h 40**. Chaque ligne à son allure (2'50 aux 100 m en crawl, 3'05 en dos, 3'20 en brasse et en papillon, 3'50 en jambes, 3'30 en éducatifs ; plus vite avec palmes ou en sprint, plus lent en souple), les récupérations écrites ou, à défaut, 25 s plus 1 s par 8 m entre deux répétitions (80 s au plus), un départ écrit pour des compétiteurs remplacé par le temps de nage plus 15 s, 4 min par bloc (consignes, matériel, boire), sans la préparation hors de l'eau. Environ 1 400 à 1 450 m de l'heure en moyenne, plus lent que les repères (un nageur de club loisir nage le crawl vers 1'50–2'10 aux 100 m ; les séances d'une heure des masters américains font 2 100 à 2 500 m), car l'allure compte aussi la fatigue et les arrêts au mur. Arrondie à 5 min.
- Les tags (objectif, nage principale, matériel) sont calculés automatiquement et peuvent se tromper. « Jambes » et « Technique » ne restent sur une séance que si son titre les annonce, ou s'ils font une vraie part de ses mètres (au moins 25 % en jambes, 20 % en technique) : `npm run objectifs` (script `scripts/objectifs.mts`).
- Ordre du catalogue à l'ouverture : « Recommandées » (`src/selection.ts`), comme le « meilleur choix » d'un site marchand plutôt qu'un classement par distance. Une note par séance (tirage du jour, séance complète, pas de « version courte », distances extrêmes derrière, nouveautés des entraîneurs devant, les plus vues un peu devant), puis un tirage carte par carte qui évite de répéter objectifs, niveau, distance, nage et origine : la première page montre tout l'éventail, et change chaque jour. Sur l'appareil seulement (`localStorage`, rien n'est envoyé), les séances déjà ouvertes passent derrière et le niveau et la distance habituels passent un peu devant. Les tris par distance et par niveau restent au choix (`?tri=distance`, `distance-desc`, `niveau`).
- « Les plus vues » (`?tri=populaires`) : un compteur anonyme par séance dans D1 (`functions/_lib/vues.ts`), sans cookie ni adresse IP. Une vue d'il y a 30 jours compte moitié moins (la popularité suit ce qui plaît en ce moment). Le tri n'apparaît dans le menu qu'à partir de 10 séances vues. Il entre aussi, avec un petit poids, dans « Recommandées ».
- Site statique Vite + TypeScript, sans framework.

## Brand Commitments

- Nom : ESWIM.
- Thème demandé par le responsable : une piscine vue de dessus en fond de toute la page, eau claire de journée, lignes d'eau, et des nageurs qui font des allers-retours en changeant de nage au hasard. De 18 h à 7 h, le site passe tout seul en mode nuit : piscine éclairée par les projecteurs dans l'eau. Le fond vit aussi au fil de l'année et de la visite (demande du responsable) : décor de saison, nageurs qui se doublent, champions olympiques et entraîneurs connus qui passent toutes les quelques minutes, lignes réservées où tout un groupe du club s'entraîne avec son coach, et deux poissons seulement (un poisson-clown et un chirurgien bleu).
- Langue : français, ton simple et direct. Le site public existe aussi en anglais (`/en/`, bouton FR / EN en haut) : même ton, vocabulaire des clubs de natation américains (« kick », « drill », « IM »). Les séances restent en français dans les données et l'anglais est mis à l'affichage. L'espace entraîneurs et l'appli pour la montre restent en français.

## Evidence on Hand

- Contenu réel : les 1 032 séances des trois fichiers ci-dessus. Le logo du club (le requin ESWIM) a été fourni par le club. Aucune photo ni témoignage fourni ; ne pas en inventer.

## Product Principles

- Trouver une séance en quelques secondes prime sur tout le reste.
- Lisible sur téléphone au bord du bassin, en pleine lumière.
- Le texte des séances reste fidèle au format du Word (blocs, distances, total).

## Accessibility & Inclusion

- Contraste suffisant en plein jour, navigation au clavier (lien d'évitement « Aller aux séances », menus des pastilles au clavier). Le fond animé tourne pour tous, avec un bouton pause en haut à gauche dont le choix est retenu (décision du club).
