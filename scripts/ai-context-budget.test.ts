import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackProviderFor, GROQ_SECTION_BUDGET, needsGroqBudget, resolveProvider } from '@/lib/ai/provider'
import { MAX_SECTION_CHARS } from '@/lib/ai/grounding'

test('the failover chain is symmetric for the two free providers', () => {
  assert.equal(fallbackProviderFor('gemini'), 'groq')
  assert.equal(fallbackProviderFor('groq'), 'gemini')
  assert.equal(fallbackProviderFor('nvidia'), 'gemini')
})

test('Groq needs the small budget both as primary and as failover', () => {
  assert.equal(needsGroqBudget('groq'), true)
  assert.equal(needsGroqBudget('gemini'), true)
  assert.equal(needsGroqBudget('nvidia'), false)
  assert.ok(GROQ_SECTION_BUDGET < MAX_SECTION_CHARS)
})

test('the budget follows the configured primary provider', () => {
  assert.equal(needsGroqBudget(resolveProvider({ AI_PROVIDER: 'groq' })), true)
  assert.equal(needsGroqBudget(resolveProvider({ AI_PROVIDER: 'gemini' })), true)
  assert.equal(needsGroqBudget(resolveProvider({ AI_PROVIDER: 'nvidia' })), false)
})

test('automatic selection keeps the small budget while Groq is a candidate', () => {
  assert.equal(resolveProvider({ GROQ_API_KEY: 'test-only', NVIDIA_API_KEY: 'test-only' }), 'groq')
  assert.equal(resolveProvider({ NVIDIA_API_KEY: 'test-only' }), 'nvidia')
  assert.equal(needsGroqBudget(resolveProvider({ NVIDIA_API_KEY: 'test-only' })), false)
})
