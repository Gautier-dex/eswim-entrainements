# ESWIM sur la montre (essai)

Pour Galaxy Watch 4 ou plus récente. L'appli reçoit les favoris du téléphone et les fait suivre dans l'eau, série par série.
Pas de compte, pas de nom, pas d'adresse e-mail. Dans l'eau, pas besoin d'Internet : les séances sont déjà sur la montre.

## Relier la montre au téléphone

Une seule fois :

1. Sur la montre, ouvrir ESWIM et toucher « Relier au téléphone » : un code à six chiffres s'affiche (il dure dix minutes).
2. Sur le téléphone, ouvrir https://eswim.pages.dev/?favoris=1, puis « Envoyer sur ma montre », cocher les séances à y mettre et choisir leurs versions (originale, 2 000 m, 1 000 m ; plusieurs si on veut).
3. Taper le code. Les favoris arrivent sur la montre en quelques secondes.

Ensuite, tout se fait seul : un favori ajouté, retiré ou corrigé par un entraîneur part vers la montre. Elle le prend à l'ouverture de l'appli, et
toutes les trois heures si elle a Internet (par le téléphone ou en Wi-Fi). Elle garde les 30 derniers favoris.

- **Choisir les séances** : sur le site, « Choisir les séances » dans les favoris. Une séance décochée quitte la montre et reste en favori. Chaque version a sa carte sur la montre, avec son propre avancement.
- **Changer de téléphone** : sur la montre, « Téléphone relié » (sous les séances) donne un nouveau code. L'ancien téléphone n'envoie alors plus rien.
- **Détacher** : sur le site, « Détacher la montre ». Elle garde les séances qu'elle a déjà.
- Effacer les données du navigateur efface aussi les favoris et la liaison : il faut retaper un code.

La vraie montre parle au site en ligne, `eswim.pages.dev`.

## Ce qu'elle fait

- **Mes séances** : une carte par favori, le dernier ajouté en haut. Une séance commencée se reprend où elle en était. Tant que la montre n'est pas reliée, quatre séances du site servent d'exemples.
- **Supprimer des séances** : appui long sur une carte, cocher les autres, puis la poubelle. Elles quittent la montre, pas les favoris du téléphone. « Remettre les supprimées », en bas de la liste, les fait revenir.
- **L'aperçu** : les blocs et leurs lignes, puis « Nager ». Si la séance est déjà commencée : « Reprendre » repart d'où on en était, « Recommencer », tout en bas après le dernier bloc, du début, le temps et le cœur à zéro. L'ancien avancement ne s'efface qu'une fois la première répétition nagée.
- **La séance** : la distance en grand, la nage dans sa couleur, la ligne d'eau tout autour, où avance le requin du club, pour voir où on en est.
- **Le repos** : le cadran se vide avec le chrono, trois petites vibrations avant la fin, une longue au départ, qui se fait tout seul.
- **Les pages en dessous** : glisser vers le haut, ou tourner le cadran (Classic). Le temps (durée, distance, allure aux 100 m, cœur), les longueurs (faites, restantes, heure de fin ; toucher « Bassin 25 m » pour passer à 50 m), puis le cœur (moyenne, maximum). La série en cours reste écrite en bas de chacune.
- **Les commandes** : glisser vers la droite depuis n'importe quelle page, ou garder le bouton Retour appuyé. En arrière, série suivante, pause, arrêter. Glisser vers la gauche ramène à la séance. Sans toucher l'écran : tourner le cadran pour en désigner une, puis Retour pour la choisir.
- **La séance entière** : glisser vers la gauche depuis n'importe quelle page. Elle s'ouvre sur le bloc en cours, marqué du requin, et défile au doigt ou avec le cadran. Glisser vers la droite, ou le bouton Retour, ramène à la séance.
- **La pause** arrête le temps et le repos.
- **Un appui sur le bouton Retour** fait la même chose que « Fait », sur la séance et les pages en dessous : pas besoin de l'écran.

