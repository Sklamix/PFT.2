#!/usr/bin/env bash
#
# Rebuild the PFT Terminal APK from a clean state.
#
#   1. install deps
#   2. build the static /m UI bundle (scripts/build-apk-web.cjs -> terminal-app/www)
#   3. cap sync android
#   4. ./gradlew assembleRelease
#
# Keystore is NOT in the repo. For release signing set:
#   TERMINAL_KEYSTORE=/path/to/pft-terminal.keystore
#   TERMINAL_KEYSTORE_PASSWORD=...
#   TERMINAL_KEY_ALIAS=...
#   TERMINAL_KEY_PASSWORD=...
# Release signing keys are passed to Gradle via ORG_GRADLE_PROJECT_* /
# gradle.properties at build time; this script never writes secrets to disk.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TERMINAL_DIR="${ROOT_DIR}/terminal-app"

echo "[rebuild-apk] installing dependencies"
( cd "${ROOT_DIR}" && npm ci || npm install )
( cd "${TERMINAL_DIR}" && npm i || true )

echo "[rebuild-apk] building static /m UI bundle (APK config)"
( cd "${TERMINAL_DIR}" && node "${ROOT_DIR}/scripts/build-apk-web.cjs" )

echo "[rebuild-apk] cap sync android"
( cd "${TERMINAL_DIR}" && npx cap sync android )

# Mirror www into android assets/www (Capacitor also syncs to assets/public).
mkdir -p "${TERMINAL_DIR}/android/app/src/main/assets/www"
cp -r "${TERMINAL_DIR}/www/." "${TERMINAL_DIR}/android/app/src/main/assets/www/"

echo "[rebuild-apk] gradlew assembleRelease"
cd "${TERMINAL_DIR}/android"

GRADLE_ARGS=(assembleRelease --no-daemon)

if [[ -n "${TERMINAL_KEYSTORE:-}" ]]; then
  GRADLE_ARGS+=(
    "-Pandroid.injected.signing.store.file=${TERMINAL_KEYSTORE}"
    "-Pandroid.injected.signing.store.password=${TERMINAL_KEYSTORE_PASSWORD:-}"
    "-Pandroid.injected.signing.key.alias=${TERMINAL_KEY_ALIAS:-}"
    "-Pandroid.injected.signing.key.password=${TERMINAL_KEY_PASSWORD:-}"
  )
fi

./gradlew "${GRADLE_ARGS[@]}"

APK_SRC="app/build/outputs/apk/release/app-release.apk"
APK_DST="${TERMINAL_DIR}/PFT-Terminal-1.0.0.apk"
if [[ -f "${APK_SRC}" ]]; then
  cp "${APK_SRC}" "${APK_DST}"
  echo "[rebuild-apk] ${APK_DST}"
fi
