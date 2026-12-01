import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('position long-press opens a four-action sheet without a Chart item', () => {
  const card = read('components/mobile/PositionCard.tsx')
  const sheet = read('components/mobile/PositionActionsSheet.tsx')
  const chart = read('components/mobile/ChartScreen.tsx')

  assert.match(card, /LONG_PRESS_MS = 450/)
  assert.match(card, /onLongPress\?:\s*\(position: Position\) => void/)
  assert.match(card, /suppressClick\.current/)
  assert.match(sheet, /closePosition/)
  assert.match(sheet, /modifyPosition/)
  assert.match(sheet, /newOrder/)
  assert.match(sheet, /groupOperations/)
  assert.doesNotMatch(sheet, /MOBILE_COPY\.tabs\.chart/)
  assert.match(read('components/mobile/PositionActionsSheet.tsx'), /intent=modify/)
  assert.match(chart, /beginProtectionEdit/)
  assert.match(chart, /selectPosition\(position\.id\)/)
})
