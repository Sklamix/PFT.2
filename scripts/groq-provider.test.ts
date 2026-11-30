import assert from 'node:assert/strict'
import test from 'node:test'
import { AiUnavailableError } from '@/lib/ai/errors'
import { GROQ_BASE_URL, GROQ_DEFAULT_MODEL, generateWithGroq } from '@/lib/ai/groq'
import { fallbackProviderFor, resolveProvider } from '@/lib/ai/provider'

const input = {
  systemInstruction: 'Answer from the facts only.',
  knowledge: 'S1-1 PFT rules',
  history: [],
  message: 'Що таке frozen backup?',
}

const reply = JSON.stringify({
  answer: 'Frozen backup is a checkout add-on.',
  steps: [],
  details: [],
  resolved: true,
  category: 'GENERAL',
  handoffReason: '',
  citations: [],
})

function withKey<T>(fn: () => Promise<T>): Promise<T> {
  const previous = process.env.GROQ_API_KEY
  process.env.GROQ_API_KEY = 'test-key'
  return fn().finally(() => {
    if (previous === undefined) delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY = previous
  })
}

test('provider selection prefers an explicit setting, then Groq, then NVIDIA', () => {
  assert.equal(resolveProvider({ AI_PROVIDER: ' gemini ' }), 'gemini')
  assert.equal(resolveProvider({ GROQ_API_KEY: 'g', NVIDIA_API_KEY: 'n' }), 'groq')
  assert.equal(resolveProvider({ NVIDIA_API_KEY: 'n' }), 'nvidia')
  assert.equal(resolveProvider({}), 'gemini')
  assert.equal(fallbackProviderFor('groq'), 'gemini')
  assert.equal(fallbackProviderFor('gemini'), 'groq')
})

test('Groq posts the OpenAI-compatible payload and parses the reply', async () => {
  let captured: { url?: string; auth?: string; body?: string } = {}
  const result = await withKey(() =>
    generateWithGroq(input, {
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        captured = {
          url: String(url),
          auth: (init?.headers as Record<string, string>)?.Authorization,
          body: typeof init?.body === 'string' ? init.body : undefined,
        }
        return new Response(JSON.stringify({ choices: [{ message: { content: reply }, finish_reason: 'stop' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }) as typeof fetch,
    }),
  )
  assert.equal(result.answer, 'Frozen backup is a checkout add-on.')
  assert.equal(result.resolved, true)
  assert.equal(captured.url, `${GROQ_BASE_URL}/chat/completions`)
  assert.equal(captured.auth, 'Bearer test-key')
  const body = JSON.parse(captured.body ?? '{}') as { model: string; stream: boolean; messages: { role: string }[] }
  assert.equal(body.model, process.env.GROQ_MODEL?.trim() || GROQ_DEFAULT_MODEL)
  assert.equal(body.stream, false)
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user'])
})

test('Groq fails closed on a missing key and on rate limiting', async () => {
  const previous = process.env.GROQ_API_KEY
  delete process.env.GROQ_API_KEY
  await assert.rejects(
    generateWithGroq(input, { fetchImpl: (async () => new Response('{}')) as typeof fetch }),
    (error: unknown) => error instanceof AiUnavailableError && error.reason === 'missing_key' && error.provider === 'groq',
  )
  process.env.GROQ_API_KEY = 'test-key'
  try {
    await assert.rejects(
      generateWithGroq(input, {
        fetchImpl: (async () =>
          new Response(JSON.stringify({ error: { message: 'rate limit' } }), { status: 429 })) as typeof fetch,
      }),
      (error: unknown) => error instanceof AiUnavailableError && error.status === 429 && error.provider === 'groq',
    )
  } finally {
    if (previous === undefined) delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY = previous
  }
})
