import test from 'node:test'
import assert from 'node:assert/strict'
import { FAQ_ENTRIES, FAQ_MIN_SCORE, faqAnswer, faqCitations, faqTable, matchFaq } from '../lib/ai/faq'
import { getRulebook } from '../lib/rules/rulebook'
import { surfaceSection, pricingGroundingSection } from '../lib/ai/pft-knowledge'
import { coachingSection } from '../lib/ai/coaching'
import { verifyCitations, type GroundingSection } from '../lib/ai/grounding'
import { findForbiddenClaims } from '../lib/ai/claim-guard'
import { handleSupportChat } from '../lib/ai/support-chat'
import { createMemoryIdempotencyStore } from './ai-support-test-store'
import type { AssistantResult } from '../lib/ai/gemini'

/**
 * The index must stay true to the rulebook. These tests fail when an anchor no
 * longer resolves, a fact changes under a fallback answer, or the matcher
 * starts answering a question the trader did not ask.
 */

const citable: GroundingSection[] = [
  ...getRulebook().sections.map((section) => ({ num: section.num, title: section.title, markdown: section.markdown, kind: 'rule' as const })),
  surfaceSection(),
  coachingSection(),
  pricingGroundingSection([]),
]

test('the index has exactly the 100 most common questions', () => {
  assert.equal(FAQ_ENTRIES.length, 100)
  assert.equal(new Set(FAQ_ENTRIES.map((entry) => entry.id)).size, 100)
  for (const entry of FAQ_ENTRIES) {
    assert.ok(entry.asks.length > 0, `${entry.id} has no phrasing`)
    assert.ok(entry.intent.length > 10, `${entry.id} has no intent`)
    // Every cited section must be one the model can actually see. Synthetic
    // sections are always present, so only rulebook numbers need checking.
    for (const section of entry.sections) {
      assert.ok(citable.some((candidate) => candidate.num === section), `${entry.id} cites unavailable §${section}`)
    }
  }
})

test('every fallback answer is backed by exact rulebook lines', () => {
  for (const entry of FAQ_ENTRIES) {
    const citations = faqCitations(entry)
    assert.equal(citations.length, entry.cites.length, `${entry.id}: a citation anchor no longer resolves`)
    if (citations.length === 0) continue // routing-only entries (prices)
    const verdict = verifyCitations(citations, citable)
    assert.ok(verdict.ok, `${entry.id}: ${verdict.ok ? '' : verdict.failures.join(',')}`)
    for (const lang of ['uk', 'ru', 'en'] as const) {
      assert.ok(faqAnswer(entry, lang, citable), `${entry.id}/${lang} has no checked fallback`)
    }
  }
})

test('fallback answers never assert a feature the product does not have', () => {
  for (const entry of FAQ_ENTRIES) {
    for (const text of Object.values(entry.answer ?? {})) {
      const hits = findForbiddenClaims(text, citable)
      assert.deepEqual(hits.map((hit) => hit.id), [], `${entry.id}: ${hits.map((hit) => hit.id).join(',')}`)
    }
  }
})

test('the question table is worker-readable: one row per entry', () => {
  const rows = faqTable().split('\n').filter((line) => line.startsWith('|'))
  assert.equal(rows.length, 102) // header + separator + 100 questions
  assert.match(faqTable(), /what-drawdown/)
  assert.match(faqTable(), /how-pass/)
})

