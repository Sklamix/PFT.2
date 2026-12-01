import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('symbol sheet is keyboard-safe, scrollable and closable', () => {
  const source = read('components/mobile/MobileSymbolPicker.tsx')
  const css = read('components/mobile/mobile-design.css')

  assert.match(source, /initialFocus=\{closeRef\}/)
  assert.match(source, /aria-label=\{MOBILE_COPY\.chart\.close\}/)
  assert.match(source, /useSyncExternalStore\(subscribeViewport, viewportSnapshot/)
  assert.match(source, /Math\.round\(viewportHeight \* 0\.7\)/)
  assert.match(source, /className="m-sheet-scroll/)
  assert.match(source, /event\.key === 'Enter'/)
  assert.match(source, /window\.addEventListener\('popstate', onBack\)/)
  assert.match(css, /\.m-sheet-scroll \{[\s\S]*?touch-action: pan-y/)
})
