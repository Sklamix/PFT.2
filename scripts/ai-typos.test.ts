import test from 'node:test'
import assert from 'node:assert/strict'
import { correctToken, normalizeTraderQuery, canonicalTerms } from '../lib/ai/vocabulary'
import { hasPftDomainTerms, isOffTopic, isSmallTalk, socialReply } from '../lib/ai/language'
import { selectSections } from '../lib/ai/grounding'

/**
 * Typo regression suite.
 *
 * The original bug was not a bad model answer — the model was never called.
 * "Як пройти chalange?" had no domain term, so it was dismissed as off-topic.
 * These tests pin the deterministic routers, which are the actual fix.
 */

test('the exact product terms are recognised in all three languages', () => {
  for (const term of ['challenge', 'челендж', 'челлендж', 'drawdown', 'дровдаун', 'payout', 'пейаут', 'виплата', 'funded', 'kyc', 'reset', 'vpn']) {
    assert.ok(correctToken(term) !== null, `unrecognised term: ${term}`)
  }
})

test('a misspelled product term resolves to its canonical token', () => {
  const cases: [string, string][] = [
    ['chalange', 'challenge'],
    ['challange', 'challenge'],
    ['chalenge', 'challenge'],
    ['челенж', 'challenge'],
    ['челенджу', 'challenge'],
    ['челенджем', 'challenge'],
    ['дровдаун', 'drawdown'],
    ['дравдаун', 'drawdown'],
    ['дроудавн', 'drawdown'],
    ['пейаут', 'payout'],
    ['пейоут', 'payout'],
    ['віплату', 'payout'],
    ['консістенсі', 'consistency'],
    ['леверидж', 'leverage'],
    ['впн', 'vpn'],
    ['рефанд', 'refund'],
    ['алокація', 'allocation'],
    ['мартінгейл', 'martingale'],
  ]
  for (const [typo, expected] of cases) {
    assert.equal(correctToken(typo), expected, `${typo} should resolve to ${expected}`)
  }
})

test('ordinary and lookalike words are left alone', () => {
  for (const word of ['планета', 'план', 'справа', 'ставка', 'світ', 'розетка', 'кисень', 'layout', 'лютый', 'погода', 'жарт']) {
    assert.equal(correctToken(word), null, `${word} must not become a product term`)
  }
})

test('normalizeTraderQuery keeps the sentence and fixes only the term', () => {
  assert.equal(normalizeTraderQuery('Як пройти chalange?'), 'як пройти challenge')
  assert.equal(normalizeTraderQuery('Скільки коштує chalenge 25000'), 'скільки коштує challenge 25000')
  assert.equal(normalizeTraderQuery('що таке дровдаун'), 'що таке drawdown')
  assert.equal(normalizeTraderQuery('як зробити віплату'), 'як зробити payout')
  assert.equal(normalizeTraderQuery('Яка погода сьогодні?'), 'яка погода сьогодні')
})

test('the canonical vocabulary is unique', () => {
  const terms = canonicalTerms()
  assert.equal(new Set(terms).size, terms.length)
})

test('typos no longer make a PFT question look off-topic', () => {
  const questions = [
    'Як пройти chalange?',
    'Скільки коштує chalenge 25000',
    'як отримати пейаут',
    'що таке дровдаун',
    'что такое дравдаун',
    'чи дозволений впн',
    'який daily loss у 2-step',
  ]
  for (const question of questions) {
    assert.equal(hasPftDomainTerms(question), true, `${question} should be recognised as a PFT question`)
    assert.equal(isOffTopic(question), false, `${question} must not be dismissed as off-topic`)
  }
})

test('retrieval lands on the right rule despite the typo', () => {
  const cases: [string, number][] = [
    ['Як пройти chalange?', 4],
    ['що таке дровдаун?', 6],
    ['як отримати пейаут?', 17],
    ['як зробити віплату?', 17],
    ['что такое дравдаун', 6],
    ['чи дозволений впн?', 15],
  ]
  for (const [question, section] of cases) {
    const selected = selectSections(question)
    assert.ok(selected.some((candidate) => candidate.num === section), `${question} should select §${section}, got ${selected.map((item) => item.num).join(',')}`)
  }
})

test('a misspelled greeting is still small talk, not a support ticket', () => {
  for (const greeting of ['привт', 'привт, як справи', 'дякс']) {
    assert.equal(isSmallTalk(greeting), true, greeting)
    assert.ok(socialReply(greeting), greeting)
  }
})

test('genuinely off-topic messages stay off-topic', () => {
  for (const question of ['Яка погода сьогодні?', 'Розкажи жарт', 'what is the weather like', 'скільки коштує netflix']) {
    assert.equal(isOffTopic(question), true, question)
    assert.equal(hasPftDomainTerms(question), false, question)
  }
})

test('retrieval can be biased towards a known FAQ section', () => {
  const plain = selectSections('скільки коштує') .map((section) => section.num)
  const boosted = selectSections('скільки коштує', { preferSections: [17] }).map((section) => section.num)
  assert.ok(boosted.includes(17))
  assert.equal(boosted[0], 17)
  assert.ok(!plain.includes(17), 'without the hint this vague question should not pick §17')
})
