import test from 'node:test'
import assert from 'node:assert/strict'
import { handleSupportChat } from '../lib/ai/support-chat'
import { coachingSection } from '../lib/ai/coaching'
import type { IdempotencyStore } from '../lib/ai/request-idempotency'

const store: IdempotencyStore = {
  pruneExpired: async () => undefined,
  claim: async () => true,
  find: async () => null,
  complete: async () => undefined,
}

const request = new Request('http://localhost:3000/api/support/ai/chat', { method: 'POST' })

const coachingGenerate = async () => {
  const playbook = coachingSection()
  const steps = playbook.markdown.split('\n').filter(Boolean).slice(0, 3)
  return {
    answer: steps.join('\n'),
    resolved: true,
    category: 'CHALLENGE' as const,
    handoffReason: null,
    citations: steps.map((quote) => ({ section: playbook.num, quote })),
  }
}

test('Ukrainian "how do I pass" returns a cited practical plan', async () => {
  const result = await handleSupportChat(
    {
      userId: 'user-1',
      message: 'як мені пройти челендж?',
      history: [],
      forceHandoff: false,
      idempotencyKey: 'coaching-ua',
      request,
      generate: coachingGenerate,
    },
    { idempotencyStore: store, loadPricing: async () => [] },
  )
  assert.notEqual(result.grounding, 'no_matching_rules')
  assert.equal(result.grounding, 'grounded')
  assert.ok(result.citations.length >= 1)
  assert.ok((result.answer ?? '').split('\n').length >= 3)
})

test('English "how do I pass" returns a cited practical plan', async () => {
  const result = await handleSupportChat(
    {
      userId: 'user-1',
      message: 'how do I pass the challenge?',
      history: [],
      forceHandoff: false,
      idempotencyKey: 'coaching-en',
      request,
      generate: coachingGenerate,
    },
    { idempotencyStore: store, loadPricing: async () => [] },
  )
  assert.equal(result.grounding, 'grounded')
  assert.ok(result.citations.length >= 1)
})

test('off-topic weather question still hands off', async () => {
  const result = await handleSupportChat(
    {
      userId: 'user-1',
      message: 'яка погода в Києві?',
      history: [],
      forceHandoff: false,
      idempotencyKey: 'coaching-offtopic',
      request,
      generate: async () => ({
        answer: '',
        resolved: false,
        category: 'GENERAL',
        handoffReason: 'not_covered_by_rules',
        citations: [],
      }),
    },
    { idempotencyStore: store, loadPricing: async () => [] },
  )
  assert.equal(result.suggestedHandoff, true)
})
