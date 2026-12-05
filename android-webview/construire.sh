#!/usr/bin/env bash
# APK sans Gradle ni SDK officiel : coque WebView + jeu compilé (vite build). Sortie : android-webview/build/LeManteauRouge-<version>.apk
# Outils (Ubuntu/Debian) : apt-get install aapt apksigner dalvik-exchange zipalign android-sdk-platform-23 default-jdk
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"; RACINE="$ICI/.."; B="$ICI/build"
ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
CLE="${CLE:-$ICI/cle/manteau.keystore}"; MDP="${MDP_CLE:-manteau-test}"
VERSION="$(grep -o 'versionName="[^"]*"' "$ICI/AndroidManifest.xml" | cut -d'"' -f2)"
(cd "$RACINE" && npx vite build)
rm -rf "$B"; mkdir -p "$B/classes" "$B/dex" "$B/assets/www"; cp -r "$RACINE/dist/." "$B/assets/www/"
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d "$B/classes" $(find "$ICI/src" -name '*.java') 2>&1 | grep -v "^warning\|^Note\|bootstrap\|Picked up" || true
dalvik-exchange --dex --min-sdk-version=23 --output="$B/dex/classes.dex" "$B/classes" 2>&1 | grep -v "Picked up" || true
aapt package -f -M "$ICI/AndroidManifest.xml" -S "$ICI/res" -A "$B/assets" -I "$ANDROID_JAR" -F "$B/brut.apk"
(cd "$B/dex" && aapt add "$B/brut.apk" classes.dex >/dev/null)
zipalign -p -f 4 "$B/brut.apk" "$B/aligne.apk"
[ -f "$CLE" ] || { mkdir -p "$(dirname "$CLE")"; keytool -genkeypair -keystore "$CLE" -alias mr -keyalg RSA -keysize 2048 -validity 10000 -storepass "$MDP" -keypass "$MDP" -dname "CN=Le Manteau Rouge" 2>/dev/null; }
APK="$B/LeManteauRouge-$VERSION.apk"
apksigner sign --ks "$CLE" --ks-key-alias mr --ks-pass "pass:$MDP" --key-pass "pass:$MDP" --out "$APK" "$B/aligne.apk" 2>&1 | grep -v "Picked up" || true
rm -f "$B/brut.apk" "$B/aligne.apk" "$APK.idsig"; echo "APK prêt : $APK ($(du -h "$APK" | cut -f1))"
