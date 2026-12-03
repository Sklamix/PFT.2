import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')

const activity = read('terminal-app/android/app/src/main/java/com/pft/terminal/MainActivity.java')
const plugin = read('terminal-app/android/app/src/main/java/com/pft/terminal/PftUpdaterPlugin.java')
const guard = read('components/mobile/MobileGuard.tsx')
const shell = read('lib/mobile/pftShell.ts')

test('hardware Back is routed to the web layer, not swallowed by the shell', () => {
  assert.match(activity, /public void onBackPressed\(\)/)
  assert.match(activity, /__pftBackPressed/)
  // Must fall through to history/close when the web layer does not consume it.
  assert.match(activity, /canGoBack\(\)/)
  assert.match(activity, /finishAffinity\(\)/)
})

test('the native plugin can actually close the app', () => {
  assert.match(plugin, /@PluginMethod\s+public void exitApp\(PluginCall call\)/)
  assert.match(plugin, /finishAffinity\(\)/)
})

test('the web layer registers the back hook and drops the popstate hijack', () => {
  assert.match(guard, /__pftBackPressed/)
  assert.match(guard, /pressAgainToExit/)
  assert.doesNotMatch(guard, /addEventListener\('popstate'/)
})

test('exitApp reaches the registered native plugin', () => {
  assert.match(shell, /registerPlugin<[\s\S]*PftUpdater[\s\S]*>\('PftUpdater'\)/)
  assert.match(shell, /isNativePlatform\(\)/)
  assert.match(shell, /\.exitApp\?\.\(\)/)
})

test('the published APK is not gitignored away from the deploy', () => {
  const ignore = read('.gitignore')
  assert.match(ignore, /!public\/downloads\/pft-terminal\.apk/)
})

test('the version is ahead of the shipped 2.0.0 build', () => {
  const gradle = read('terminal-app/android/app/build.gradle')
  const code = Number(gradle.match(/versionCode\s+(\d+)/)?.[1])
  assert.ok(code >= 3, `versionCode must increase, got ${code}`)
})

test('the build never embeds the published APK inside the next APK', () => {
  const script = read('scripts/build-apk-web.cjs')
  assert.match(script, /pft-terminal\.apk/)
  assert.match(script, /WWW_DIR, 'downloads'/)
})
