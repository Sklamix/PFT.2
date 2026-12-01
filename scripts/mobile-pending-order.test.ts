import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('limit intents keep one idempotency key and post through the pending endpoint', () => {
  const sheet = read('lib/mobile/useOrderSheet.ts')
  const submit = read('lib/mobile/usePendingOrderSubmit.ts')
  const orderSheet = read('components/mobile/OrderSheet.tsx')

  assert.match(sheet, /mode\?: 'market' \| 'limit'/)
  assert.match(sheet, /idempotencyKey: string/)
  assert.match(submit, /fetch\('\/api\/trading\/pending'/)
  assert.match(submit, /'Idempotency-Key': intent\.idempotencyKey/)
  assert.match(submit, /orderType: 'LIMIT'/)
  assert.match(submit, /limitPrice: draft\.limitPrice/)
  assert.match(orderSheet, /if \(isLimit\) void pendingSubmit\.submit/)

  for (const source of [submit, read('lib/mobile/useOrderSubmit.ts')]) {
    assert.match(source, /const TIMEOUT_MS = 15_000/)
    assert.match(source, /if \(inFlight\.current\) return/)
    assert.match(source, /setStatus\('unknown'\)/)
    assert.doesNotMatch(source, /retry\(/)
  }
})