La distance, les longueurs et l'allure viennent des séries validées avec « Fait », pas d'un capteur. Le cœur vient de la montre (elle demande l'accès la première fois) et ne la quitte pas.

## Avec Samsung Health

Au départ, l'appli propose de compter aussi la natation dans Samsung Health, qui l'envoie au téléphone avec les longueurs, les mouvements de bras et les calories.
« Oui » démarre « Natation en piscine » dans Samsung Health, et la séance ESWIM revient devant toute seule après 6 secondes. À la fin, ESWIM montre l'exercice de Samsung, à arrêter aussi ; si le nageur est sorti d'ESWIM entre-temps, il a pu l'arrêter lui-même, et un message le lui rappelle seulement.
Samsung ne documente pas ce démarrage : le nom vient de la version 7.1.4, sur une Watch6. S'il change, « Oui » ouvre l'accueil de Samsung Health : y lancer la natation, puis revenir et toucher « C'est parti ».
Samsung verrouille l'écran contre l'eau en ouvrant la natation. Pour l'éviter, donner une fois une autorisation à ESWIM depuis le PC, montre reliée :
`adb shell pm grant dev.pages.eswim.essai android.permission.WRITE_SECURE_SETTINGS`
Elle permet de changer des réglages protégés de la montre ; ESWIM ne s'en sert que pour le témoin `setting_water_lock_on`, le temps du départ. Pour l'enlever : la même commande avec `revoke`. Sans elle, tout marche, mais l'écran se verrouille. Dans l'écran de natation de Samsung, le bouton Retour verrouille toujours : c'est son rôle là-bas.
Samsung ne laisse pas une autre appli lire ses chiffres pendant la séance. Sur une montre sans Samsung Health, la question n'apparaît pas.

## La fabriquer

- `bash montre-essai/fabriquer.sh` : fabrique deux fois la même appli dans `montre-essai/sortie/` (Java et outils Android dans `C:\Android`). `eswim-essai.apk` va sur la vraie montre et parle au site en ligne ; `eswim-essai-pc.apk` va dans la montre simulée et parle au site qui tourne sur ce PC.
- `node montre-essai/seances.mts` : refait les séances d'exemple (la liste `CHOISIES`, en haut du fichier) dans `assets/seances.json`.

## L'essayer sur le PC

Double-cliquer sur `tester-sur-pc.cmd` : une montre simulée s'ouvre dans une fenêtre, avec l'appli dedans, et le site s'ouvre dans le navigateur (une à deux minutes).
Le site joue le rôle du téléphone : tout se passe sur le PC, rien ne va en ligne.

- Toucher : cliquer. Faire défiler : la molette, ou garder le clic et glisser.
- Bouton Retour : la flèche en haut de la barre, à droite du cadran. La garder une seconde ouvre les commandes.
- Dans la fenêtre noire : O rouvre l'appli, S rouvre le site, Q éteint tout.

Les vibrations et le mode anti-eau ne s'essaient que sur une vraie montre.

## L'installer sur la montre

Pour les nageurs, le guide est sur le site, sans PC : https://eswim.pages.dev/?montre-samsung. Depuis ce PC :

La montre et le PC sont sur le même Wi-Fi (pas celui de l'école, qui sépare souvent les appareils : un partage de connexion marche aussi).

1. Sur la montre : Paramètres > À propos de la montre > Informations sur le logiciel, puis toucher 5 fois « Version du logiciel ».
2. Paramètres > Options de développement : activer « Débogage ADB », puis « Débogage sans fil ».
3. Dans « Débogage sans fil », toucher « Associer un nouvel appareil » : la montre affiche un code, une adresse et un port.
4. Sur le PC, avec cette adresse et ce port : `C:\Android\sdk\platform-tools\adb.exe pair ADRESSE:PORT`, puis taper le code.
5. Revenir à l'écran « Débogage sans fil » : l'adresse est la même, **le port est différent**. `C:\Android\sdk\platform-tools\adb.exe connect ADRESSE:PORT`
6. `C:\Android\sdk\platform-tools\adb.exe install -r montre-essai\sortie\eswim-essai.apk`

Après l'installation : couper « Débogage sans fil » et « Débogage ADB » sur la montre.

## Publier une nouvelle version

1. Dans `fabriquer.sh`, augmenter `--version-code` et `--version-name`, puis fabriquer et essayer.
2. Copier `montre-essai/sortie/eswim-essai.apk` sur `public/eswim-montre.apk`. Le fichier part avec le site.

Les montres ne se mettent pas à jour seules : chacun réinstalle le nouveau fichier par-dessus, sans perdre ses séances.
**Garder une copie de `C:\Android\essai.keystore`**, la clé qui signe l'appli. Elle n'est pas dans le dépôt : sans elle, plus aucune mise à jour ne s'installe, il faut désinstaller l'appli.
