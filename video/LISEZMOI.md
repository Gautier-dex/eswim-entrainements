# La vidéo de présentation

Un film de 90 secondes, en 4K (3840 × 2160), 60 images par seconde, avec le son. Tout est fabriqué par le code :
le **vrai site** et la **vraie appli Samsung** sont filmés, puis posés sur un ordinateur, un téléphone et une montre en 3D.

Le film est coupé en **scènes**, un fichier chacune. On en ajoute, on en retire ou on en change une sans toucher aux
autres : seuls les morceaux qui ont changé (et leurs voisins, à cause des passages) sont recalculés.

| Scène | Fichier | Ce qu'on y voit |
| --- | --- | --- |
| Ouverture | `scenes/ouverture.js` | Le bassin, « Ce soir, tu nages quoi ? », le requin |
| Logo | `scenes/logo.js` | Le requin du club, le nombre de séances |
| Ordinateur | `scenes/ordinateur.js` | L'ordinateur s'ouvre sur le catalogue |
| Trouver | `scenes/trouver.js` | Objectifs, filtres, recherche |
| Lire | `scenes/lire.js` | Les versions courtes |
| Créer | `scenes/creer.js` | Écrire sa propre séance, la garder pour soi ou la proposer aux coachs |
| Téléphone | `scenes/telephone.js` | Les favoris, le mode bassin |
| Saisons | `scenes/saisons.js` | Les six saisons, la nuit à 18 h |
| Liaison | `scenes/liaison.js` | Les séances et leur longueur à cocher, le code tapé, les favoris qui passent sur la montre |
| Montre | `scenes/montre.js` | Couleurs des nages, repos, pages, « Bravo » |
| Fin | `scenes/final.js`, `scenes/noir.js` | Les trois écrans, l'adresse du site |

## Ajouter une fonctionnalité

1. **La filmer.** Lancer le site (`npm run dev -- --host 127.0.0.1 --port 5190 --strictPort`), puis copier une prise
   de `prises/site/` et l'adapter (cliquer, taper, défiler, attendre) :

   ```
   node video/prises/filmer-site.mjs ma-prise --essai     une image sur 30, pour régler vite
   node video/prises/filmer-site.mjs ma-prise             la vraie
   node video/prises/controler.mjs ma-prise               aucune image ratée ?
   ```

   Le script affiche les instants des clics (ils sont aussi dans `sortie/prises/ma-prise/prise.json`, `reperes`).

2. **Écrire la scène.** Copier `scenes/_modele.js` en `scenes/ma-scene.js`, puis ajouter `"ma-scene"` à sa place dans
   la liste de `film.js`. Regarder des images fixes jusqu'à ce que ce soit beau :

   ```
   node video/rendre.mjs image ma-scene 1 4 7.5           → sortie/images/
   node video/rendre.mjs essai ma-scene                   → sortie/essai-ma-scene.mp4, petit et rapide
   ```

3. **Refaire le film.** La musique se rallonge toute seule.

   ```
   node video/rendre.mjs film                             → sortie/eswim-4k.mp4
   ```

   Tout refaire prend une bonne demi-heure ; changer une scène ne refait qu'elle et ses voisines (2 à 4 minutes chacune). Un seul
   rendu à la fois : à plusieurs, la mémoire ne suit pas. Le rendu passe après les autres programmes, on peut donc
   continuer à se servir de l'ordinateur. Pour le couper en plusieurs fois : `node video/rendre.mjs morceau trouver lire`
   calcule ces scènes et les garde, `film` reprend ce qui est déjà prêt et assemble.

Changer un texte, une durée, un mouvement : modifier la scène, relancer `film`. Retirer une scène : l'enlever de `film.js`.

## Le film debout, pour les téléphones

Le même film existe en vertical (2160 × 3840) : mêmes scènes, même musique, mêmes durées. Il suffit d'ajouter `--vertical` :

```
node video/rendre.mjs image ma-scene 1 4 --vertical    → sortie/images/vertical-ma-scene-1.jpg
node video/rendre.mjs essai --vertical                 → sortie/essai-vertical.mp4
node video/rendre.mjs film --vertical                  → sortie/eswim-vertical-4k.mp4
```

