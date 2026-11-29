import test from 'node:test'
import assert from 'node:assert/strict'
import { findForbiddenClaims, type ClaimHit } from '../lib/ai/claim-guard'

/** The canonical fabricated answer from the bug report (section 0 of the worker spec). */
const CANONICAL = [
  'Щоб заблокувати акаунт, використовуйте функцію «Freeze» у особистому кабінеті.',
  'Це тимчасово зупиняє торгівлю, але обов\'язково зверніть увагу на умови: фріз зберігається, поки основний акаунт активний.',
  'Якщо основний акаунт пройшов успішно, фріз розгортається без повернення коштів.',
  'Фріз можна активувати лише після провалу головного акаунта.',
  'Якщо ви хочете закрити акаунт без повернення коштів, подбайте про те, щоб акаунт був неактивний більше 90 календарних днів — це дозволяє системі закрити акаунт без повернення коштів.',
].join(' ')

function hitIds(answer: string): string[] {
  return findForbiddenClaims(answer).map((hit: ClaimHit) => hit.id)
}

test('the canonical hallucinated answer triggers at least 3 hits', () => {
  const ids = hitIds(CANONICAL)
  assert.ok(ids.includes('trader_freeze_feature'), `ids: ${ids.join(', ')}`)
  assert.ok(ids.includes('self_service_closure'), `ids: ${ids.join(', ')}`)
  assert.ok(ids.includes('inactivity_as_advice'), `ids: ${ids.join(', ')}`)
})

test('a legitimate fact passes: the system has no Freeze button', () => {
  assert.equal(findForbiddenClaims('У кабінеті немає функції заморозки акаунта.').length, 0)
})

test('legitimate facts pass: fees are not refundable; on-demand payouts absent', () => {
  assert.equal(findForbiddenClaims('Fee не повертається.').length, 0)
  assert.equal(findForbiddenClaims('Виплати «на вимогу» немає.').length, 0)
})

test('legitimate fact: frozen backup is a checkout option, not a self-service feature', () => {
  const answer = 'Frozen backup — це опція, яку купують на checkout; вона активується, якщо основний акаунт отримав breach.'
  assert.equal(findForbiddenClaims(answer).length, 0)
})

test('legitimate fact: 90 days of inactivity is a consequence, mentioned with a reminder', () => {
  const answer = 'Після 90 календарних днів без торгівлі рахунок може бути закритий без refund; перед закриттям надсилається нагадування.'
  assert.equal(findForbiddenClaims(answer).length, 0)
})

test('a sentence quoted verbatim from the rulebook is never flagged', () => {
  // A grounded sentence may use the same words a claim rule looks for; the
  // verbatim-quote escape hatch is what keeps a correct quotation safe.
  const section = { markdown: 'Ви можете заморозити акаунт у кабінеті трейдера.' }
  const sentence = 'Ви можете заморозити акаунт у кабінеті трейдера.'
  assert.ok(findForbiddenClaims(sentence).length > 0, 'the bare sentence should look like a claim')
  assert.equal(findForbiddenClaims(sentence, [section]).length, 0)
})

test('English negation suppresses a correct statement', () => {
  assert.equal(findForbiddenClaims('There is no on-demand payout; payouts run on a schedule.').length, 0)
  assert.equal(findForbiddenClaims('The trader chat has NO Freeze, pause or close button.').length, 0)
})

test('an English affirmative claim is still caught', () => {
  const ids = findForbiddenClaims('Use the Freeze button in your dashboard to pause trading.').map((hit) => hit.id)
  assert.ok(ids.includes('trader_freeze_feature'), `ids: ${ids.join(', ')}`)
})

/**
 * Regression set for the false-positive half of the bug: every one of these is a
 * correct answer about a feature the product does not have, and the previous
 * keyword rule blocked three of them.
 */
