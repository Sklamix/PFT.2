import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('mobile terminal is an installable web app scoped to /m', () => {
  const manifest = read('app/manifest.ts')
  const layout = read('app/m/layout.tsx')

  assert.match(manifest, /id: '\/m'/)
  assert.match(manifest, /start_url: '\/m'/)
  assert.match(manifest, /scope: '\/m'/)
  assert.match(manifest, /display: 'standalone'/)
  assert.match(manifest, /terminal-192\.png/)
  assert.match(manifest, /terminal-512\.png/)
  assert.match(layout, /appleWebApp:/)
  assert.match(layout, /capable: true/)
  assert.match(layout, /apple: '\/icons\/terminal-192\.png'/)
  assert.match(layout, /<MobilePwa \/>/)
})

test('offline support never caches API responses or authenticated pages', () => {
  const sw = read('public/m-sw.js')
  const offline = read('public/m/offline.html')
  const registration = read('components/mobile/MobilePwa.tsx')

  assert.match(registration, /serviceWorker' in navigator/)
  assert.match(registration, /register\('\/m-sw\.js', \{ scope: '\/m\/' \}\)/)
  assert.match(sw, /OFFLINE_URL = '\/m\/offline\.html'/)
  assert.match(sw, /url\.pathname\.startsWith\('\/api\/'\)\) return/)
  assert.match(sw, /request\.mode === 'navigate'/)
  assert.match(sw, /caches\.match\(OFFLINE_URL\)/)
  assert.match(sw, /ASSET_PREFIXES\.some/)
  assert.match(offline, /You are offline/)
  assert.match(offline, /location\.reload\(\)/)
})

test('iPhone install guidance lives in the More tab', () => {
  const card = read('components/mobile/InstallAppCard.tsx')
  const more = read('app/m/more/page.tsx')
  const copy = read('lib/mobile/copy.ts')

  assert.match(card, /beforeinstallprompt/)
  assert.match(card, /MacIntel/)
  assert.match(more, /<InstallAppCard \/>/)
  assert.match(copy, /installIos: 'In Safari, tap Share, then Add to Home Screen/)
})
