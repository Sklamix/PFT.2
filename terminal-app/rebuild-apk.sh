#!/usr/bin/env bash
# Rebuilds the signed PFT Terminal release APK.
# Usage:
#   TERMINAL_KEYSTORE=/path/to/terminal-release.keystore \
#   TERMINAL_KEYSTORE_PASSWORD=... TERMINAL_KEY_ALIAS=... TERMINAL_KEY_PASSWORD=... \
#   CAPACITOR_SERVER_URL=https://pft-app-prod.vercel.app/m ./rebuild-apk.sh
set -euo pipefail

APP="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$APP/.." && pwd)"
URL="${CAPACITOR_SERVER_URL:-https://pft-app-prod.vercel.app/m}"
export CAPACITOR_SERVER_URL="$URL"

: "${TERMINAL_KEYSTORE:?TERMINAL_KEYSTORE must point to terminal-release.keystore (outside the repo)}"
if [ ! -f "$TERMINAL_KEYSTORE" ]; then
  echo "Keystore not found: $TERMINAL_KEYSTORE" >&2
  exit 1
fi

VERSION="${VERSION:-$(cat "$APP/VERSION")}"
VERSION_CODE="$(node -e "const p='$VERSION'.split('.').map(Number);console.log((p[0]||0)*10000+(p[1]||0)*100+(p[2]||0))")"
export APP_VERSION="$VERSION" APP_VERSION_CODE="$VERSION_CODE"

# The repository lives under a Cyrillic path; Gradle is happier with an ASCII stage.
STAGE="/c/Users/User/.pft-terminal-build"
rm -rf "$STAGE" && mkdir -p "$STAGE"
cp -r "$APP" "$STAGE/app"

node -e '
const fs = require("fs");
const root = process.argv[1];
const cfg = JSON.parse(fs.readFileSync(root + "/capacitor.config.json", "utf8"));
cfg.server.url = process.env.CAPACITOR_SERVER_URL;
fs.writeFileSync(root + "/capacitor.config.json", JSON.stringify(cfg, null, 2));
const gradle = root + "/android/app/build.gradle";
fs.writeFileSync(gradle, fs.readFileSync(gradle, "utf8")
  .replace(/versionCode\s+\d+/, "versionCode " + process.env.APP_VERSION_CODE)
  .replace(/versionName\s+"[^"]*"/, `versionName "${process.env.APP_VERSION}"`));
' "$STAGE/app"

cd "$STAGE/app"
npm i
npx cap sync android
# cap sync drops server.url from the generated asset config; re-inject it.
node -e '
const fs = require("fs");
const p = "android/app/src/main/assets/capacitor.config.json";
const cfg = JSON.parse(fs.readFileSync(p, "utf8"));
cfg.server = cfg.server || {};
cfg.server.url = process.env.CAPACITOR_SERVER_URL;
cfg.server.androidScheme = "https";
fs.writeFileSync(p, JSON.stringify(cfg, null, 2));
'

cd "$STAGE/app/android"
./gradlew assembleRelease --no-daemon

mkdir -p "$ROOT"
cp app/build/outputs/apk/release/app-release.apk "$ROOT/PFT-Terminal-$VERSION.apk"
echo "APK: PFT-Terminal-$VERSION.apk (version $VERSION / code $VERSION_CODE)"