test('the matcher resolves real phrasings, including misspellings', () => {
  const cases: [string, string][] = [
    ['Як пройти chalange?', 'how-pass'],
    ['як пройти челендж швидше', 'how-pass'],
    ['Коли перший пейаут?', 'payout-first'],
    ['коли буде виплата', 'payout-first'],
    ['скільки йде payout', 'payout-timing'],
    ['що таке дровдаун', 'what-drawdown'],
    ['чи можна тримати через ніч', 'overnight'],
    ['чи можна торгувати новини на funded', 'news-funded'],
    ['який daily loss у 2 step', '2step-daily'],
    ['скільки коштує ресет', 'reset-price'],
    ['чи повертається fee', 'fee-refund'],
    ['як заморозити акаунт', 'freeze-account'],
    ['скільки акаунтів можна мати', 'accounts-count'],
    ['чи дозволений впн', 'vpn'],
    ['що таке consistency', 'what-consistency'],
    ['яка мінімальна сума payout', 'payout-min'],
  ]
  for (const [question, id] of cases) {
    const match = matchFaq(question)
    assert.ok(match, `${question}: no FAQ match`)
    assert.ok(match!.score >= FAQ_MIN_SCORE, `${question}: score ${match!.score} below threshold`)
    assert.equal(match!.entry.id, id, `${question}: matched ${match!.entry.id} instead of ${id}`)
  }
})

test('the matcher refuses questions it does not know', () => {
  for (const question of [
    'Яка погода сьогодні?',
    'Розкажи жарт',
    'скільки коштує підписка на netflix',
    'привіт, як справи',
    'мене зламали, допоможіть',
  ]) {
    assert.equal(matchFaq(question), null, `${question} must not be treated as a known FAQ question`)
  }
})

async function ask(question: string, generator?: (input: unknown) => Promise<AssistantResult>, forceHandoff = false) {
  return handleSupportChat({
    userId: 'faq-test',
    message: question,
    history: [],
    forceHandoff,
    idempotencyKey: `faq-${Math.random()}`,
    request: new Request('https://pft.test/api/support/ai/chat'),
    generate: generator as never,
  }, {
    loadPricing: async () => [],
    loadTraderContext: async () => null,
    findRecentHandoffTicket: async () => null,
    addTraderMessage: async () => ({ error: 'Ticket not found.' as const, status: 404 }),
    createTicket: async () => ({
      publicId: 'SUP-FAQTEST1',
      subject: 'Support chat: FAQ test',
      category: 'GENERAL' as const,
      status: 'OPEN' as const,
      priority: 'NORMAL' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      resolvedAt: null,
      closedAt: null,
      messageCount: 1,
      reused: false as const,
    }),
    idempotencyStore: createMemoryIdempotencyStore(),
  })
}

test('a recognised question is answered even when the model wants to hand off', async () => {
  const unresolved = async () => ({
    answer: '',
    steps: [],
    details: [],
    resolved: false as const,
    category: 'GENERAL' as const,
    handoffReason: 'not_covered_by_rules',
    citations: [],
  })

  const result = await ask('Як пройти chalange?', unresolved)
  assert.ok(result.answer, 'the FAQ fallback must answer a recognised question')
  assert.equal(result.handoff, null)
  assert.equal(result.suggestedHandoff, false)
  assert.equal(result.grounding, 'grounded')
  assert.ok(result.citations.length > 0)
  assert.match(result.answer!, /профіт|target|трейд|позиц/i)
})

test('an unrecognised question still gets the handoff suggestion', async () => {
  const unresolved = async () => ({
    answer: '',
    steps: [],
    details: [],
    resolved: false as const,
    category: 'KYC' as const,
    handoffReason: 'not_covered_by_rules',
    citations: [],
  })
  const result = await ask('Скільки днів триває перевірка KYC?', unresolved)
  assert.equal(result.answer, null)
  assert.equal(result.suggestedHandoff, true)
  assert.equal(result.suggestedCategory, 'KYC')
})

test('a confirmed handoff overrides the FAQ', async () => {
  const neverCalled = async () => { throw new Error('the model must not be called on a confirmed handoff') }
  const result = await ask('Як заморозити акаунт?', neverCalled, true)
  assert.equal(result.answer, null)
  assert.equal(result.suggestedHandoff, false)
  assert.ok(result.handoff, 'a confirmed handoff must reach a human')
})
