# Design

Le monde visuel d'ESWIM : une piscine de compétition vue de dessus, en plein jour.

## Le fond

- La piscine est fixe derrière toute la page (`src/pool/`). Le fond du bassin carrelé, les lignes noires terminées par un T, les reflets de lumière et l'ondulation sont rendus en WebGL (`water.ts`). Les lignes d'eau, les nageurs et l'écume sont dessinés en canvas 2D (`swimmers.ts`).
- Les lignes d'eau sont rouges sur les 5 m près des murs, et bleues et blanches au milieu.
- Les nageurs font des longueurs en crawl, en dos ou en brasse. Ils nagent à droite de leur ligne, font un virage au mur, puis une coulée sous l'eau.
- Si l'utilisateur a demandé à réduire les animations, le fond reste immobile. L'animation s'arrête aussi quand l'onglet est caché.

## L'interface

- Le contenu se pose sur des « plages » blanches pleines, jamais transparentes, pour rester lisible au-dessus de l'eau. Une seule élévation est utilisée, définie par la variable `--lift`.
- Le titre « Entraînements » est posé directement sur l'eau, en bleu marine.
- **Polices :** Barlow Condensed (graisse 700) pour les titres, les distances et les numéros, comme un tableau d'affichage de piscine ; Lexend pour le texte courant.
- **Couleurs :** bleu marine `#063049` (encre et numéros), bleu `#1d5fd0` (actions et focus), rouge `#e0323f` (bouts des lignes d'eau), jaune `#ffd23f` (sélection de texte).
- **Couleurs des nages :** crawl `#1d5fd0`, dos `#0e9a8f`, brasse `#dd8616`, papillon `#c2347a`, 4 nages `#063049`, spécialité `#7f93a1`.
- **Signatures :**
  - le numéro de séance dans un bloc marine, comme un plot de départ ;
  - le curseur de distance dessiné comme une ligne d'eau ;
  - la répartition des nages montrée par une barre de couleurs.
