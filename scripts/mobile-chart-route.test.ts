import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/** Source-level regression for the chart-tab fallback (no browser/database required). */
const root = process.cwd()
const page = fs.readFileSync(path.join(root, 'app/m/chart/page.tsx'), 'utf8')
const screen = fs.readFileSync(path.join(root, 'components/mobile/ChartScreen.tsx'), 'utf8')

test('/m/chart resolves a symbol and redirects instead of returning 404', () => {
  assert.match(page, /localStorage\.getItem\(LAST_SYMBOL_KEY\)/)
  assert.match(page, /positions\.find\(\(position\) => position\.status === 'OPEN'\)/)
  assert.match(page, /useTradingStore\.getState\(\)\.selectedSymbol/)
  assert.match(page, /'EURUSD'/)
  assert.match(page, /router\.replace\(`\/m\/chart\/\$\{encodeURIComponent\(resolveSymbol\(\)\)\}`\)/)
  assert.match(page, /Loading chart…/)
})

test('chart screen remembers the resolved symbol', () => {
  assert.match(screen, /localStorage\.setItem\(LAST_SYMBOL_KEY, symbol\)/)
})
