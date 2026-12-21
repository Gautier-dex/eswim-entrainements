# ESWIM – Entraînements

Catalogue des séances de natation d'ESWIM, avec recherche et filtres (distance, niveau, objectif, nage principale, matériel).

## Lancer en local

```
npm install
npm run dev
```

Puis ouvrir http://localhost:5173.

## Mettre à jour les séances depuis le Word

Les séances viennent de `Entrainements SwimSwam - moins de 4500.docx`. Le script lit les titres du Word
(Titre 1 = niveau, Titre 2 = tranche, Titre 3 = « n : titre ») et calcule les tags automatiquement.

```
py -m pip install python-docx
py scripts/import_docx.py "chemin/vers/Entrainements SwimSwam - moins de 4500.docx"
```

Le résultat est écrit dans `public/data/seances.json`. Les mètres saisis à la main sur une ligne (champ
`metres`, absent du Word) sont repris de l'ancien fichier.

Après un import, recalibrer les catégories « Jambes » et « Technique » (elles ne restent que si le titre
les annonce, ou si elles font au moins 25 % / 20 % des mètres de la séance) :

```
npm run objectifs
```

`npm run objectifs -- --essai` montre ce qui changerait sans rien écrire.

Puis vérifier que chaque séance tombe juste (les mètres lus dans les lignes de chaque bloc égalent son volume
écrit, et le total la somme des blocs, versions courtes comprises) :

```
npm run verifier
```