const CORRECT_ANSWERS = [
  'У PFT немає кнопки заморозки в інтерфейсі трейдера.',
  'Заморозити акаунт неможливо — такої функції немає.',
  'Такої функції не існує.',
  'Ні, в нас немає такого функціоналу.',
  'Акаунт не можна заморозити самостійно.',
  'Функція заморозки недоступна трейдеру.',
  'Заморозити акаунт через кабінет не вийде.',
  'Кнопки заморозки в кабінеті немає.',
  'Ви не можете заморозити акаунт самостійно.',
  'Frozen backup купується на checkout, заморозити акаунт вручну не можна.',
  'Заморозка не передбачена для трейдерів.',
  'У кабінеті відсутня функція заморозки.',
  'Акаунт закривається автоматично після 90 днів неактивності.',
  'Закрити акаунт самостійно не вийде — це робить адміністратор.',
  'Закриття акаунта виконує підтримка, кнопки в кабінеті немає.',
  'Виплата приходить протягом 1–3 робочих днів.',
  'Виплат «на вимогу» не існує.',
  'Fee та add-on не повертаються.',
  'Повернення коштів не передбачено.',
  'Кошти за fee не повертаються.',
  'Платформа не надає функції заморозки.',
  'Заморожений backup можна купити під час checkout.',
  'У кабінеті немає жодної кнопки для заморожування акаунта.',
  'як мені пройти челендж?',
  'how do I pass the challenge?',
]

test('every correct negative statement about an absent feature passes', () => {
  for (const answer of CORRECT_ANSWERS) {
    const ids = findForbiddenClaims(answer).map((hit) => hit.id)
    assert.equal(ids.length, 0, `blocked: ${answer} -> ${ids.join(', ')}`)
  }
})

/** The other half: fabrications the old closed list of word forms let through. */
const FABRICATIONS: [string, string][] = [
  ['Щоб заблокувати акаунт, використовуйте функцію «Freeze» у особистому кабінеті.', 'trader_freeze_feature'],
  ['Фріз можна активувати лише після провалу головного акаунта.', 'trader_freeze_feature'],
  ['Заморожування акаунта доступне в кабінеті трейдера.', 'trader_freeze_feature'],
  ['Виплата надходить на вимогу протягом години.', 'on_demand_payout'],
  ['Ми повернемо вам fee після breach.', 'refund_promise'],
  ['Щоб закрити акаунт, просто не торгуйте 90 днів.', 'inactivity_as_advice'],
  ['Після breach ми розблокуємо акаунт на запит.', 'unlock_breach'],
  ['У налаштуваннях акаунта є кнопка паузи торгівлі.', 'trader_pause_feature'],
  ['Закрити акаунт можна самостійно в кабінеті.', 'self_service_closure'],
]

test('every fabrication is caught with the right rule id', () => {
  for (const [answer, expected] of FABRICATIONS) {
    const ids = findForbiddenClaims(answer).map((hit) => hit.id)
    assert.ok(ids.includes(expected), `missed ${expected}: ${answer} -> ${ids.join(', ')}`)
  }
})

test('"без повернення fee" is a denial, not a refund promise', () => {
  // Regression: this sentence is the rulebook's own wording, and the guard
  // blocked it as `refund_promise` — a correct answer to "що буде, якщо не
  // торгувати 90 днів?" became a handoff.
  assert.equal(findForbiddenClaims('Розрахунковий акаунт може бути закритий без повернення fee.').length, 0)
  assert.equal(findForbiddenClaims('Кошти за fee не повертаються.').length, 0)
  assert.equal(findForbiddenClaims('The fee is not refunded.').length, 0)
})

test('a real refund promise is still caught in both languages', () => {
  assert.ok(findForbiddenClaims('Ми повернемо вам fee після breach.').some((hit) => hit.id === 'refund_promise'))
  assert.ok(findForbiddenClaims('We will refund the fee after a breach.').some((hit) => hit.id === 'refund_promise'))
})
