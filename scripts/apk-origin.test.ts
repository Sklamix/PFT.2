import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

const INTERCEPTOR = 'terminal-app/android/app/src/main/java/com/pft/terminal/AssetInterceptor.java'
const MAIN = 'terminal-app/android/app/src/main/java/com/pft/terminal/MainActivity.java'
const CAPACITOR = 'terminal-app/capacitor.config.json'

test('APK document origin is the canonical domain on every layer', () => {
  const interceptor = read(INTERCEPTOR)
  const main = read(MAIN)
  const capacitor = read(CAPACITOR)

  // The Vercel alias 307-redirects /api/* to the canonical domain. A WebView
  // document kept on the alias then fails every relative /api fetch with CORS,
  // which renders the "Unable to load your trading account" error on startup.
  assert.doesNotMatch(interceptor, /pft-app-prod\.vercel\.app/)
  assert.doesNotMatch(main, /pft-app-prod\.vercel\.app/)
  assert.doesNotMatch(capacitor, /pft-app-prod\.vercel\.app/)

  assert.match(interceptor, /ORIGIN = "https:\/\/professionalfundedtrader\.com"/)
  assert.match(main, /START_URL = "https:\/\/professionalfundedtrader\.com\/m"/)
  assert.match(capacitor, /"url": "https:\/\/professionalfundedtrader\.com\/m"/)
  assert.match(capacitor, /"allowNavigation": \["professionalfundedtrader\.com"\]/)
})

test('interceptor keeps API on the network and prefers the synced asset root', () => {
  const interceptor = read(INTERCEPTOR)

  assert.match(interceptor, /if \(url\.startsWith\(ORIGIN \+ "\/api\/"\)\) \{\s*return null;/)

  const publicFirst = interceptor.indexOf('candidates.add("public/" + decoded);')
  const wwwFallback = interceptor.indexOf('candidates.add("www/" + decoded);')
  assert.ok(publicFirst > 0, 'public asset root must be a candidate')
  assert.ok(wwwFallback > 0, 'legacy www root may remain as a fallback')
  assert.ok(publicFirst < wwwFallback, 'cap sync writes to public; it must win over stale www')
})

test('RSC navigation requests receive the static payload, not HTML', () => {
  const interceptor = read(INTERCEPTOR)

  assert.match(interceptor, /RSC: 1/)
  assert.match(interceptor, /rawPath\.contains\("_rsc="\)/)
  assert.match(interceptor, /String suffix = rsc \? "\.txt" : "\.html";/)
  assert.match(interceptor, /candidates\.add\("public\/" \+ noSlash \+ suffix\)/)
  assert.match(interceptor, /rsc \? "text\/x-component" : guessMime\(assetPath\)/)

  // The exported RSC payload must actually exist for the default chart route.
  assert.ok(fs.existsSync(path.join(process.cwd(), 'terminal-app/www/m/chart/EURUSD.txt')))
  assert.ok(fs.existsSync(path.join(process.cwd(), 'terminal-app/www/m/chart/EURUSD.html')))
})

test('percent-encoded dynamic chunk URLs resolve to exported files', () => {
  const interceptor = read(INTERCEPTOR)
  assert.match(interceptor, /URLDecoder\.decode\(value, java\.nio\.charset\.StandardCharsets\.UTF_8\)/)
  assert.match(interceptor, /if \(!decoded\.equals\(noSlash\)\) candidates\.add\("public\/" \+ noSlash\)/)

  const root = path.join(process.cwd(), 'terminal-app/www')
  for (const page of ['m.html', 'm/chart.html', 'm/chart/EURUSD.html', 'm/trade.html', 'm/history.html', 'm/more.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8')
    const refs = [...html.matchAll(/(?:src|href)="(\/_next\/[^"]+)"/g)].map((m) => m[1])
    for (const ref of refs) {
      const decoded = decodeURIComponent(ref)
      assert.ok(
        fs.existsSync(path.join(root, decoded)),
        `${page} references ${ref} but decoded asset ${decoded} is missing`,
      )
    }
  }
})

test('PWA assets are present in the bundled static export', () => {
  assert.ok(fs.existsSync(path.join(process.cwd(), 'terminal-app/www/m-sw.js')))
  assert.ok(fs.existsSync(path.join(process.cwd(), 'terminal-app/www/m/offline.html')))
})
