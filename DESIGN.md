# Design

Le monde visuel d'ESWIM : une piscine de compétition vue de dessus, en plein jour, et la nuit éclairée par ses projecteurs.

## Le fond

- La piscine est fixe derrière toute la page (`src/pool/`). Le fond du bassin carrelé, les lignes noires terminées par un T, les reflets de lumière et l'ondulation sont rendus en WebGL (`water.ts`). Les plages, les lignes d'eau, les nageurs, le requin et l'écume sont dessinés en canvas 2D (`plage.ts`, `swimmers.ts`, `requin.ts`).
- Les lignes d'eau sont rouges sur les 5 m près des murs, et bleues et blanches au milieu.
- Les nageurs font des longueurs dans les quatre nages : crawl, dos, brasse et papillon. Chacun garde sa nage 1 à 4 longueurs (au hasard), puis en change au mur pour une autre, tirée au hasard : pas de cycle. Ils nagent à droite de leur ligne, et un nageur plus rapide se cale derrière celui de devant au lieu de le traverser.
- En crawl et en dos, ils font une vraie culbute au mur : la tête plonge, le corps s'enroule, les jambes passent par-dessus, les pieds se posent au mur. Ils poussent sur le dos, puis se remettent sur le ventre pendant la coulée (les nageurs de dos restent sur le dos).
- En brasse et en papillon, comme le veut le règlement, ils touchent le mur des deux mains en même temps, ramènent les genoux en pivotant sur le côté (un bras repasse par-dessus l'eau, l'autre par-dessous), puis poussent sur le côté et se remettent sur le ventre.
- Chaque nageur est un petit squelette en 3D vu du dessus (tronc, tête, bras, jambes). Ce qui est sous l'eau prend la couleur de l'eau, ce qui en sort grossit un peu et projette une ombre plus loin sur le fond.
- De chaque côté du bassin, une plage d'environ 2,3 m (`plage.ts`) : grille de débordement blanche le long de l'eau, carrelage gris clair, un plot de départ bleu marine numéroté au bout de chaque ligne. À côté de chaque plot, le matériel laissé par les nageurs, tiré au hasard : gourdes, planches, pull-buoys (souvent posés sur la planche), palmes, plaquettes. Il est un peu grossi pour rester lisible. Il est toujours posé du côté du plot par où l'on ne sort pas de l'eau. Derrière, une allée où les gens marchent à droite.
- De temps en temps (une chance sur 14 à chaque longueur, jamais plus de deux à la fois), un nageur sort par le mur : mains sur le bord, il se hisse, pose un genou, se relève et s'en va par l'allée en laissant des traces de pas mouillées qui sèchent. Un autre arrive alors par l'allée, monte sur un plot d'une ligne peu chargée, attend que personne ne soit près du mur, se met en position (dos à plat, épaules au-dessus de l'eau, un pied sur la cale) et plonge. Le nombre de nageurs reste le même.
- Le requin d'ESWIM passe de temps en temps (`requin.ts`) : une première fois 40 à 80 s après l'ouverture de la page, puis toutes les 2 à 4 minutes. Vu du dessus, aux couleurs du logo (dos bleu nuit liseré de bleu vif, ventre blanc, yeux en colère, dents en zigzag), il arrive du bord haut ou bas de l'écran en profondeur, remonte en sortant l'aileron, se cale derrière un nageur, se tourne sur le côté en ouvrant la gueule, le croque, secoue la tête dans une gerbe d'écume, puis repart vers le bord le plus proche en s'enfonçant. Il ne reste que le bonnet qui flotte quelques secondes avec des ronds dans l'eau ; un nouveau nageur arrive ensuite au plot et plonge. Pas de sang : c'est un dessin, comme le logo.
- Il ne choisit qu'un nageur qui va passer dans de l'eau bien dégagée, sans carte, panneau ni barre par-dessus (`document.elementsFromPoint` sur une grille autour de l'endroit de la morsure) : s'il n'en trouve pas, il réessaie quelques secondes plus tard. Pour qu'il y en ait toujours, les lignes d'eau sont décalées pour qu'un nageur passe au milieu de la bande d'eau visible entre la barre du haut et le panneau du catalogue.
- Ajouter `?requin` à l'adresse le fait venir au bout de quelques secondes, puis toutes les 15 à 20 s (pour le montrer ou le régler).
- Sur un écran large, les plages sont entièrement visibles de chaque côté du catalogue ; sur un écran plus étroit, les cartes en cachent la plus grande partie.
- Si l'utilisateur a demandé à réduire les animations, le fond reste immobile et le requin ne vient jamais. L'animation s'arrête aussi quand l'onglet est caché.

## La nuit

- De 18 h à 7 h (heure de l'appareil), le site passe tout seul en mode nuit ; le visiteur ne choisit pas. La règle est dans `src/ambiance.ts` et, pour éviter un flash de jour, recopiée dans `index.html`. Pour vérifier à toute heure : `?ambiance=nuit` ou `?ambiance=jour`.
- Si la page est ouverte au moment du passage, l'eau passe du jour à la nuit en fondu de 4 s.
- La piscine n'est plus éclairée que par des projecteurs encastrés dans les murs, un en face de chaque ligne : faisceau étroit contre le mur qui s'ouvre vers le milieu du bassin, reflets de lumière seulement là où la lumière arrive, eau bleu nuit au centre. La plage devient sombre, avec une lueur de l'eau près du bord ; les lignes d'eau et les nageurs s'assombrissent, moins près des murs, et les gens sur la plage restent dans la pénombre.
- L'interface garde la même organisation. Les surfaces deviennent bleu nuit (`#0f2a3e`, panneau translucide `rgba(8, 28, 46, 0.86)`), le texte clair (`#e4f2f7`), et la couleur des choix actifs et des boutons prend celle des projecteurs, `#7ddcec`, avec un texte bleu nuit dessus. Les couleurs des nages et le bloc « corps de séance » sont éclaircies pour rester lisibles. Tout passe par les variables CSS de `:root[data-ambiance="nuit"]`.
- Une fiche imprimée la nuit reste noir sur blanc.

## L'interface

Organisation reprise des grands sites de catalogue (Airbnb pour les catégories et la fenêtre de filtres, les applis de sport pour les pastilles et les cartes de séance).

- **Échelle** : sur ordinateur, tout est dessiné à 75 %, comme avec le zoom du navigateur à 75 % (demande du club). Les tailles sont en rem ; le texte de base fait 16 px jusqu’à 1024 px de large, puis descend jusqu’à 12 px à 1280 px et au-delà. Les lignes d’eau de la piscine suivent la même échelle. Sur téléphone et tablette, rien ne change. Le zoom du navigateur s’ajoute par-dessus pour qui veut plus grand.

- **Barre du haut** (collante, verre bleu nuit sur la piscine) : logo du club à gauche (le requin ESWIM, détouré, `public/logo-eswim.webp`, qui sert aussi d'icône d'onglet), recherche au centre, bouton « Espace entraîneurs » à droite (une fenêtre explique que la connexion n'est pas encore ouverte).
- **Panneau du catalogue** : un seul panneau clair (blanc légèrement translucide), de la largeur des cartes, posé sur l'eau. Il contient le titre « Entraînements » en bleu marine, la rangée des catégories, puis les pastilles, le nombre de séances et le tri. La piscine reste visible autour et entre les cartes ; aucune bande ne traverse toute la largeur de l'écran.
- **Rangée de catégories** : une icône par objectif (Toutes, Endurance, Vitesse, Technique…). Un seul objectif à la fois. Le bouton « Filtres » est au bout. Quand on descend, seule cette rangée reste collée sous la barre du haut, en onglet aux coins arrondis.
- **Pastilles** : Distance, Niveau, Nage, Matériel. Sur ordinateur, chacune ouvre un petit menu ; sur téléphone, elle ouvre la fenêtre Filtres à la bonne section. Une pastille utilisée devient bleu nuit et résume son choix.
- **Fenêtre Filtres** : tous les critères au même endroit, le nombre de séances à côté de chaque option (une option qui ne donnerait rien est grisée), et « Afficher les N séances » pour fermer.
- **Distance en quatre tranches** qui collent aux séances (moins de 3 000, 3 000–3 500, 3 500–4 000, 4 000 et plus), car 364 séances sur 381 font entre 3 000 et 4 500 m.
- **Cartes** : en haut, sur un bandeau d'eau pâle, ce que la séance travaille (ses objectifs, avec les mêmes icônes que la rangée des catégories) ; puis le niveau, le titre, la distance en grand et la nage principale ; en bas, sous un filet, le matériel à apporter (« Palmes, tuba » ou « Sans matériel »). Sur une même rangée, les bandeaux ont la même hauteur pour que les titres s'alignent.
- **Pages** : 24 cartes par page. Sous les cartes, une capsule claire porte « Précédente », les numéros (sept places au plus, avec « … ») et « Suivante » ; la page en cours est remplie comme un filtre choisi. Sur téléphone, les numéros laissent la place à « Page 2 sur 16 ». La page est gardée dans l'adresse (`?page=3`) ; un changement de filtre, de recherche ou de tri repart de la page 1.
- **Polices :** Barlow Condensed (graisse 700) pour les titres, les distances et les nombres, comme un tableau d'affichage de piscine ; Lexend pour le texte courant.
- **Couleurs :** bleu marine `#063049` (encre, barre du haut, choix actifs), bleu `#1d5fd0` (nombre de résultats, focus), rouge `#e0323f` (bouts des lignes d'eau), jaune `#ffd23f` (sélection de texte, focus de la recherche), eau pâle `#e3f4f8` (bandeau des objectifs).
- **Couleurs des nages :** crawl `#1d5fd0`, dos `#0e9a8f`, brasse `#dd8616`, papillon `#c2347a`, 4 nages `#063049`, spécialité `#7f93a1`. « Mixte » mélange les quatre.
- **Fiche d'une séance** : le « Déroulé » est une simple liste des blocs avec leur distance, à côté de la répartition des nages. L'ancien profil en barres colorées a été retiré : sans légende, on ne le comprenait pas.
- Le niveau se lit avec des barres qui montent (M pour les Masters).
