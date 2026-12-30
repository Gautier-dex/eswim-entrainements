# ESWIM : comment c'est fait

**Français** · [English](README.en.md)

La partie technique. Pour découvrir le site en images, c'est [la page d'accueil du dépôt](../README.md).

Le site est statique, écrit en **TypeScript sans framework** et construit avec **Vite**. Le catalogue est du HTML et du CSS, la
piscine du fond est en WebGL et en canvas 2D. L'espace entraîneurs ajoute une petite API et une base **Cloudflare D1**.
Rien d'autre : pas de dépendance à l'exécution, et l'hébergement est gratuit.

**Sommaire**

- [Lancer le site chez soi](#lancer-le-site-chez-soi)
- [Où est quoi](#où-est-quoi)
- [Comment ça marche](#comment-ça-marche) : [les données](#les-données) · [le calcul](#le-calcul-dune-séance) · [les deux langues](#les-deux-langues) · [la recherche et l'ordre](#la-recherche-et-lordre-des-séances) · [les adresses](#les-adresses) · [la montre Garmin](#la-montre-garmin) · [la piscine](#la-piscine) · [hors ligne](#hors-ligne) · [l'API](#lapi-et-les-comptes)
- [Voir une scène de la piscine](#voir-une-scène-de-la-piscine)
- [Mettre à jour les séances](#mettre-à-jour-les-séances)
- [Mettre en ligne](#mettre-en-ligne)
- [Installer l'espace entraîneurs](#installer-lespace-entraîneurs)
- [Dépannage : page blanche](#dépannage--page-blanche-ou-séances-manquantes-sur-un-seul-pc)

## Lancer le site chez soi

Il faut Node 22.18 ou plus récent : l'API locale se sert de son SQLite intégré, et les scripts de sa lecture directe du TypeScript.

```
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:5173, la page anglaise sur http://localhost:5173/en/, et l'espace entraîneurs sur
http://localhost:5173/admin/. En local, on s'y connecte avec `admin` / `admin-local` : la base est un simple fichier, `.local/eswim.sqlite`, sans lien avec le vrai site.

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run dev` | le site en développement, avec l'API locale |
| `npm run build` | vérifie les types, puis génère le site dans `dist/` |
| `npm run preview` | sert `dist/` sur http://localhost:4173, copie hors ligne et API locale comprises |
| `npm run verifier` | vérifie que chaque séance tombe juste, au mètre près, jusque dans les fichiers pour montres Garmin |
| `npm run qualite` | relit les séances comme un entraîneur : nage pas dite, trop de papillon d'affilée… (`-- --liste`, `-- --id 190`) |
| `npm run anglais` | vérifie que chaque ligne de chaque séance a son anglais ([plus bas](#les-deux-langues)) |
| `npm run parcours` | essaie tout le trajet d'une séance personnelle : privée, soumise, acceptée, refusée, corrigée, et ce qui doit être refusé |
| `npm run objectifs` | recalibre les catégories « Jambes » et « Technique » (`-- --essai` pour voir sans écrire) |

Pour essayer le site sans réseau : l'ouvrir une fois avec `npm run preview`, arrêter la commande, recharger la page.
`Ctrl + F5` recharge sans passer par la copie hors ligne.

## Où est quoi

```
index.html              la page publique, en français
en/index.html           la même page, en anglais
admin/index.html        la même page, en mode entraîneur
src/                    le site (ce dossier)
  main.ts               catalogue, filtres, fiche, impression, démarrage
  calcul.ts             lit le texte d'une séance : mètres, nages, matériel, durée
  selection.ts          l'ordre « Recommandées »
  langue.ts             français ou anglais : bi() et tx()
  anglais.ts            traduit le texte des séances, sur /en/ seulement
  bassin.ts             le mode bassin
  fit.ts                une séance en étapes pour montre Garmin, et en fichier FIT pour notre appli
  garmin-connect.ts     ces étapes en fichier .json, à importer dans Garmin Connect
  garmin.ts             « Montre Garmin » : la fenêtre qui donne ce fichier et son mode d'emploi
  lexique.ts            le jargon et ses définitions
  derouler.ts           déroule une séance en étapes, une par série, pour la montre
  montre.ts             « Envoyer sur ma montre », dans les favoris
  installer.ts          « Installer l'appli » : le fichier pour Galaxy Watch et comment le mettre sur la montre
  editeur.ts            l'éditeur, pour les entraîneurs et pour les séances personnelles
  carnet.ts             « Mes séances » : la copie sur l'appareil et les échanges avec l'API
  perso.ts              ce qu'on en voit : états, code personnel, soumission, réponse d'un entraîneur
  compte.ts             connexion, profil, gestion des comptes
  commun.ts, icones.ts  ce que le catalogue et l'éditeur partagent
  ambiance.ts           jour ou nuit
  sw.js                 la copie hors ligne (service worker)
  secours.js            recharge une page restée vide pendant une mise en ligne
  pool/                 la piscine animée
functions/              l'API, exécutée par Cloudflare
public/data/            les séances, en JSON, et leurs dictionnaires anglais
scripts/                import du Word, vérifications, icônes
montre-essai/           l'appli pour Galaxy Watch, avec son mode d'emploi
montre-garmin/          l'appli pour montres Garmin, en essai (rien n'en part avec le site)
docs/captures/          les images de la page d'accueil du dépôt
vite.config.ts          le build, l'API locale, la fabrication de sw.js
```

Le code est commenté en français, et chaque fichier commence par dire à quoi il sert.

## Comment ça marche

```mermaid
flowchart LR
  json["public/data/*.json<br>les séances publiées"] --> page
  modifs["GET /api/modifs<br>les corrections"] --> page
  vues["GET /api/vues<br>le compteur anonyme"] --> page
  page["main.ts<br>le catalogue"] --> liste["la liste, les fiches,<br>le mode bassin"]
  page -. "chargée à part" .-> piscine["pool/<br>la piscine"]
  coach["un entraîneur<br>dans /admin/"] --> api["functions/<br>l'API"] --> d1[("base D1")]
  d1 --> modifs
  d1 --> vues
```

Au démarrage, la page demande tout en même temps et affiche la liste dès que les séances et les corrections sont là. Si l'API ne répond
pas, le site marche quand même, avec les dernières corrections gardées sur l'appareil. La piscine est un fichier à part, plus lourd que
le reste du code : elle arrive quand elle arrive, sans retarder la liste.

### Les données

| Fichier de `public/data/` | Contenu |
| --- | --- |
| `seances.json` | 270 séances du Word du club |
| `seances-web.json` | 701 séances traduites de sites de clubs et de fédérations, avec leur source |
| `seances-instagram.json` | 61 séances de coachs sur Instagram, avec leur source |
| `versions.json` | les versions courtes, 2 000 m et 1 000 m |
| `en.json`, `en-versions.json` | l'anglais de tous ces textes, ligne par ligne |

Une séance contient des blocs, un bloc contient des lignes, et une ligne est du texte (« 8 × 75 dos »). Une ligne peut avoir des
sous-lignes (`niveau: 2`) : elles la détaillent (« 25 jb », « 50 educ »), ou sont les lignes d'un tour (« 5 × 350 : », avec les mètres d'un tour et les deux-points ; l'éditeur écrit ces mètres tout seul). Les types sont dans
[`types.ts`](types.ts).

**Ces fichiers ne sont jamais modifiés par le site.** Les corrections des entraîneurs vivent dans la base et s'appliquent par-dessus,
dans le navigateur. Revenir au texte d'origine, c'est donc simplement effacer la correction.

### Le calcul d'une séance

[`calcul.ts`](calcul.ts) lit le texte comme le ferait un nageur : « 4 × 50 », « 3 × (50 + 25) », « 400 en 100 crawl, 100 dos »… Il en tire les mètres de
chaque ligne, le volume des blocs, le total, la part de chaque nage et le matériel. L'éditeur, le mode bassin et les
scripts utilisent tous ce même fichier, donc les mêmes chiffres.

Il estime aussi la durée. Chaque ligne a son allure (nage, jambes, éducatifs, palmes, sprint), puis s'ajoutent les
récupérations et 4 minutes par bloc. Le réglage vient du club : une séance de 2 400 m dure environ 1 h 40.

Quand une ligne est illisible (« puis redescendre de 175 à 25 »), on écrit ses mètres à la main, dans son champ `metres`
ou dans la case prévue de l'éditeur.

### Les deux langues

Le français est à l'adresse `/`, l'anglais à `/en/` : deux vraies pages, avec le même code. [`en/index.html`](../en/index.html) ne diffère de
`index.html` que par son titre et par `data-langue="en"`, que lit [`langue.ts`](langue.ts).

- **Les mots du site** sont écrits dans les deux langues, côte à côte : `bi("Fermer", "Close")`. Les répliques de la piscine aussi.
- **Les séances** restent en français dans les données, et tous les calculs lisent ce français. L'anglais n'est mis qu'au moment d'afficher,
  par `tx("200 dos souple")`.

Le dictionnaire va du français à l'anglais, ligne par ligne, sans les nombres : `"{a} × {b} dos souple, {c} s de récup"` →
`"{a} × {b} easy back, {c} s rest"` sert à toutes les distances. Environ 10 000 entrées suffisent aux 1 032 séances et à leurs versions courtes.

Une ligne qu'il ne connaît pas, écrite par un entraîneur dans l'éditeur, est traduite morceau par morceau avec un petit glossaire
([`anglais.ts`](anglais.ts)). S'il manque encore un seul mot, la ligne s'affiche en français, entière, plutôt qu'à moitié traduite.

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run anglais` | liste les lignes sans anglais, et les traductions qui ont perdu un nombre ou gardé un mot français |
| `npm run anglais -- --en-ligne` | la même chose, avec les séances corrigées ou ajoutées sur le vrai site |
| `npm run anglais -- --manque a-traduire.json` | écrit les lignes à traduire dans un fichier, à remplir |
| `npm run anglais -- --ajouter a-traduire.json` | range le fichier rempli dans les dictionnaires |

À lancer après chaque changement dans les séances. L'espace entraîneurs et l'appli pour la montre sont en français seulement :
dans l'espace entraîneurs, le bouton EN mène au site public anglais, et FR ramène ensuite à l'espace.

### La recherche et l'ordre des séances

La recherche ignore les accents et connaît les abréviations : « jambes » trouve « jb », et en anglais « freestyle » trouve « free ». Un nombre se cherche entier, donc « 100 » ne trouve pas « 1000 ».

L'ordre « Recommandées » ([`selection.ts`](selection.ts)) se fait en deux temps :

1. **Une note par séance.** Un tirage qui change chaque jour, plus un coup de pouce aux séances complètes, aux nouveautés et aux plus
   vues. Les séances déjà ouvertes sur l'appareil passent derrière.
2. **Un choix carte par carte**, qui évite de répéter l'objectif, le niveau, la distance, la nage ou l'origine des cartes précédentes.

L'historique qui sert à ce classement reste sur l'appareil.

### Les adresses

Tout ce qu'on voit est dans l'adresse, donc tout se partage par un lien. Les mêmes adresses marchent en anglais, après `/en` : les noms y
restent en français, pour qu'un lien passe d'une langue à l'autre.

| Adresse | Ce qu'elle ouvre |
| --- | --- |
| `/?objectif=Technique&duree=90-120&niveau=intermediaire` | un catalogue filtré (aussi `q`, `distance`, `nage`, `materiel`, `tri`, `page`) |
| `/#/seance/67` | une séance |
| `/#/seance/67/2000` | sa version 2 000 m (ou `/1000`) |
| `/#/seance/67/bassin` | le mode bassin |
| `/admin/#/seance/67/modifier` | l'éditeur |
| `/admin/#/nouvelle` | une nouvelle séance |
| `/?mes=1` | « Mes séances », celles de cet appareil |
| `/#/creer`, `/#/ma-seance/<id>` | écrire une séance, ouvrir une des siennes (aussi `/coach`, `/modifier`, `/bassin`) |
| `/admin/?soumises=1`, `/admin/#/soumise/<id>` | les séances à valider, l'une d'elles (aussi `/proposer`) |

### La Galaxy Watch

« Envoyer sur ma montre », dans les favoris, est ouvert à tous. Le nageur coche les séances à envoyer, 30 au plus, et choisit leurs versions, une ou plusieurs (`montre: ["originale", "2000"]`). Une seule devient celle du favori, partout sur le site ; un favori décoché est retenu
avec `montre: false` dans les favoris de l'appareil, les autres et les prochains partent tout seuls. L'appli ([`montre-essai/`](../montre-essai/LISEZMOI.md)) n'est pas sur le Play Store :
« Installer l'appli » donne le fichier [`public/eswim-montre.apk`](../public/eswim-montre.apk) et explique comment l'envoyer à la montre depuis un téléphone Android,
avec Wear Installer 2, ou depuis un ordinateur. La fenêtre s'ouvre aussi depuis le bas de page et par `/?montre-samsung`.
Le service worker ne garde pas ce fichier. Pour en publier une nouvelle version, voir le [mode d'emploi de l'appli](../montre-essai/LISEZMOI.md#publier-une-nouvelle-version).

### La montre Garmin

Le bouton « Montre Garmin » d'une fiche donne la séance en fichier `.json`, dans la version et pour le bassin choisis. Sur un ordinateur, le nageur
l'importe dans son compte Garmin Connect avec [une extension Chrome gratuite](https://github.com/fulippo/share-your-garmin-workout), qui n'est ni de Garmin ni
de nous, puis l'envoie à sa montre. Essayé pour de vrai le 30 décembre 2026.

Le fichier est fabriqué dans le navigateur, au clic ([`garmin-connect.ts`](garmin-connect.ts)) : il existe donc pour chaque séance et chaque version, et suit les
corrections des entraîneurs sans rien à refaire. Pas de serveur, pas de compte ESWIM.

**À l'essai** : en ligne, ce bouton ne se montre qu'après une visite par `/?montre`, que l'appareil retient. Sans elle, le bandeau des favoris ne parle que des Galaxy Watch.
La fenêtre est dans les deux langues ; les noms des séries, dans le fichier, sont en français.

**Pourquoi une extension ?** Garmin Connect n'a pas de bouton pour importer une séance. Les voies possibles, vérifiées en décembre 2026 :

| Voie | Ce qu'il en est |
| --- | --- |
| Importer un fichier FIT ou TCX dans Garmin Connect | impossible : Connect n'importe que des activités et des parcours, et a refusé les deux |
| L'API officielle de Garmin (« Training API ») | possible, même depuis un téléphone, mais l'association doit déposer un dossier, il faut un serveur, et chaque nageur doit relier son compte Garmin |
| Une petite appli ESWIM sur la montre (Connect IQ) | possible depuis un téléphone, sans câble : l'appli télécharge un fichier FIT à travers Garmin Connect. [Workout Planner](https://workoutplanner.io/) annonce le faire, piscine comprise. Écrite dans [`montre-garmin/`](../montre-garmin/LISEZMOI.md), branchée sur le site et essayée en simulation ; reste à l'essayer sur une vraie montre et à publier. La Swim 2 n'accepte pas cette appli |
| Importer un fichier `.json` dans Garmin Connect, avec [une extension Chrome](https://github.com/fulippo/share-your-garmin-workout) | **la voie choisie**. Il faut un ordinateur. Garmin ne documente pas ce format, et l'extension s'appuie sur la page de Garmin : l'un ou l'autre peut changer sans prévenir |
| Copier un fichier FIT par USB | demande un ordinateur et le câble de la montre : écarté |

[`derouler.ts`](derouler.ts) met la séance en étapes, puis [`fit.ts`](fit.ts), chargé seulement quand il sert, les adapte à ce que les montres savent suivre.
Le fichier `.json` et le fichier FIT de l'appli partent des mêmes étapes :

- **50 étapes au plus**, répétitions et repos compris (la limite de Garmin Connect). Presque toutes les séances y tiennent. Les autres sont coupées en deux
  fichiers, entre deux blocs quand c'est possible.
- **Pas de répétition dans une répétition** : des montres s'y perdent. Les tours qui en contiennent sont écrits en entier.
- **Jambes et godille en « éducatif »** : la montre compte les longueurs avec les bras. Le nageur appuie sur LAP à chaque arrivée.
- **Un repos seulement quand la séance en donne un.** Sinon, la montre passe à la suite toute seule. Un « départ 1'45 » reste dans le texte de l'étape.
- **La longueur du bassin est dans le fichier**, et la montre ne laisse plus la changer : d'où le choix 25 m ou 50 m.
- **Les consignes sans mètres** (sauts, gainage au bord) sont un repos qui dure jusqu'au bouton LAP. Avant ou après la nage, elles vont dans le texte de
  l'étape voisine.

`npm run verifier` écrit les fichiers de toutes les séances et de leurs versions courtes, dans les deux formats, puis les relit : mètres, étapes, repos.
`node scripts/garmin-connect.mts --vers dossier --en-ligne` écrit tous les `.json`, rangés par bassin et par version, avec leur liste.
`node scripts/garmin.mts --vers dossier` garde les FIT. `--sdk chemin` les relit aussi avec le décodeur officiel de Garmin (paquet npm `@garmin/fitsdk`,
installé hors du projet : le site n'en dépend pas).

### La piscine

Tout est dans [`pool/`](pool), sur deux calques :

- **l'eau** ([`water.ts`](pool/water.ts)), en WebGL : carrelage, lignes noires, reflets, ondulation, projecteurs la nuit ;
- **la vie** ([`swimmers.ts`](pool/swimmers.ts) et les autres), en canvas 2D : nageurs, lignes d'eau, décor, visiteurs.

Un nageur est un petit squelette en 3D regardé d'en haut. À chaque image, ses articulations se placent selon sa nage : c'est ce qui
permet une vraie culbute au mur.

| Fichier | Son rôle |
| --- | --- |
| `index.ts` | monte la piscine et fait tourner l'animation |
| `evenements.ts` | le chef d'orchestre : qui vient, et quand |
| `champions.ts`, `entraineurs.ts`, `phrases.ts` | les vedettes, les coachs et ce qu'ils disent |
| `creneaux.ts`, `clubs.ts` | les lignes réservées et les couleurs des clubs |
| `requin.ts`, `poissons.ts`, `passages.ts` | le requin, les deux poissons, les surprises de saison |
| `saison.ts`, `decor.ts`, `decor-dessins.ts`, `plage.ts` | la saison, son décor et le bord du bassin |
| `cadence.ts` | dessine moins finement si l'appareil n'arrive pas à suivre, et remonte quand ça va mieux |

Pour rester léger, ce qui revient à chaque image est peint une fois puis réutilisé. L'animation s'arrête quand on ne la voit pas : onglet
caché, mode bassin, fiche ouverte sur téléphone.

> [!IMPORTANT]
> Les champions et deux des entraîneurs sont de vraies personnes. Dans `phrases.ts`, une phrase entre guillemets est une vraie citation, avec sa
> source en commentaire, et son anglais en est la traduction fidèle. Sans guillemets, c'est une réplique écrite pour le site.

### Hors ligne

Au build, `vite.config.ts` publie [`sw.js`](sw.js) avec la liste des fichiers à garder et un numéro de version tiré de leur contenu. Un seul fichier
change, et le navigateur prend la nouvelle version à la visite suivante.

| Ce qu'on demande | D'où ça vient |
| --- | --- |
| la page, dans les deux langues | le réseau, 3 s au plus, sinon la copie |
| les séances et leur anglais | la copie tout de suite, puis une mise à jour en arrière-plan |
| le code, les polices, les icônes | la copie |
| `/admin/` et l'API | toujours le réseau, jamais de copie |

Il n'y a pas de copie hors ligne avec `npm run dev`.

### L'API et les comptes

Toute l'API est dans [`functions/_lib/api.ts`](../functions/_lib/api.ts), avec la liste des adresses en tête de fichier. Le même code tourne sur Cloudflare et en
local.

- `modifs.ts` : les séances corrigées ou ajoutées. Chaque enregistrement est aussi recopié dans un historique. Les tables se créent toutes seules.
- `comptes.ts` : les comptes et les sessions. Les mots de passe ne sont gardés que sous forme d'empreinte (PBKDF2 salé), le cookie de
  session dure 30 jours, et 5 essais ratés en 15 minutes bloquent la connexion 15 minutes.
- `vues.ts` : combien de fois chaque séance est ouverte. Un nombre par séance, ni cookie ni adresse IP. Une vue vieille de
  30 jours compte moitié moins.
- `montres.ts` : les montres reliées par un code à six chiffres, valable dix minutes et une seule fois. Une ligne par montre, avec les séances à y
  mettre, déjà déroulées par le navigateur ([`derouler.ts`](derouler.ts)). Les secrets de la montre et du téléphone ne sont gardés que sous forme d'empreinte.
- `perso.ts` : les séances personnelles. Elles sont rangées par carnet, ouvert par un code de 12 caractères dont seule l'empreinte est gardée : le code ne
  se retrouve pas, et changer d'appareil sans l'avoir noté perd le carnet. Une séance est `privee`, `soumise`, `refusee`, `modifs`, `publique` ou
  `retiree`. Les entraîneurs ne reçoivent que les `soumise`. Acceptée, elle est copiée dans `modifs` comme une séance ajoutée par un entraîneur, et suit
  le même chemin. Le serveur relit chaque texte (longueur, format) et refait les calculs, refuse ce qui vient d'une page en retard, et
  limite les envois : 60 séances par carnet, 5 en attente, et un nombre d'essais par quart d'heure.
- `garmin.ts` : la même liaison pour l'appli Garmin, qui reçoit une liste légère, puis un entraînement FIT à la fois ([`fit.ts`](fit.ts)).

Une page ouverte ne change pas sous les yeux : elle redemande les corrections quand on y revient, au plus une fois toutes les 30 secondes.

## Voir une scène de la piscine

Pas besoin d'attendre Noël ni le requin. Ces paramètres marchent aussi sur le vrai site :

| À ajouter à l'adresse | Effet |
| --- | --- |
| `?ambiance=nuit` ou `jour` | force la nuit ou le jour |
| `?saison=noel` | une saison : `noel`, `hiver`, `printemps`, `ete`, `automne`, `halloween` |
| `?requin` | le requin arrive vite, et revient souvent |
| `?evenement=finale` | une scène : `champion`, `marchand`, `finale`, `lucas`, `bowman`, `eswim`, `traineau`… |
| `?evenement=club` | une ligne réservée : `club`, `ecole`, `aquagym`, `invites`, `relais` |
| `?evenements` | tout s'enchaîne sans attendre |

Ils se combinent : `?saison=halloween&ambiance=nuit`. Le détail de chaque scène est dans [DESIGN.md](../DESIGN.md).

## Mettre à jour les séances

Les séances du club viennent du fichier `Entrainements SwimSwam - moins de 4500.docx`. Le script lit les titres du Word (Titre 1 : niveau,
Titre 2 : tranche de distance, Titre 3 : « n : titre »).

1. Importer le Word dans `public/data/seances.json`. Les mètres saisis à la main sont repris de l'ancien fichier.

   ```
   py -m pip install python-docx
   py scripts/import_docx.py "chemin/vers/Entrainements SwimSwam - moins de 4500.docx"
   ```

2. Recalibrer les catégories. « Jambes » et « Technique » ne restent que si le titre les annonce, ou si elles font au
   moins 25 % (jambes) ou 20 % (technique) des mètres.

   ```
   npm run objectifs
   ```

3. Vérifier que tout tombe juste : chaque bloc égale la somme de ses lignes, et le total la somme des blocs.

   ```
   npm run verifier
   ```

4. Relire les séances comme un entraîneur, avec les règles ci-dessous.

   ```
   npm run qualite -- --liste
   ```

5. Traduire les lignes nouvelles ([les deux langues](#les-deux-langues)).

   ```
   npm run anglais
   ```

Les trois dernières commandes sont aussi à lancer avant toute mise en ligne qui touche à `public/data/` ou à `calcul.ts`. En cas de problème, elles
s'arrêtent en erreur et en donnent la liste.

> **Attention** : les séances du Word ont été relues et réécrites dans `seances.json` (nages précisées, séries alternées, sous-lignes).
> Réimporter le Word efface ce travail. Pour ajouter des séances, mieux vaut les importer à part, puis les ajouter au fichier.

### Une bonne séance

Demandé par le responsable du club, vérifié par [`qualite.mts`](../scripts/qualite.mts) :

1. **On sait toujours quoi nager.** « 25 jb, 50 nage » ne suffit pas : jambes de quoi, et quelle nage ? On écrit « 25 jb crawl, 50 crawl », ou
   la nage est dite par la ligne du dessus ou le titre du bloc. « Nage au choix » est un choix, donc c'est clair.
2. **Jamais trop d'affilée dans une nage dure.** Papillon : 200 m au plus, éducatifs et ondulations compris. Brasse 500, dos 600,
   4 nages 1 200, jambes 800 (500 dans une même nage), comptés sur toute la séance, d'un bloc à l'autre. Au-delà, une autre nage ou un 50 souple vient couper.
3. **On alterne.** « 6 × 100 pap », puis « 6 × 100 dos », puis « 6 × 100 br » devient « 5 × 350 : » avec un 100 pap, un 100 dos, un 100 br et un 50 souple.
4. **On ne s'ennuie pas.** Au-delà de 1 000 m dans une seule nage, quelque chose change : la respiration, l'allure, le matériel.
5. **Le détail va dans des sous-lignes** dès qu'il a trois morceaux : « 600 souple », puis « 200 dos », « 200 brasse », « 200 crawl » en dessous.
   Elles sont comprises dans les 600, au mètre près.
6. **On sait combien se reposer.** Une séance avec des séries dit ses repos ou ses départs. Quand l'auteur n'en donnait aucun, ESWIM en a ajouté,
   selon la distance et l'allure (un 50 souple : 15 s ; normal : 20 s ; rapide : 30 s ; à fond : 1'00), avec une note « Repos conseillés par ESWIM ».
7. **Le titre dit ce qu'on nage**, pas une date ni un numéro, et chaque séance a au moins une catégorie.
8. **On récupère entre deux séries dures.** Un 50 ou un 100 souple, dans une autre nage, sépare « 4 × 50 allure course » de « 200 allure course ».
   Une version courte garde la récupération de sa séance d'origine : elle peut donc faire 1 050 ou 2 200 m, pas forcément 1 000 ou 2 000 pile
   (contrôle dans [`recuperer.mts`](../scripts/recuperer.mts)).

## Mettre en ligne

Le site est sur Cloudflare Pages (projet `eswim`), à l'adresse https://eswim.pages.dev. **Chaque push sur `main` le republie.**

| Réglage du projet | Valeur |
| --- | --- |
| Framework preset | `Vite` (ou aucun) |
| Commande de build | `npm run build` |
| Dossier de sortie | `dist` |
| Version de Node | lue dans `.node-version` |

Le catalogue pourrait être hébergé ailleurs (Azure Static Web Apps, par exemple). L'espace entraîneurs, lui, dépend de Cloudflare.

## Installer l'espace entraîneurs

À faire une seule fois, dans Cloudflare. Environ 5 minutes, sans carte bancaire.

1. **Créer la base** : Storage & databases → D1 SQL Database → *Create database*, nom `eswim`.
2. **La relier au site** : Workers & Pages → projet `eswim` → Settings → Bindings → *Add* → *D1 database*, variable `DB`, base `eswim`.
3. **Choisir le compte administrateur** : même projet → Settings → Variables and secrets → *Add* :
   - `ADMIN_IDENTIFIANT` (type *Text*) ;
   - `ADMIN_MOT_DE_PASSE` (type *Secret*) : un mot de passe long, connu de toi seul.
4. **Redéployer** : Deployments → *Retry deployment*, ou un nouveau push.
5. **Créer les comptes** : ouvrir https://eswim.pages.dev/admin/, se connecter, puis « Mon profil » → « Comptes des entraîneurs ». Le bouton
   « Générer » propose un mot de passe facile à dicter.

L'administrateur peut donner un nouveau mot de passe ou supprimer un compte (10 entraîneurs au maximum). Chaque entraîneur change son nom, sa photo et son mot
de passe dans « Mon profil ».

Sans la base, le site public marche normalement et l'espace entraîneurs répond par une erreur 503.

## Dépannage : page blanche, ou séances manquantes, sur un seul PC

**Ce qu'on voit.** Sur un ordinateur, le site s'affiche une fois sur deux : page blanche, ou séances manquantes. Dans les outils du navigateur
(F12, onglet Réseau), des fichiers échouent avec `net::ERR_HTTP2_PROTOCOL_ERROR`, et ce ne sont pas toujours les mêmes.

**Pourquoi.** L'antivirus **Bitdefender** analyse le trafic chiffré du navigateur et coupe certaines connexions vers Cloudflare. Le site n'y est
pour rien : il marche au même moment sur un téléphone en 4G.

**Que faire**, dans Bitdefender :

1. Ouvrir **Protection → Protection Web (Online Threat Prevention) → Paramètres**.
2. Dans **Gérer les exceptions**, ajouter `eswim.pages.dev`.
3. Fermer et rouvrir le navigateur, puis recharger avec `Ctrl + F5`.

Cette exception suffit : inutile de désactiver toute la protection web.
