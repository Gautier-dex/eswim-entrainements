# L'appli ESWIM pour montres Garmin

La montre affiche les favoris du nageur. Il en choisit un, l'appli télécharge l'entraînement à travers le téléphone, sans câble, et le donne à
**Natation en piscine**, la fonction de Garmin : c'est elle qui guide et qui compte les longueurs.

**Où on en est (28 décembre 2026) : la montre simulée et le vrai site, lancé sur ce PC, marchent ensemble, sauf un point que seule une vraie montre peut
trancher** (voir plus bas). Un zip est prêt pour cet essai. Rien n'est publié. Sur le site en ligne, « Envoyer sur ma montre » ne se montre qu'après une visite par `/?montre`.

## Ce que voit le nageur

1. La première fois, la montre affiche un code à 6 chiffres. Il le tape sur le site, dans ses favoris. Pas de compte, pas de mot de passe.
2. La montre montre ses favoris, et « Bassin » (25 ou 50 m).
3. Il choisit une séance, la montre demande s'il faut lancer l'entraînement, il confirme.

Ensuite les favoris suivent tout seuls : la montre redemande la liste à chaque ouverture de l'appli.

Une séance de plus de 50 étapes est en deux parties. Les cinq dernières séances ouvertes marchent sans le téléphone.

## L'essayer sur ce PC

Il faut, hors du projet : le [SDK Connect IQ](https://developer.garmin.com/connect-iq/sdk/) dans `C:\Garmin\sdk`, les montres simulées (avec le SDK Manager
et un compte Garmin), Java dans `C:\Android\jdk`, et la clé qui signe l'appli dans `C:\Garmin\cle\cle-eswim.der`. **Cette clé ne va jamais dans le projet, et
il faut en garder une copie : sans elle, on ne peut plus mettre à jour une appli publiée.**

```powershell
npm run dev
```

```powershell
node montre-garmin/passerelle.mts
```

```powershell
montre-garmin\essayer.cmd fenix7
```

Une fenêtre pour chacune : le site (http://localhost:5173, où l'on tape le code dans la vue « Favoris »), la passerelle par laquelle la montre simulée lui
parle, puis l'appli, fabriquée et ouverte dans la montre simulée. Dans le simulateur, décocher une fois « Settings > Use Device HTTPS Requirements » : la
passerelle n'est pas en HTTPS.
Une seule fabrication à la fois dans ce dossier : deux en même temps se gênent.

## Le zip à donner pour l'essayer sur une vraie montre

```powershell
node montre-garmin/paquet.mts
```

Il fabrique l'appli pour chaque montre de `manifest.xml` et range tout dans `montre-garmin/sortie/ESWIM-essai-Garmin.zip` : un dossier par modèle, et un mode
d'emploi de deux pages, en PDF, dont la source est dans [`mode-d-emploi/`](mode-d-emploi/index.html). La personne copie `ESWIM.prg` dans `GARMIN/Apps` avec son câble de charge,
et raconte ce qui se passe. La première fois, la fabrication prend plusieurs minutes ; ensuite, seulement si l'appli a changé.
La clé qui signe n'est jamais dans le zip.

**Si le site change** (les favoris, le bouton « Envoyer sur ma montre »), refaire les images du mode d'emploi, sur un écran de téléphone.

## Le point à vérifier sur une vraie montre

Le simulateur (SDK 9.3.1) jette sans rien dire les entraînements de **natation**. Il ne garde que quatre sports : général, course, vélo et multisport. C'est
pareil sur la fēnix 7, la fēnix 8 et la vívoactive 5, même avec le fichier le plus simple. La passerelle change donc le sport, et rien d'autre, pour que
l'essai aille jusqu'au bout (`--natation` envoie les vrais fichiers).

Une vraie montre accepte-t-elle la natation par cette voie ? Garmin ne le dit nulle part. [Workout Planner](https://workoutplanner.io/) annonce le faire sur
Forerunner 255, 265, 955, 965, fēnix 7, 8 et epix, mais c'est son auteur qui le dit. **À essayer avant de publier quoi que ce soit.** Le plus simple : une
personne qui a une de ces montres installe leur appli, gratuite, et s'envoie une séance de piscine. Si elle s'ouvre, notre voie est la bonne.
Si la réponse est non, la montre affiche « Cette montre ne prend pas les séances de piscine », et il faudra que l'appli guide elle-même.

## Ce que le site répond

Le code et le jeton sont ceux de la montre Samsung (`POST /api/montre`, `/api/montre/lien`). Deux adresses sont à la Garmin, dans
[`functions/_lib/garmin.ts`](../functions/_lib/garmin.ts) :

| Adresse | Réponse |
| --- | --- |
| `GET /api/montre/garmin?version=` | `{ reliee, attend, version, seances? }` ; une séance : `{ id, titre, m, parties: { "25": 1, "50": 1 } }` |
| `GET /api/montre/garmin/seance.fit?id=&bassin=&partie=` | le fichier de `src/fit.ts`, en `application/vnd.ant.fit` |

La liste est légère exprès : une montre a trop peu de mémoire pour recevoir les séances entières. Le nombre de parties est compté dans le navigateur du
nageur ([`src/montre.ts`](../src/montre.ts)) : pour trente favoris, le serveur gratuit de Cloudflare n'en aurait pas le temps.

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `source/EswimApp.mc` | le départ : la liste, ou le code si la montre n'est pas reliée |
| `source/Liaison.mc` | le code à taper sur le site |
| `source/Liste.mc` | les favoris, le bassin, les parties |
| `source/Ouvrir.mc` | télécharge l'entraînement et le donne à la montre |
| `source/Seances.mc` | ce que la montre garde |
| `source/Site.mc`, `source/Adresse.mc` | les demandes au site, et son adresse (en ligne, ou ce PC pour l'essai) |
| `monkey.jungle`, `essai.jungle` | l'appli pour les vraies montres, et celle pour le simulateur |
| `passerelle.mts`, `essayer.cmd` | pour l'essayer sur ce PC |
| `paquet.mts`, `mode-d-emploi/` | le zip à donner à une personne qui a une vraie montre |

`manifest.xml` liste les montres : 78 modèles, ceux qui ont à la fois les entraînements de piscine et `PersistedContent.Workout` : Forerunner 245, 255, 265, 570,
745 et 9xx, fēnix 5 Plus à 9, epix, Enduro, Instinct, MARQ, et leurs cousines quatix, tactix, D2 et Descent. Toutes sont fabriquées ; neuf ont été
regardées en simulation. Pas les Venu 3, vívoactive, Forerunner 55 et 165, ni la Swim 2, qui n'accepte pas d'appli de ce genre. Pas non plus les Instinct
Crossover : leurs aiguilles passent devant le code.