À lancer aussi avant chaque mise en ligne qui touche à `public/data/` ou à `src/calcul.ts` : la commande sort en
erreur avec la liste des écarts. Une ligne que le site ne sait pas lire (« puis redescendre de 175 à 25 ») reçoit
ses mètres à la main, dans le champ `metres` de la ligne (ou la case des mètres de l'éditeur).

## Construire

```
npm run build
```

Le site statique est généré dans `dist/`.

Pour essayer le site construit, avec le service worker qui le garde hors ligne et l'espace entraîneurs local :

```
npm run preview
```

Il s'ouvre sur http://localhost:4173. Pour vérifier qu'il marche sans réseau : l'ouvrir une fois, arrêter
`npm run preview`, puis recharger la page. `Ctrl + F5` recharge sans passer par la copie hors ligne.

## Mise en ligne (Cloudflare Pages, gratuit)

Le site est hébergé sur Cloudflare Pages, projet `eswim`, à l'adresse https://eswim.pages.dev. Il est relié au dépôt
GitHub : chaque push sur `main` republie le site.

Réglages du projet Cloudflare Pages :

- Framework preset : `Vite` (ou aucun)
- Commande de build : `npm run build`
- Dossier de sortie : `dist`
- Version de Node : lue dans `.node-version` (22)

## Espace entraîneurs

`/admin/` est le catalogue en mode entraîneur : chaque entraîneur peut **modifier** une séance (ou une de ses
versions vers 2 000 m / 1 000 m) et **ajouter** des séances. En écrivant, le total, le volume de chaque bloc,
les % des nages, la nage principale et le matériel se recalculent tout seuls (`src/calcul.ts`).

Les fichiers `public/data/*.json` ne changent pas : les modifications sont rangées dans une base Cloudflare D1
(table `modifs`, une ligne par séance modifiée, plus une table `historique` qui garde chaque enregistrement) et
le site les applique par-dessus au chargement. « Revenir au texte d'origine » efface la modification.

### Comptes des entraîneurs

Chaque entraîneur a son propre identifiant et son mot de passe, créés par l'administrateur :

- l'**administrateur** se connecte avec les deux réglages `ADMIN_IDENTIFIANT` et `ADMIN_MOT_DE_PASSE` du projet
  Cloudflare (voir plus bas). Dans le bandeau du haut, « Comptes des entraîneurs » permet d'ajouter un entraîneur
  (le bouton « Générer » propose un mot de passe facile à dicter), de lui donner un nouveau mot de passe s'il l'a
  oublié, ou de supprimer son compte ;
- un **entraîneur** se connecte avec ce qu'on lui a donné, et peut changer son mot de passe (« Mon mot de passe »).
  Il reste connecté 30 jours sur son appareil ;
- chaque modification porte le nom de la personne (« Modifiée par Léa Martin le … ») ;
- les mots de passe ne sont jamais gardés en clair (empreinte PBKDF2 salée), et 5 essais ratés en 15 minutes
  bloquent la connexion pendant 15 minutes.

Le code :

- `functions/_lib/api.ts` : toute l'API (`GET /api/modifs` et `/api/vues` pour tout le monde, `/admin/api/…` pour les entraîneurs) ;
- `functions/_lib/comptes.ts` : comptes, mots de passe, sessions ;
- `functions/_lib/modifs.ts` : la base (tables créées toutes seules) ;
- `functions/_lib/vues.ts` : le compteur anonyme des séances ouvertes, pour « Les plus vues » (une ligne par séance,
  ni cookie ni adresse IP ; le navigateur ne compte une séance qu'une fois par jour, et jamais depuis l'espace entraîneurs) ;
- `src/compte.ts` : les fenêtres de connexion et de gestion des comptes ; `src/editeur.ts` : l'éditeur.
- En local (`npm run dev`), `vite.config.ts` fait tourner la même API sur une base SQLite `.local/eswim.sqlite` ;
  ouvrir http://localhost:5173/admin/ et se connecter avec `admin` / `admin-local`.

### Mise en place dans Cloudflare (une seule fois, environ 5 minutes, sans carte bancaire)

1. **Base de données** : Storage & databases → D1 SQL Database → *Create database*, nom `eswim`.
   Les tables se créent toutes seules.
2. **Relier la base au site** : Workers & Pages → projet `eswim` → Settings → Bindings → *Add* →
   *D1 database* : nom de variable `DB`, base `eswim`.
3. **Compte administrateur** : même projet → Settings → Variables and secrets → *Add* :
   - `ADMIN_IDENTIFIANT` (type *Text*) : par exemple `gautier` ;
   - `ADMIN_MOT_DE_PASSE` (type *Secret*) : un mot de passe long, connu de vous seul.
4. **Redéployer** (Deployments → *Retry deployment*, ou un nouveau push) pour que la base et les réglages soient pris.
5. Ouvrir `https://eswim.pages.dev/admin/`, se connecter en administrateur, puis
   « Comptes des entraîneurs » pour créer les comptes.

Sans la base, le site public marche comme avant et l'espace entraîneurs refuse tout (erreur 503).
Cloudflare Zero Trust n'est pas utilisé.

Le site reste déployable plus tard sur Azure Static Web Apps (offre gratuite) avec les mêmes réglages, sauf
l'espace entraîneurs, qui dépend de Cloudflare.

## Dépannage

### Page blanche, ou une partie des séances manquantes, sur un seul PC

**Symptôme** : sur un ordinateur, le site s'affiche une fois sur deux. Selon le rechargement, la page
reste blanche, ou elle s'affiche avec moins de séances que prévu (par exemple sans les séances
Instagram). Dans les outils de développement du navigateur (F12, onglet Réseau), des fichiers
échouent avec l'erreur `net::ERR_HTTP2_PROTOCOL_ERROR`, et ce ne sont pas toujours les mêmes.

**Cause** : l'antivirus **Bitdefender** analyse le trafic chiffré des navigateurs (Chrome, Brave…)
et coupe certaines connexions HTTP/2 vers Cloudflare. Le site lui-même n'y est pour rien : les
mêmes fichiers se téléchargent normalement hors du navigateur, ou depuis un autre appareil.

**Solution**, dans Bitdefender :

1. Aller dans **Protection → Protection Web (Online Threat Prevention) → Paramètres**.
2. Dans **Gérer les exceptions**, ajouter `eswim.pages.dev`.
3. Fermer et rouvrir le navigateur, puis recharger le site avec `Ctrl + F5`.

Une exception pour le seul site suffit : inutile de désactiver toute la protection web. Pour
confirmer la cause, on peut ouvrir le site sur un téléphone en 4G : il y fonctionne normalement.

## Crédits

Icônes des catégories : [Hugeicons](https://hugeicons.com) (licence MIT), sauf « Départs, virages » et « Seuil », dessinées pour le club (`src/icones.ts`).
