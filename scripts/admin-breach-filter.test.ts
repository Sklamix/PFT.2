import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * Found by driving the real engine through a full evaluation (see the e2e run of 9 Dec 2026):
 * a drawdown breach is written as `BREACHED`, with the kind recorded on AccountBreachEvent.
 * Only the manual admin kill-switch writes `BREACHED_DAILY` / `BREACHED_MAX`. The desk filter
 * matched the two specific values, so every breach the engine produced was invisible in the
 * "breached" tab — the one list an operator uses to find accounts that just died.
 */
test('the breached filter includes the status the engine actually writes', () => {
  const source = read('lib/admin/repository.ts')
  const clause = /if \(filter === 'breached'\)\s*\n?\s*return \{ status: \{ in: \[([^\]]+)\] \} \}/.exec(source)
  assert.ok(clause, 'the breached filter must exist')
  assert.match(clause![1], /'BREACHED'/)
  assert.match(clause![1], /'BREACHED_DAILY'/)
  assert.match(clause![1], /'BREACHED_MAX'/)
})

test('the engine keeps writing the generic breach status', () => {
  const engine = read('lib/trading/engine.ts')
  assert.match(engine, /w\.status = 'BREACHED'/)
  // If the engine ever starts writing the specific statuses, this test should be revisited
  // rather than silently kept in sync.
  assert.ok(!/w\.status = 'BREACHED_DAILY'/.test(engine))
})
