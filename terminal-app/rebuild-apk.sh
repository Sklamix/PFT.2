#!/usr/bin/env bash
#
# Rebuild the signed PFT Terminal APK.
#
#   1. build the static /m UI bundle (scripts/build-apk-web.cjs -> terminal-app/www)
#   2. cap sync android
#   3. ./gradlew assembleRelease signed with TERMINAL_KEYSTORE
#
# The signing key is NEVER stored in the repo. Release builds require it:
#   TERMINAL_KEYSTORE=/path/to/pft-terminal-release.jks
#   TERMINAL_KEYSTORE_PASSWORD=...
#   TERMINAL_KEY_ALIAS=pft-terminal
#   TERMINAL_KEY_PASSWORD=...
#
# The keystore must be preserved across releases — changing it breaks upgrades.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TERMINAL_DIR="${ROOT_DIR}/terminal-app"

for var in TERMINAL_KEYSTORE TERMINAL_KEYSTORE_PASSWORD TERMINAL_KEY_ALIAS TERMINAL_KEY_PASSWORD; do
  if [[ -z "${!var:-}" ]]; then
    echo "[rebuild-apk] missing ${var}; refusing to build an unsigned APK" >&2
    exit 1
  fi
done
if [[ ! -f "$TERMINAL_KEYSTORE" ]]; then
  echo "[rebuild-apk] keystore not found: $TERMINAL_KEYSTORE" >&2
  exit 1
fi

VERSION="$(grep -oE 'versionName "[^"]+"' "${TERMINAL_DIR}/android/app/build.gradle" | head -1 | sed 's/versionName "//;s/"//')"
VERSION="${VERSION:-2.0.0}"

echo "[rebuild-apk] building static /m UI bundle (APK config)"
( cd "${TERMINAL_DIR}" && node "${ROOT_DIR}/scripts/build-apk-web.cjs" )

echo "[rebuild-apk] cap sync android"
( cd "${TERMINAL_DIR}" && npx cap sync android )

# Mirror www into android assets/www (Capacitor also syncs to assets/public).
mkdir -p "${TERMINAL_DIR}/android/app/src/main/assets/www"
cp -r "${TERMINAL_DIR}/www/." "${TERMINAL_DIR}/android/app/src/main/assets/www/"

echo "[rebuild-apk] gradlew assembleRelease"
cd "${TERMINAL_DIR}/android"
./gradlew assembleRelease --no-daemon -Pandroid.overridePathCheck=true

APK_SRC="app/build/outputs/apk/release/app-release.apk"
APK_DST="${ROOT_DIR}/PFT-Terminal-${VERSION}.apk"
if [[ ! -f "${APK_SRC}" ]]; then
  echo "[rebuild-apk] release APK not produced: ${APK_SRC}" >&2
  exit 1
fi
cp "${APK_SRC}" "${APK_DST}"

# SHA-256 is used by the in-app updater to verify the downloaded file.
if command -v sha256sum >/dev/null 2>&1; then
  APK_SHA="$(sha256sum "$APK_DST" | awk '{print $1}')"
else
  APK_SHA="$(shasum -a 256 "$APK_DST" | awk '{print $1}')"
fi
APK_SIZE="$(wc -c < "$APK_DST" | tr -d ' ')"
echo "$APK_SHA" > "${ROOT_DIR}/terminal-app/apk-sha256.txt"

# Publish the APK and release manifest for the in-app updater. Both files are
# gitignored (binary + generated), but Vercel includes them at deploy time.
DOWNLOAD_DIR="${ROOT_DIR}/public/downloads"
mkdir -p "$DOWNLOAD_DIR"
cp "$APK_DST" "${DOWNLOAD_DIR}/pft-terminal.apk"
VERSION_CODE="$(grep -oE 'versionCode [0-9]+' "${TERMINAL_DIR}/android/app/build.gradle" | awk '{print $2}' | head -1)"
node - "$DOWNLOAD_DIR/terminal-release.json" "$VERSION" "$VERSION_CODE" "$APK_SHA" "$APK_SIZE" <<'NODE'
const fs = require('fs')
const [file, versionName, versionCode, sha256, size] = process.argv.slice(2)
const release = {
  versionName,
  versionCode: Number(versionCode),
  apkUrl: 'https://professionalfundedtrader.com/downloads/pft-terminal.apk',
  sha256,
  size: Number(size),
  changelog: ['Bundled terminal UI for faster startup', 'Fixed chart navigation and symbol switching'],
  publishedAt: new Date().toISOString(),
}
fs.writeFileSync(file, JSON.stringify(release, null, 2) + '\n')
NODE

echo "[rebuild-apk] ${APK_DST}"
echo "[rebuild-apk] sha256=${APK_SHA}"
echo "[rebuild-apk] published ${DOWNLOAD_DIR}/pft-terminal.apk"
