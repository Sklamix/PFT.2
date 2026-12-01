import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('group operations use one idempotency key and surface the full close-all error', () => {
  const store = read('lib/stores/useTerminalBook.ts')
  const sheet = read('components/mobile/GroupOperationsSheet.tsx')
  const trade = read('app/m/trade/page.tsx')

  assert.match(store, /closeAll: \(idempotencyKey\?: string\)/)
  assert.match(store, /'Idempotency-Key': idempotencyKey/)
  assert.match(sheet, /idempotencyKey\.current = newIdempotencyKey\(\)/)
  assert.match(sheet, /closeAll\(idempotencyKey\.current \?\? undefined\)/)
  assert.match(sheet, /cancelAll\(\)/)
  assert.match(sheet, /whitespace-pre-wrap/)
  assert.match(sheet, /inFlight\.current/)
  assert.match(trade, /MOBILE_COPY\.trade\.groupOperations/)
  assert.match(trade, /disabled=\{readOnly \|\| \(positions\.length === 0 && pending\.length === 0\)\}/)
})
