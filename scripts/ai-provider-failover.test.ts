import assert from 'node:assert/strict'
import test from 'node:test'
import { AiUnavailableError } from '@/lib/ai/errors'
import { createFailoverProvider } from '@/lib/ai/provider-reliability'
import type { AssistantGenerator, AssistantResult } from '@/lib/ai/gemini'

const input = {
  systemInstruction: 'Answer from the facts only.',
  knowledge: 'S1-1 PFT rules',
  history: [],
  message: 'Що таке frozen backup?',
}

const result = (answer: string): AssistantResult => ({
  answer,
  steps: [],
  details: [],
  resolved: true,
  category: 'GENERAL',
  handoffReason: null,
  citations: [],
})

const options = { provider: 'groq', fallbackProvider: 'gemini', retryDelayMs: 0, failureThreshold: 10 }

test('failover runs on quota and tags the provider that actually answered', async () => {
  let fallbackCalls = 0
  const primary: AssistantGenerator = async () => {
    throw new AiUnavailableError('quota_exhausted', { provider: 'groq' })
  }
  const fallback: AssistantGenerator = async () => {
    fallbackCalls += 1
    return result('from fallback')
  }
  const wrapped = createFailoverProvider(primary, fallback, options)
  const answer = await wrapped.generate(input)
  assert.equal(answer.answer, 'from fallback')
  assert.equal(answer.provider, 'gemini')
  assert.equal(fallbackCalls, 1)
})

test('a primary success never calls the fallback', async () => {
  let fallbackCalls = 0
  const primary: AssistantGenerator = async () => result('from primary')
  const fallback: AssistantGenerator = async () => {
    fallbackCalls += 1
    return result('from fallback')
  }
  const answer = await createFailoverProvider(primary, fallback, options).generate(input)
  assert.equal(answer.answer, 'from primary')
  assert.equal(answer.provider, 'groq')
  assert.equal(fallbackCalls, 0)
})

test('a malformed reply is not a failover reason', async () => {
  let fallbackCalls = 0
  const primary: AssistantGenerator = async () => {
    throw new AiUnavailableError('invalid_json_object', { provider: 'groq' })
  }
  const fallback: AssistantGenerator = async () => {
    fallbackCalls += 1
    return result('from fallback')
  }
  await assert.rejects(createFailoverProvider(primary, fallback, options).generate(input))
  assert.equal(fallbackCalls, 0)
})
