#!/usr/bin/env bash
#
# Build the signed Android App Bundle (.aab) for Google Play.
#
# Google Play does not accept APKs for new apps. This produces the bundle that
# is uploaded to Play Console (Internal app sharing / Internal testing), where
# Play re-signs it with the app signing key and delivers it through Play Store.
# Apps installed that way never show the Play Protect "unknown app" dialogs.
#
# The upload key is NOT the APK signing key and is NEVER stored in the repo:
#   TERMINAL_KEYSTORE=/path/to/pft-terminal-upload.jks
#   TERMINAL_KEYSTORE_PASSWORD=...
#   TERMINAL_KEY_ALIAS=pft-upload
#   TERMINAL_KEY_PASSWORD=...
#
# Keep this keystore forever: every future upload must be signed with the same
# upload key, otherwise Play Console rejects the bundle.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TERMINAL_DIR="${ROOT_DIR}/terminal-app"

for var in TERMINAL_KEYSTORE TERMINAL_KEYSTORE_PASSWORD TERMINAL_KEY_ALIAS TERMINAL_KEY_PASSWORD; do
  if [[ -z "${!var:-}" ]]; then
    echo "[build-aab] missing ${var}; refusing to build an unsigned bundle" >&2
    exit 1
  fi
done
if [[ ! -f "$TERMINAL_KEYSTORE" ]]; then
  echo "[build-aab] keystore not found: $TERMINAL_KEYSTORE" >&2
  exit 1
fi

VERSION="$(grep -oE 'versionName "[^"]+"' "${TERMINAL_DIR}/android/app/build.gradle" | head -1 | sed 's/versionName "//;s/"//')"
VERSION="${VERSION:-2.1.4}"

if [[ ! -f "${TERMINAL_DIR}/www/m.html" ]]; then
  echo "[build-aab] mobile bundle missing; building it first"
  ( cd "${TERMINAL_DIR}" && node "${ROOT_DIR}/scripts/build-apk-web.cjs" )
fi

echo "[build-aab] cap sync android"
( cd "${TERMINAL_DIR}" && npx cap sync android )

echo "[build-aab] gradlew bundleRelease"
cd "${TERMINAL_DIR}/android"
./gradlew bundleRelease --no-daemon -Pandroid.overridePathCheck=true

AAB_SRC="app/build/outputs/bundle/release/app-release.aab"
AAB_DST="${ROOT_DIR}/PFT-Terminal-${VERSION}.aab"
if [[ ! -f "${AAB_SRC}" ]]; then
  echo "[build-aab] release bundle not produced: ${AAB_SRC}" >&2
  exit 1
fi
cp "${AAB_SRC}" "${AAB_DST}"

if command -v sha256sum >/dev/null 2>&1; then
  AAB_SHA="$(sha256sum "$AAB_DST" | awk '{print $1}')"
else
  AAB_SHA="$(shasum -a 256 "$AAB_DST" | awk '{print $1}')"
fi

echo "[build-aab] ${AAB_DST}"
echo "[build-aab] sha256=${AAB_SHA}"
echo "[build-aab] upload this .aab to Play Console -> Testing -> Internal app sharing"
