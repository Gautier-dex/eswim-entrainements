# Design

Le monde visuel d'ESWIM : une piscine de compétition vue de dessus, en plein jour.

## Le fond

- La piscine est fixe derrière toute la page (`src/pool/`). Le fond du bassin carrelé, les lignes noires terminées par un T, les reflets de lumière et l'ondulation sont rendus en WebGL (`water.ts`). Les lignes d'eau, les nageurs et l'écume sont dessinés en canvas 2D (`swimmers.ts`).
- Les lignes d'eau sont rouges sur les 5 m près des murs, et bleues et blanches au milieu.
- Les nageurs font des longueurs en crawl, en dos ou en brasse. Ils nagent à droite de leur ligne, font un virage au mur, puis une coulée sous l'eau.
- Si l'utilisateur a demandé à réduire les animations, le fond reste immobile. L'animation s'arrête aussi quand l'onglet est caché.

## L'interface

- **Deux profondeurs.** Ce qui est en haut de la page (la barre avec le logo, la plaque du titre) est en verre sombre, comme de l'eau profonde : bleu nuit translucide avec un flou d'arrière-plan. Ce qui sert à travailler (filtres, barre des résultats, cartes) est en verre clair, presque opaque, pour rester lisible.
- **Immersion.** Quand on descend vers les séances, la piscine se floute (`body.immerge`) : le fond reste présent mais ne gêne plus la lecture.
- La barre du haut reste fixe : logo ESWIM à gauche, bouton « Espace entraîneurs » à droite (une fenêtre explique que la connexion n'est pas encore ouverte).
- **Polices :** Barlow Condensed (graisse 700) pour les titres, les distances et les numéros, comme un tableau d'affichage de piscine ; Lexend pour le texte courant.
- **Couleurs :** bleu marine `#063049` (encre, verre sombre, boutons), bleu `#1d5fd0` (actions, focus, nombre de résultats), rouge `#e0323f` (bouts des lignes d'eau, blocs de vitesse), jaune `#ffd23f` (sélection de texte, focus de la recherche, tri actif sur téléphone).
- **Couleurs des nages :** crawl `#1d5fd0`, dos `#0e9a8f`, brasse `#dd8616`, papillon `#c2347a`, 4 nages `#063049`, spécialité `#7f93a1`. « Mixte » mélange les quatre.
- **Élévation :** `--lift` pour tout ce qui flotte, `--lift-hi` au survol d'une carte.
- **Signatures :**
  - la distance en grand chiffre condensé sur chaque carte, comme un tableau d'affichage ;
  - la répartition des nages en ligne de couleur au pied de chaque carte ;
  - le niveau en barres qui montent (M pour les Masters) ;
  - le curseur de distance dessiné comme une ligne d'eau, surmonté d'un histogramme des séances disponibles ;
  - chaque option de filtre affiche combien de séances elle donnerait ; une option qui ne donnerait rien est grisée ;
  - la fiche d'une séance montre son déroulé (échauffement, éducatifs, corps, vitesse, fin) en barre proportionnelle.
