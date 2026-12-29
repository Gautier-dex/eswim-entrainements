#!/bin/bash
# La vraie appli de montre, dans une copie où le temps nous appartient : Film.java la dessine image par image.
# montre-essai/ n'est pas touché. bash video/prises/montre/fabriquer-film.sh
set -euo pipefail
cd "$(dirname "$0")/../../.."
D=video/sortie/montre-film; SRC=$D/src/dev/pages/eswim/essai
rm -rf "$D"; mkdir -p video/sortie; cp -r montre-essai "$D"; rm -rf "$D/sortie"
cp video/prises/montre/Film.java "$SRC/"
retoucher() { grep -q -- "$2" "$SRC/$1" || { echo "$1 a changé : « $2 » n'y est plus, revoir fabriquer-film.sh"; exit 1; }; sed -i "s/$2/$3/g" "$SRC/$1"; }
for f in "$SRC"/*.java; do [ "$(basename "$f")" = Film.java ] || sed -i 's/SystemClock\.elapsedRealtime()/Film.t()/g; s/System\.currentTimeMillis()/Film.heure()/g; /^import android.os.SystemClock;/d' "$f"; done
# les animations et la minuterie du repos, au rythme du film
retoucher VueNage.java 'glisse\.start()' 'Film.animer(glisse)'
retoucher VueNage.java 'glisse\.cancel()' 'Film.arreter()'
retoucher VueNage.java 'fil\.post(tic)' 'Film.minuter(tic)'
retoucher VueNage.java 'fil\.postDelayed(this, 100)' 'Film.minuter(this)'
retoucher VueNage.java 'fil\.removeCallbacksAndMessages(null)' 'Film.minuter(null)'
retoucher VueNage.java 'ValueAnimator\.areAnimatorsEnabled()' 'true'
retoucher VueNage.java '    void ouvrirCommandes() {' '    void changerPourLeFilm() { annonce = change = Film.t(); }\n    void ouvrirCommandes() {'
retoucher Nage.java 'private VueNage vue' 'VueNage vue'
retoucher Nage.java 'if (coeur != null) coeur\.ecouter(this)' '\/\/ le cœur vient du film'
retoucher Relier.java 'private int etat' 'int etat'
retoucher Relier.java 'private String code' 'String code'
# la montre simulée peut avoir un faux Samsung Health : le film ne pose pas la question
retoucher SamsungHealth.java 'static boolean existe(Context c) {' 'static boolean existe(Context c) {\n        if (true) return false;'
retoucher Liste.java 'if (!isTaskRoot()) finish();' ''
retoucher Liste.java 'ecran\.aimant = true;' ''
sed -i 's|<activity android:name=".Fiche" />|<activity android:name=".Film" android:exported="true" android:launchMode="singleInstancePerTask" />\n        &|' "$D/AndroidManifest.xml"
# les favoris du film, avant même que le téléphone soit relié
node --input-type=module -e '
  import { readFileSync, writeFileSync } from "node:fs";
  import { derouler } from "./src/derouler.ts";
  const toutes = ["seances", "seances-web", "seances-instagram"].flatMap((f) => JSON.parse(readFileSync(`public/data/${f}.json`, "utf8")));
  writeFileSync(process.argv[1], JSON.stringify(["2141", "2152", "137", "2477", "2505"].map((id) => derouler(toutes.find((x) => String(x.id) === id)))));
' "$D/assets/seances.json"
bash "$D/fabriquer.sh" > "$D/fabrication.log" 2>&1 || { tail -30 "$D/fabrication.log"; exit 1; }
ls -la "$D/sortie/eswim-essai-pc.apk"