Une scène donne son cadrage debout à côté du cadrage large, sous `haut` : ce qui y est écrit remplace le reste.

```
k.titre(["Écris", "la tienne."], { x: 1210, y: 470, corps: 190, t0: 0.8, haut: { x: 80, y: 380, corps: 220 } });
k.viser("ordinateur", pose, u, v, { dist: 18, dx: -0.5, haut: { dist: 21, dx: 0, dy: -0.4 } });
```

- Debout, les textes se comptent sur 1080 × 1920. Le titre va en haut (entre 250 et 700), l'appareil dessous : les applis
  posent leurs boutons tout en bas et à droite.
- `k.vertical` dit si le film est debout ; `k.selon(large, haut)` choisit entre deux valeurs. Un titre peut changer de lignes : `haut: { lignes: […] }`.
- L'angle de la caméra se compte sur le petit côté de l'image : ce qui tenait en hauteur tient en largeur.
- Les bassins plein cadre sont filmés une deuxième fois, debout : `node video/prises/filmer-site.mjs requin --haut`. Une prise
  `nom-haut` remplace toute seule la prise large. Les autres prises servent aux deux films.

## Le temps

Tout se compte en **temps de musique**, à 150 par minute : 1 temps = 0,4 s, 1 mesure = 4 temps. Dans une scène, `t` part
de 0. Un clic tombe sur la musique avec `caler(t, [[temps, seconde de la prise], …])`.

## Ce que sait faire le kit (`moteur/kit.js`)

- **Les appareils** : `k.ordinateur`, `k.telephone`, `k.montre`, avec `ecran: { prise, sec }`. `k.viser(appareil, pose, u, v, …)`
  approche la caméra d'un point de l'écran.
- **Le décor** : `k.lumiere`, `k.bassin`, `k.bulles`, `k.flotteurs`, `k.plein` (une prise plein cadre), `k.logo`.
- **Les mots** : `k.titre`, `k.texte`. Les positions se comptent sur 1920 × 1080 (1080 × 1920 dans le film debout).
- **Les effets** : `k.trembler`, `k.eclat`, `k.noir`, `k.temps_fort()`.
- **Les passages** entre scènes : `coupe`, `vague`, `fouet`, `eclair`, `plongee`, `machoire`, `fondu`.

## La montre

Les prises viennent de la vraie appli, dessinée image par image dans la **montre simulée** (jamais sur une vraie montre) :

```
montre-essai/tester-sur-pc.cmd                     allume la montre simulée
bash video/prises/montre/fabriquer-film.sh         fabrique la copie qui se filme
node video/prises/filmer-montre.mjs montre-nage
```

Les gestes sont écrits dans `prises/montre/Film.java`. `montre-essai/` n'est pas touché.

## Le son

Aucun morceau du commerce, donc aucun droit à payer : `son/musique.js` compose, `son/bruitages.js` bruite. Chaque scène dit
la partie qu'elle veut (`calme`, `depart`, `plein`, `coupe`, `final`) et ses bruits (`[temps, "clic", volume]`).
`node video/rendre.mjs son` refait la bande seule ; `node video/son/mesurer.mjs` en vérifie le volume.

## À savoir

- `sortie/` contient les prises, les morceaux et les films. Le dossier est gros et **n'est pas gardé dans Git**. Une copie des
  prises et des morceaux 4K est dans `Vidéos\ESWIM\atelier` : **la recopier dans `video/sortie/` avant de commencer** (avec
  `robocopy`, qui garde les dates), sinon il faut tout refilmer et tout recalculer. La remettre à jour après un nouveau film.

  ```
  robocopy "$HOME\Videos\ESWIM\atelier" video\sortie /E /COPY:DAT
  ```
- Pas de vrai champion ni de vrai entraîneur dans le film : `filmer-site.mjs` les empêche d'entrer dans le bassin.
- Si le script dit qu'une « retouche ne s'applique plus », c'est qu'une ligne du site a changé : corriger la liste `RETOUCHES`.
- Le nombre de séances affiché au début est écrit dans `scenes/logo.js`.
- Il faut Node, Edge ou Chrome, et ffmpeg (`moteur/chemins.mjs` dit où ils sont cherchés).
