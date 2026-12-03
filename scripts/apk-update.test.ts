import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

const MANIFEST = 'app/api/app/version/route.ts'
const PLUGIN = 'terminal-app/android/app/src/main/java/com/pft/terminal/PftUpdaterPlugin.java'
const MAIN = 'terminal-app/android/app/src/main/java/com/pft/terminal/MainActivity.java'
const NATIVE = 'lib/mobile/pftUpdater.ts'
const HOOK = 'lib/mobile/useAppUpdate.ts'
const UI = 'components/mobile/UpdateCard.tsx'
const MORE = 'app/m/more/page.tsx'

test('version endpoint serves a public, validated manifest', () => {
  const route = read(MANIFEST)

  assert.match(route, /export const dynamic = 'force-dynamic'/)
  assert.match(route, /'public', 'downloads', 'terminal-release\.json'/)
  assert.match(route, /Cache-Control': 'public, max-age=60/)
  assert.match(route, /status: 404/)

  const release = JSON.parse(read('public/downloads/terminal-release.json')) as Record<string, unknown>
  assert.equal(typeof release.versionName, 'string')
  assert.ok(Number.isInteger(release.versionCode))
  assert.equal(release.apkUrl, 'https://professionalfundedtrader.com/downloads/pft-terminal.apk')
  assert.match(String(release.sha256), /^[a-f0-9]{64}$/i)
})

test('native updater is wired, permissioned and restricted to the canonical host', () => {
  const plugin = read(PLUGIN)
  const main = read(MAIN)
  const manifest = read('terminal-app/android/app/src/main/AndroidManifest.xml')
  const filePaths = read('terminal-app/android/app/src/main/res/xml/file_paths.xml')

  assert.match(plugin, /REQUEST_INSTALL_PACKAGES|canRequestPackageInstalls/)
  assert.match(plugin, /url\.startsWith\("https:\/\/professionalfundedtrader\.com\/"\)/)
  assert.match(plugin, /ACTION_INSTALL_PACKAGE/)
  assert.match(plugin, /FLAG_GRANT_READ_URI_PERMISSION/)
  // Download completion is polled by the UI; a runtime receiver is not needed
  // and is a SecurityException risk on recent Android versions.
  assert.doesNotMatch(plugin, /registerReceiver\(/)
  // Downloading must not require the install permission: that gate stranded
  // every user who had not granted it yet (INSTALL_PERMISSION_REQUIRED).
  const downloadBody = plugin.slice(plugin.indexOf('public void download'), plugin.indexOf('public void getDownloadStatus'))
  assert.doesNotMatch(downloadBody, /canInstall\(\)/)
  assert.match(plugin, /CHECKSUM_MISMATCH/)
  assert.match(main, /registerPlugin\(PftUpdaterPlugin\.class\)/)
  assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/)
  assert.match(filePaths, /external-files-path/)
})

test('UI never downloads or installs without an explicit tap', () => {
  const hook = read(HOOK)
  const ui = read(UI)
  const more = read(MORE)
  const native = read(NATIVE)

  assert.match(native, /Capacitor\.isNativePlatform\(\)[\s\S]*android/)
  assert.match(hook, /startDownload/)
  assert.match(hook, /install/)

  // No mount-time auto-check: check() is only exposed as a callback.
  assert.doesNotMatch(hook, /useEffect\(\(\) => \{\s*void check/)
  assert.match(ui, /onClick=\{\(\) => void update\.check\(\)\}/)
  assert.match(ui, /onClick=\{\(\) => void update\.startDownload\(\)\}/)
  // Install still starts only from a tap; requestInstall() adds the permission
  // re-check in front of the same explicit action.
  assert.match(ui, /onClick=\{\(\) => void (update\.install\(\)|requestInstall\(\))\}/)
  assert.match(ui, /Download update/)
  assert.match(ui, /Install update/)
  assert.match(ui, /Android will ask you to confirm/)
  assert.match(more, /<UpdateCard \/>/)
})

test('release manifest matches the signed APK built by the publish script', () => {
  const script = read('terminal-app/rebuild-apk.sh')

  assert.match(script, /missing \$\{var\}.*refusing to build an unsigned APK/)
  assert.match(script, /assembleRelease --no-daemon -Pandroid\.overridePathCheck=true/)
  assert.match(script, /DOWNLOAD_DIR="\$\{ROOT_DIR\}\/public\/downloads"/)
  assert.match(script, /\$\{DOWNLOAD_DIR\}\/pft-terminal\.apk/)
  assert.match(script, /\$DOWNLOAD_DIR\/terminal-release\.json/)
  assert.match(script, /sha256sum/)
  assert.match(script, /apkUrl: 'https:\/\/professionalfundedtrader\.com\/downloads\/pft-terminal\.apk'/)
})

test('the install-permission guide exists and is wired to the install button', () => {
  const sheet = read('components/mobile/UpdatePermissionSheet.tsx')
  const card = read('components/mobile/UpdateCard.tsx')
  assert.match(sheet, /Встановлення невідомих додатків/)
  assert.match(sheet, /onOpenSettings/)
  assert.match(sheet, /onRecheck/)
  assert.match(card, /UpdatePermissionSheet/)
  assert.match(card, /setPermissionOpen\(true\)/)
  // The install button must re-check the grant before launching the installer.
  assert.match(card, /requestInstall/)
  assert.match(card, /refreshInstallAllowed/)
})
