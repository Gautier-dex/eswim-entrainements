# ESWIM sur la montre (essai)

Pour Galaxy Watch 4 ou plus récente. L'appli reçoit les favoris du téléphone et les fait suivre dans l'eau, série par série.
Pas de compte, pas de nom, pas d'adresse e-mail. Dans l'eau, pas besoin d'Internet : les séances sont déjà sur la montre.

## Relier la montre au téléphone

Une seule fois :

1. Sur la montre, ouvrir ESWIM et toucher « Relier au téléphone » : un code à six chiffres s'affiche (il dure dix minutes).
2. Sur le téléphone, ouvrir https://eswim.pages.dev/?montre&favoris=1, puis « Envoyer sur ma montre ». Cette adresse ne sert que la première fois : le bouton est caché aux autres visiteurs, et le téléphone la retient.
3. Taper le code. Les favoris arrivent sur la montre en quelques secondes.

Ensuite, tout se fait seul : un favori ajouté, retiré ou corrigé par un entraîneur part vers la montre. Elle le prend à l'ouverture de l'appli, et
toutes les trois heures si elle a Internet (par le téléphone ou en Wi-Fi). Elle garde les 30 derniers favoris.

- **Changer de téléphone** : sur la montre, « Téléphone relié » (sous les séances) donne un nouveau code. L'ancien téléphone n'envoie alors plus rien.
- **Détacher** : sur le site, « Détacher la montre ». Elle garde les séances qu'elle a déjà.
- Effacer les données du navigateur efface aussi les favoris et la liaison : il faut retaper un code.

La vraie montre parle au site en ligne, `eswim.pages.dev`.

## Ce qu'elle fait

- **Mes séances** : une carte par favori, le dernier ajouté en haut. Une séance commencée se reprend où elle en était. Tant que la montre n'est pas reliée, quatre séances du site servent d'exemples.
- **L'aperçu** : les blocs et leurs lignes, puis « Nager ».
- **La séance** : la distance en grand, la nage dans sa couleur, la ligne d'eau tout autour pour voir où on en est.
- **Le repos** : le cadran se vide avec le chrono, trois petites vibrations avant la fin, une longue au départ, qui se fait tout seul.
- **Le menu** : toucher l'écran hors du bouton, ou garder le bouton Retour appuyé.
- **Un appui sur le bouton Retour** fait la même chose que « Fait » : pas besoin de l'écran.
- **Essai dans l'eau** (tout en bas de la liste) : il compte les gestes qui passent encore avec le mode anti-eau. Pour en sortir : « Quitter » deux fois, ou garder Retour appuyé une seconde.

## La fabriquer

- `bash montre-essai/fabriquer.sh` : fabrique deux fois la même appli dans `montre-essai/sortie/` (Java et outils Android dans `C:\Android`). `eswim-essai.apk` va sur la vraie montre et parle au site en ligne ; `eswim-essai-pc.apk` va dans la montre simulée et parle au site qui tourne sur ce PC.
- `node montre-essai/seances.mts` : refait les séances d'exemple (la liste `CHOISIES`, en haut du fichier) dans `assets/seances.json`.

## L'essayer sur le PC

Double-cliquer sur `tester-sur-pc.cmd` : une montre simulée s'ouvre dans une fenêtre, avec l'appli dedans, et le site s'ouvre dans le navigateur (une à deux minutes).
Le site joue le rôle du téléphone : tout se passe sur le PC, rien ne va en ligne.

- Toucher : cliquer. Faire défiler : la molette, ou garder le clic et glisser.
- Bouton Retour : la flèche en haut de la barre, à droite du cadran. La garder une seconde ouvre le menu.
- Dans la fenêtre noire : O rouvre l'appli, S rouvre le site, Q éteint tout.

Les vibrations et le mode anti-eau ne s'essaient que sur une vraie montre.

## L'installer sur la montre

La montre et le PC sont sur le même Wi-Fi (pas celui de l'école, qui sépare souvent les appareils : un partage de connexion marche aussi).

1. Sur la montre : Paramètres > À propos de la montre > Informations sur le logiciel, puis toucher 5 fois « Version du logiciel ».
2. Paramètres > Options de développement : activer « Débogage ADB », puis « Débogage sans fil ».
3. Dans « Débogage sans fil », toucher « Associer un nouvel appareil » : la montre affiche un code, une adresse et un port.
4. Sur le PC, avec cette adresse et ce port : `C:\Android\sdk\platform-tools\adb.exe pair ADRESSE:PORT`, puis taper le code.
5. Revenir à l'écran « Débogage sans fil » : l'adresse est la même, **le port est différent**. `C:\Android\sdk\platform-tools\adb.exe connect ADRESSE:PORT`
6. `C:\Android\sdk\platform-tools\adb.exe install -r montre-essai\sortie\eswim-essai.apk`

Après l'installation : couper « Débogage sans fil » et « Débogage ADB » sur la montre.

## L'essai au lavabo

On ne sait pas encore quel geste passe quand le mode anti-eau coupe l'écran. Pour le savoir :

1. Ouvrir « Essai dans l'eau » et vérifier que chaque bouton, la lunette, le toucher et une double tape sur le boîtier sont comptés.
2. Activer le mode anti-eau, mettre la montre sous l'eau et refaire les mêmes gestes. Attendre aussi deux minutes sans rien toucher.
3. Couper le mode anti-eau et lire les nombres.
