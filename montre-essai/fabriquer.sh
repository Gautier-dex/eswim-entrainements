#!/bin/bash
# Fabrique l'appli sans Gradle : aapt2, javac, d8, zipalign, apksigner. Deux fois la même, à l'adresse du site près :
#   sortie/eswim-essai.apk     pour une vraie montre, avec le site en ligne
#   sortie/eswim-essai-pc.apk  pour la montre simulée, avec le site qui tourne sur ce PC (tester-sur-pc.cmd)
set -euo pipefail
cd "$(dirname "$0")"
A=${ANDROID_OUTILS:-/c/Android}; J=$A/jdk/bin; B=$A/sdk/build-tools/35.0.0; P=${ANDROID_JAR:-$A/sdk/platforms/android-35/android.jar}
CLE=$A/essai.keystore
[ -f "$CLE" ] || "$J/keytool" -genkeypair -keystore "$CLE" -storepass android -keypass android -alias essai -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=ESWIM essai"

fabriquer() { # nom de l'APK, adresse du site, attributs en plus pour <application>
  local T=sortie/tmp
  rm -rf $T "sortie/$1.apk" # jamais une ancienne version si la fabrication échoue
  mkdir -p $T/classes $T/gen
  echo "package dev.pages.eswim.essai; final class Adresse { static final String SITE = \"$2\"; private Adresse() {} }" > $T/gen/Adresse.java
  sed "s|<application |<application $3 |" AndroidManifest.xml > $T/AndroidManifest.xml
  "$B/aapt2" compile --dir res -o $T/res.zip
  "$B/aapt2" link -o $T/base.apk -I "$P" --manifest $T/AndroidManifest.xml --min-sdk-version 30 --target-sdk-version 34 --version-code 10 --version-name essai-10 -A assets --java $T/gen $T/res.zip
  "$J/javac" -encoding UTF-8 -Xlint:all,-options -source 11 -target 11 -classpath "$P" -d $T/classes $(find src $T/gen -name '*.java')
  "$J/java" -cp "$B/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 30 --lib "$P" --output $T $T/classes/dev/pages/eswim/essai/*.class
  ( cd $T && "$J/jar" uf base.apk classes.dex )
  "$B/zipalign" -f 4 $T/base.apk $T/aligne.apk
  "$J/java" -jar "$B/lib/apksigner.jar" sign --ks "$CLE" --ks-pass pass:android --ks-key-alias essai --v4-signing-enabled false --out "sortie/$1.apk" $T/aligne.apk
  rm -rf $T
}

fabriquer eswim-essai "${SITE:-https://eswim.pages.dev}" ""
# le PC, vu de la montre simulée ; sans https, donc permis dans cette version seulement
fabriquer eswim-essai-pc http://10.0.2.2:5190 'android:usesCleartextTraffic="true"'
ls -la sortie
