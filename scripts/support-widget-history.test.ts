import assert from 'node:assert/strict'
import test from 'node:test'
import { parseHistory } from '../lib/ai/history'
import { toApiTurn } from '../components/support/launch-widget'

test('parseHistory accepts assistant role', () => {
  const result = parseHistory([{ role: 'assistant', content: 'ok' }])
  assert.deepEqual(result, [{ role: 'assistant', content: 'ok' }])
})

test('parseHistory rejects bot role', () => {
  const result = parseHistory([{ role: 'bot', content: 'ok' }])
  assert.deepEqual(result, { error: 'history role must be user or assistant.' })
})

test('toApiTurn maps bot to assistant and keeps user', () => {
  assert.deepEqual(toApiTurn({ role: 'bot', content: 'hi' } as any), { role: 'assistant', content: 'hi' })
  assert.deepEqual(toApiTurn({ role: 'user', content: 'hi' } as any), { role: 'user', content: 'hi' })
})
