# ESWIM: how it's made

[Français](README.md) · **English**

The technical part. To discover the site in pictures, see [the repository's home page](../README.en.md).

The site is static, written in **TypeScript with no framework** and built with **Vite**. The catalog is HTML and CSS; the
pool in the background is WebGL and 2D canvas. The coaches' area adds a small API and a **Cloudflare D1** database.
Nothing else: no runtime dependency, and hosting is free.

**Contents**

- [Run the site at home](#run-the-site-at-home)
- [What is where](#what-is-where)
- [How it works](#how-it-works): [the data](#the-data) · [the calculation](#working-out-a-workout) · [the two languages](#the-two-languages) · [search and order](#search-and-the-order-of-workouts) · [addresses](#addresses) · [the Garmin watch](#the-garmin-watch) · [the pool](#the-pool) · [offline](#offline) · [the API](#the-api-and-the-accounts)
- [See a pool scene](#see-a-pool-scene)
- [Update the workouts](#update-the-workouts)
- [Put it online](#put-it-online)
- [Set up the coaches' area](#set-up-the-coaches-area)
- [Troubleshooting: blank page](#troubleshooting-blank-page-or-missing-workouts-on-a-single-pc)

## Run the site at home

You need Node 22.18 or newer: the local API uses its built-in SQLite, and the scripts use its direct reading of TypeScript.

```
npm install
npm run dev
```

The site opens on http://localhost:5173, the English page on http://localhost:5173/en/, and the coaches' area on http://localhost:5173/admin/.
Locally, you log in there with `admin` / `admin-local`: the database is a plain file, `.local/eswim.sqlite`, with no link to the real site.

| Command | What it does |
| --- | --- |
| `npm run dev` | the site in development, with the local API |
| `npm run build` | checks the types, then builds the site into `dist/` |
| `npm run preview` | serves `dist/` on http://localhost:4173, offline copy and local API included |
| `npm run verifier` | checks that every workout adds up, to the meter, right down to the files for Garmin watches |
| `npm run qualite` | proofreads the workouts like a coach: stroke not given, too much butterfly in a row… (`-- --liste`, `-- --id 190`) |
| `npm run anglais` | checks that every line of every workout has its English ([more below](#the-two-languages)) |
| `npm run parcours` | tries the whole journey of a personal workout: private, submitted, accepted, turned down, corrected, and what must be refused |
| `npm run objectifs` | recalibrates the “Kick” and “Technique” categories (`-- --essai` to see without writing) |

To try the site offline: open it once with `npm run preview`, stop the command, reload the page.
`Ctrl + F5` reloads without going through the offline copy.

## What is where

```
index.html              the public page, in French
en/index.html           the same page, in English
admin/index.html        the same page, in coach mode
src/                    the site (this folder)
  main.ts               catalog, filters, workout page, printing, startup
  calcul.ts             reads the text of a workout: meters, strokes, gear, duration
  selection.ts          the “Recommended” order
  langue.ts             French or English: bi() and tx()
  anglais.ts            translates the text of the workouts, on /en/ only
  bassin.ts             pool mode
  fit.ts                a workout as steps for a Garmin watch, and as a FIT file for our app
  garmin-connect.ts     these steps as a .json file, to import into Garmin Connect
  garmin.ts             “Garmin watch”: the window that gives this file and how to use it
  lexique.ts            the jargon and its definitions
  derouler.ts           unrolls a workout into steps, one per set, for the watch
  montre.ts             “Send to my watch”, in the favorites
  installer.ts          “Install the app”: the Galaxy Watch file and how to put it on the watch
  editeur.ts            the editor, for the coaches and for personal workouts
  carnet.ts             “My workouts”: the copy on the device and the exchanges with the API
  perso.ts              what you see of it: states, personal code, submitting, a coach's answer
  compte.ts             login, profile, account management
  commun.ts, icones.ts  what the catalog and the editor share
  ambiance.ts           day or night
  sw.js                 the offline copy (service worker)
  secours.js            reloads a page left empty while a new version goes online
  pool/                 the animated pool
functions/              the API, run by Cloudflare
public/data/            the workouts, in JSON, and their English dictionaries
scripts/                Word import, checks, icons
montre-essai/           the Galaxy Watch app, with its manual
montre-garmin/          the app for Garmin watches, on trial (none of it goes online with the site)
docs/captures/          the pictures on the repository's home page
vite.config.ts          the build, the local API, the making of sw.js
```

The code is commented in French, and every file starts by saying what it is for.

## How it works

```mermaid
flowchart LR
  json["public/data/*.json<br>the published workouts"] --> page
  modifs["GET /api/modifs<br>the corrections"] --> page
  vues["GET /api/vues<br>the anonymous counter"] --> page
  page["main.ts<br>the catalog"] --> liste["the list, the workouts,<br>pool mode"]
  page -. "loaded separately" .-> piscine["pool/<br>the pool"]
  coach["a coach<br>in /admin/"] --> api["functions/<br>the API"] --> d1[("D1 database")]
  d1 --> modifs
  d1 --> vues
```

At startup, the page asks for everything at once and shows the list as soon as the workouts and the corrections are there. If the API
doesn't answer, the site still works, with the latest corrections kept on the device. The pool is a separate file, heavier than
the rest of the code: it arrives when it arrives, without holding up the list.

### The data

| File in `public/data/` | Contents |
| --- | --- |
| `seances.json` | 270 workouts from the club's Word document |
| `seances-web.json` | 701 workouts translated from the websites of clubs and federations, with their source |
| `seances-instagram.json` | 61 workouts from coaches on Instagram, with their source |
| `versions.json` | the short versions, 2,000 m and 1,000 m |
| `en.json`, `en-versions.json` | the English of all these texts, line by line |

A workout contains blocks, a block contains lines, and a line is text, in French (“8 × 75 dos”). A line can have
sub-lines (`niveau: 2`): they detail it (“25 jb”, “50 educ”), or are the lines of a round (“5 × 350 :”, with the meters of one round and the colon; the
editor writes these meters by itself). The types are in [`types.ts`](types.ts).

**The site never changes these files.** The coaches' corrections live in the database and are applied on top,
in the browser. So going back to the original text simply means deleting the correction.

### Working out a workout

[`calcul.ts`](calcul.ts) reads the text the way a swimmer would: “4 × 50”, “3 × (50 + 25)”, “400 en 100 crawl, 100 dos”… From it, it gets the meters of
each line, the volume of the blocks, the total, the share of each stroke and the gear. The editor, pool mode and the
scripts all use this same file, so they all get the same numbers.

It also estimates the duration. Each line has its own pace (swim, kick, drill, fins, sprint), then come the
rests and 4 minutes per block. The setting comes from the club: a 2,400 m workout takes about 1 h 40 min.

When a line can't be read (“puis redescendre de 175 à 25”), its meters are written by hand, in its `metres` field
or in the box the editor has for that.

### The two languages

French is at `/`, English at `/en/`: two real pages, with the same code. [`en/index.html`](../en/index.html) only differs from
`index.html` by its title and by `data-langue="en"`, which [`langue.ts`](langue.ts) reads.

- **The site's own words** are written in both languages, side by side: `bi("Fermer", "Close")`. The pool's lines too.
- **The workouts** stay in French in the data, and all the calculations read that French. The English is only put on at the moment of display,
  by `tx("200 dos souple")`.

The dictionary goes from French to English, line by line, with the numbers left out: `"{a} × {b} dos souple, {c} s de récup"` →
`"{a} × {b} easy back, {c} s rest"` works for every distance. About 10,000 entries are enough for the 1,032 workouts and their short versions.

A line it doesn't know, written by a coach in the editor, is translated piece by piece with a small glossary
([`anglais.ts`](anglais.ts)). If a single word is still missing, the line is shown in French, whole, rather than half translated.

| Command | What it does |
| --- | --- |
| `npm run anglais` | lists the lines without English, and the translations that lost a number or kept a French word |
| `npm run anglais -- --en-ligne` | the same, with the workouts corrected or added on the real site |
| `npm run anglais -- --manque todo.json` | writes the lines to translate into a file, to fill in |
| `npm run anglais -- --ajouter todo.json` | adds the filled-in file to the dictionaries |

Run it after any change to the workouts. The coaches' area and the watch app are in French only:
in the coaches' area, the EN button leads to the public English site, and FR then leads back to the area.

### Search and the order of workouts

Search ignores accents and knows the abbreviations: “jambes” finds “jb”, and in English “freestyle” finds “free”. A number is searched whole, so “100” doesn't find “1000”.

The “Recommended” order ([`selection.ts`](selection.ts)) is made in two steps:

1. **A score per workout.** A draw that changes every day, plus a boost for complete workouts, new ones and the most
   viewed. Workouts already opened on the device go to the back.
2. **A choice card by card**, which avoids repeating the goal, the level, the distance, the stroke or the origin of the previous cards.

The history used for this ranking stays on the device.

### Addresses

Everything you see is in the address, so everything can be shared with a link. The same addresses work in English, after `/en`: the names
stay in French, so that a link can go from one language to the other.

| Address | What it opens |
| --- | --- |
| `/en/?objectif=Technique&duree=90-120&niveau=intermediaire` | a filtered catalog (also `q`, `distance`, `nage`, `materiel`, `tri`, `page`) |
| `/en/#/seance/67` | a workout |
| `/en/#/seance/67/2000` | its 2,000 m version (or `/1000`) |
| `/en/#/seance/67/bassin` | pool mode |
| `/admin/#/seance/67/modifier` | the editor |
| `/admin/#/nouvelle` | a new workout |
| `/en/?mes=1` | “My workouts”, the ones on this device |
| `/#/creer`, `/en/#/ma-seance/<id>` | write a workout, open one of yours (also `/coach`, `/bassin`, and `/modifier` on the French page) |
| `/admin/?soumises=1`, `/admin/#/soumise/<id>` | the workouts to review, one of them (also `/proposer`) |

### The Galaxy Watch

“Send to my watch”, in the favorites, is open to everyone. The swimmer ticks the workouts to send, 30 at most, and picks their versions, one or several (`montre: ["originale", "2000"]`). A single one becomes the favorite's version, everywhere on the site; an unticked favorite is kept
as `montre: false` in the device's favorites, and the others and the next ones go on their own. The app ([`montre-essai/`](../montre-essai/LISEZMOI.md), in French) isn't on the Play Store:
“Install the app” gives the file [`public/eswim-montre.apk`](../public/eswim-montre.apk) and explains how to send it to the watch from an Android phone,
with Wear Installer 2, or from a computer. The window also opens from the bottom of the page and through `/en/?montre-samsung`.
The service worker doesn't keep this file. To publish a new version, see the [app's manual](../montre-essai/LISEZMOI.md#publier-une-nouvelle-version).

### The Garmin watch

The “Garmin watch” button of a workout gives it as a `.json` file, in the version and for the pool chosen. On a computer, the swimmer imports it
into their Garmin Connect account with [a free Chrome extension](https://github.com/fulippo/share-your-garmin-workout), made neither by Garmin nor by us,
then sends it to their watch. Tried for real on December 30, 2026.

The file is made in the browser, on click ([`garmin-connect.ts`](garmin-connect.ts)): it exists for every workout and every version, and follows the coaches'
corrections with nothing to redo. No server, no ESWIM account.

**On trial**: online, this button only shows after a visit through `/?montre`, which the device remembers. Without it, the banner in the favorites only mentions Galaxy Watches.
The window is in both languages; the names of the sets in the file are in French.

**Why an extension?** Garmin Connect has no button to import a workout. The possible ways, checked in December 2026:

| Way | Where it stands |
| --- | --- |
| Importing a FIT or TCX file into Garmin Connect | impossible: Connect only imports activities and courses, and refused both |
| Garmin's official API (“Training API”) | possible, even from a phone, but the club has to apply, a server is needed, and every swimmer has to link their Garmin account |
| A small ESWIM app on the watch (Connect IQ) | possible from a phone, with no cable: the app downloads a FIT file through Garmin Connect. [Workout Planner](https://workoutplanner.io/) says it does this, pool swimming included. Written in [`montre-garmin/`](../montre-garmin/LISEZMOI.md), connected to the site and tried in simulation; it still has to be tried on a real watch and published. The Swim 2 doesn't accept this app |
| Importing a `.json` file into Garmin Connect, with [a Chrome extension](https://github.com/fulippo/share-your-garmin-workout) | **the way we chose**. It takes a computer. Garmin doesn't document this format, and the extension relies on Garmin's page: either can change without notice |
| Copying a FIT file over USB | takes a computer and the watch's cable: ruled out |

[`derouler.ts`](derouler.ts) turns the workout into steps, then [`fit.ts`](fit.ts), loaded only when needed, adapts them to what the watches can follow.
The `.json` file and the app's FIT file start from the same steps:

- **50 steps at most**, repeats and rests included (Garmin Connect's limit). Almost all the workouts fit. The others are cut into two
  files, between two blocks when possible.
- **No repeat inside a repeat**: some watches get lost in them. The rounds that contain any are written out in full.
- **Kick and sculling as “drill”**: the watch counts lengths from the arms. The swimmer presses LAP at each finish.
- **A rest only when the workout gives one.** Otherwise, the watch moves on by itself. A send-off (“départ 1'45”) stays in the text of the step.
- **The pool length is in the file**, and the watch no longer lets you change it: hence the choice between 25 m and 50 m.
- **Instructions with no meters** (jumps, core work on deck) are a rest that lasts until the LAP button. Before or after the swim, they go into the text of
  the next step or the one before.

`npm run verifier` writes the files of all the workouts and their short versions, in both formats, then reads them back: meters, steps, rests.
`node scripts/garmin-connect.mts --vers folder --en-ligne` writes all the `.json` files, sorted by pool and by version, with their list.
`node scripts/garmin.mts --vers folder` keeps the FIT ones. `--sdk path` also reads them back with Garmin's official decoder (npm package `@garmin/fitsdk`,
installed outside the project: the site doesn't depend on it).

### The pool

Everything is in [`pool/`](pool), on two layers:

- **the water** ([`water.ts`](pool/water.ts)), in WebGL: tiles, black lines, reflections, ripples, floodlights at night;
- **the life** ([`swimmers.ts`](pool/swimmers.ts) and the others), in 2D canvas: swimmers, lane lines, decor, visitors.

A swimmer is a small 3D skeleton seen from above. In every frame, its joints are placed according to its stroke: that's what
makes a real flip turn at the wall possible.

| File | Its role |
| --- | --- |
| `index.ts` | sets up the pool and runs the animation |
| `evenements.ts` | the conductor: who comes, and when |
| `champions.ts`, `entraineurs.ts`, `phrases.ts` | the stars, the coaches and what they say |
| `creneaux.ts`, `clubs.ts` | the reserved lanes and the clubs' colors |
| `requin.ts`, `poissons.ts`, `passages.ts` | the shark, the two fish, the seasonal surprises |
| `saison.ts`, `decor.ts`, `decor-dessins.ts`, `plage.ts` | the season, its decor and the pool deck |
| `cadence.ts` | draws less finely if the device can't keep up, and goes back up when things improve |

To stay light, whatever comes back in every frame is painted once, then reused. The animation stops when you can't see it: hidden
tab, pool mode, workout open on a phone.

> [!IMPORTANT]
> The champions and two of the coaches are real people. In `phrases.ts`, a line between quotation marks is a real quote, with its
> source in a comment; its English is a faithful translation. Without quotation marks, it is a line written for the site.

### Offline

During the build, `vite.config.ts` publishes [`sw.js`](sw.js) with the list of files to keep and a version number drawn from their contents. A single file
changes, and the browser takes the new version on the next visit.

| What is asked for | Where it comes from |
| --- | --- |
| the page, in either language | the network, 3 s at most, otherwise the copy |
| the workouts and their English | the copy right away, then an update in the background |
| the code, the fonts, the icons | the copy |
| `/admin/` and the API | always the network, never a copy |

There is no offline copy with `npm run dev`.

### The API and the accounts

The whole API is in [`functions/_lib/api.ts`](../functions/_lib/api.ts), with the list of addresses at the top of the file. The same code runs on Cloudflare and
locally.

- `modifs.ts`: the corrected or added workouts. Every save is also copied into a history. The tables create themselves.
- `comptes.ts`: the accounts and the sessions. Passwords are only kept as a hash (salted PBKDF2), the session cookie
  lasts 30 days, and 5 failed attempts in 15 minutes block the login for 15 minutes.
- `vues.ts`: how many times each workout is opened. One number per workout, no cookie, no IP address. A 30-day-old view
  counts half as much.
- `montres.ts`: the watches linked by a six-digit code, valid for ten minutes and only once. One row per watch, with the workouts to put
  on it, already unrolled by the browser ([`derouler.ts`](derouler.ts)). The secrets of the watch and the phone are only kept as hashes.
- `perso.ts`: the personal workouts. They are filed by notebook, opened by a 12-character code of which only the hash is kept: the code cannot be
  recovered, and changing devices without having written it down loses the notebook. A workout is `privee` (private), `soumise` (submitted), `refusee` (turned
  down), `modifs` (changes suggested), `publique` (public) or `retiree` (removed). The coaches only receive the `soumise` ones. Once accepted, it is copied into
  `modifs` like a workout added by a coach, and follows the same path. The server rereads every text (length, format) and redoes the calculations, refuses what
  comes from an outdated page, and limits what is sent: 60 workouts per notebook, 5 waiting, and a number of attempts per quarter of an hour.
- `garmin.ts`: the same link for the Garmin app, which gets a light list, then one FIT workout at a time ([`fit.ts`](fit.ts)).

An open page doesn't change before your eyes: it asks for the corrections again when you come back to it, at most once every 30 seconds.

## See a pool scene

No need to wait for Christmas or for the shark. These parameters also work on the real site:

| Add to the address | Effect |
| --- | --- |
| `?ambiance=nuit` or `jour` | forces night or day |
| `?saison=noel` | a season: `noel` (Christmas), `hiver` (winter), `printemps` (spring), `ete` (summer), `automne` (fall), `halloween` |
| `?requin` | the shark comes quickly, and often comes back |
| `?evenement=finale` | a scene: `champion`, `marchand`, `finale`, `lucas`, `bowman`, `eswim`, `traineau`… |
| `?evenement=club` | a reserved lane: `club`, `ecole`, `aquagym`, `invites`, `relais` |
| `?evenements` | everything follows on without waiting |

They can be combined: `?saison=halloween&ambiance=nuit`. Every scene is detailed in [DESIGN.md](../DESIGN.md) (in French).

## Update the workouts

The club's workouts come from the file `Entrainements SwimSwam - moins de 4500.docx`. The script reads the Word headings (Heading 1: level,
Heading 2: distance range, Heading 3: “n : title”).

1. Import the Word document into `public/data/seances.json`. Meters entered by hand are carried over from the old file.

   ```
   py -m pip install python-docx
   py scripts/import_docx.py "path/to/Entrainements SwimSwam - moins de 4500.docx"
   ```

2. Recalibrate the categories. “Kick” and “Technique” only stay if the title announces them, or if they make up at
   least 25% (kick) or 20% (technique) of the meters.

   ```
   npm run objectifs
   ```

3. Check that everything adds up: each block equals the sum of its lines, and the total the sum of the blocks.

   ```
   npm run verifier
   ```

4. Proofread the workouts like a coach, with the rules below.

   ```
   npm run qualite -- --liste
   ```

5. Translate the new lines ([the two languages](#the-two-languages)).

   ```
   npm run anglais
   ```

The last three commands should also be run before putting online anything that touches `public/data/` or `calcul.ts`. If there is a problem, they
stop with an error and list it.

> **Careful**: the workouts from the Word document have been proofread and rewritten in `seances.json` (strokes made clear, sets alternated, sub-lines).
> Importing the Word document again erases that work. To add workouts, it is better to import them separately, then add them to the file.

### A good workout

Requested by the head of the club, checked by [`qualite.mts`](../scripts/qualite.mts):

1. **You always know what to swim.** “25 kick, 50 swim” isn't enough: which kick, and which stroke? Write “25 free kick, 50 free”, or
   let the line above or the block's title give the stroke. “Choice” is a choice, so it's clear.
2. **Never too much in a row of a hard stroke.** Butterfly: 200 m at most, drills and dolphin kick included. Breaststroke 500, backstroke 600,
   IM 1,200, kick 800 (500 in the same stroke), counted over the whole workout, from one block to the next. Beyond that, another stroke or an easy 50 breaks it up.
3. **It alternates.** “6 × 100 fly”, then “6 × 100 back”, then “6 × 100 breast” becomes “5 × 350:” with a 100 fly, a 100 back, a 100 breast and an easy 50.
4. **It isn't boring.** Beyond 1,000 m in a single stroke, something changes: the breathing, the pace, the gear.
5. **Detail goes into sub-lines** as soon as it has three pieces: “600 easy”, then “200 back”, “200 breast”, “200 free” below.
   They are included in the 600, to the meter.
6. **You know how long to rest.** A workout with sets gives its rests or its send-offs. When the author gave none, ESWIM added some,
   depending on the distance and the pace (an easy 50: 15 s; normal: 20 s; fast: 30 s; all out: 1:00), with a note, “Rest times suggested by ESWIM”.
7. **The title says what you swim**, not a date or a number, and every workout has at least one category.
8. **You recover between two hard sets.** An easy 50 or 100, in another stroke, separates “4 × 50 race pace” from “200 race pace”.
   A short version keeps the recovery of its original workout: so it can be 1,050 or 2,200 m, not necessarily 1,000 or 2,000 exactly
   (checked in [`recuperer.mts`](../scripts/recuperer.mts)).

## Put it online

The site is on Cloudflare Pages (project `eswim`), at https://eswim.pages.dev. **Every push to `main` republishes it.**

| Project setting | Value |
| --- | --- |
| Framework preset | `Vite` (or none) |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | read from `.node-version` |

The catalog could be hosted elsewhere (Azure Static Web Apps, for example). The coaches' area depends on Cloudflare.

## Set up the coaches' area

To be done once, in Cloudflare. About 5 minutes, no credit card.

1. **Create the database**: Storage & databases → D1 SQL Database → *Create database*, name `eswim`.
2. **Link it to the site**: Workers & Pages → project `eswim` → Settings → Bindings → *Add* → *D1 database*, variable `DB`, database `eswim`.
3. **Choose the administrator account**: same project → Settings → Variables and secrets → *Add*:
   - `ADMIN_IDENTIFIANT` (type *Text*);
   - `ADMIN_MOT_DE_PASSE` (type *Secret*): a long password, known only to you.
4. **Redeploy**: Deployments → *Retry deployment*, or a new push.
5. **Create the accounts**: open https://eswim.pages.dev/admin/, log in, then « Mon profil » → « Comptes des entraîneurs ». The « Générer »
   button suggests a password that is easy to read out.

The administrator can set a new password or delete an account (10 coaches at most). Each coach changes their own name, photo and
password in « Mon profil ».

Without the database, the public site works normally and the coaches' area answers with a 503 error.

## Troubleshooting: blank page, or missing workouts, on a single PC

**What you see.** On one computer, the site only shows up every other time: blank page, or missing workouts. In the browser's tools
(F12, Network tab), files fail with `net::ERR_HTTP2_PROTOCOL_ERROR`, and not always the same ones.

**Why.** The **Bitdefender** antivirus inspects the browser's encrypted traffic and cuts some connections to Cloudflare. The site has nothing to do
with it: at the same moment, it works on a phone on mobile data.

**What to do**, in Bitdefender:

1. Open **Protection → Online Threat Prevention → Settings**.
2. In **Manage exceptions**, add `eswim.pages.dev`.
3. Close and reopen the browser, then reload with `Ctrl + F5`.

This exception is enough: no need to turn off all web protection.
