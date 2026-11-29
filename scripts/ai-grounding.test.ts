import test from 'node:test'
import assert from 'node:assert/strict'
import { getSection } from '../lib/rules/rulebook'
import {
  MAX_CITATIONS,
  MAX_SECTIONS,
  MIN_QUOTE_CHARS,
  coerceSectionNumber,
  formatSectionsForPrompt,
  normalizeForMatch,
  repairCitations,
  resolveCitationIds,
  selectSections,
  sentenceId,
  verifyCitations,
  type GroundingSection,
} from '../lib/ai/grounding'

test('normalizeForMatch strips markdown, collapses whitespace, lowercases', () => {
  assert.equal(normalizeForMatch(' **PFT** FAQ\n\t2  '), 'pft faq 2')
  assert.equal(normalizeForMatch('`AB`'), 'ab')
})

test('selectSections returns sections for the freeze-account question', () => {
  const selected = selectSections('Як заблокувати акаунт?')
  const nums = selected.map((section) => section.num)
  assert.ok(nums.includes(8), `expected 8 in ${nums.join(',')}`)
})

test('selectSections: every rulebook section is reachable', () => {
  const reach: { question: string; num: number }[] = [
    { question: 'Що таке Evaluation та Phase 1?', num: 1 },
    { question: 'Хто може брати участь у PFT?', num: 2 },
    { question: 'Які ціни мають мої плани?', num: 3 },
    { question: 'Як проходить проходження на Funded?', num: 4 },
    { question: 'Як рахується daily loss?', num: 5 },
    { question: 'Чому drawdown — hard breach?', num: 6 },
    { question: 'Скільки часу на проходження оцінки?', num: 7 },
    { question: 'Як заблокувати акаунт?', num: 8 },
    { question: 'Як торгувати в новини?', num: 9 },
    { question: 'Правила overnight holding у мене?', num: 10 },
    { question: 'Для чого працює consistency rule?', num: 11 },
    { question: 'Які спреди і комісії у системі?', num: 12 },
    { question: 'Як виконуються ордери?', num: 13 },
    { question: 'Що заборонено в межах акаунта?', num: 14 },
    { question: 'Правила VPN у мене підключені?', num: 15 },
    { question: 'Скільки акаунтів можна відкрити?', num: 16 },
    { question: 'Коли можна запитати payout?', num: 17 },
    { question: 'Які фінові умови для frozen backup?', num: 18 },
    { question: 'Що робити за другим hard breach?', num: 19 },
    { question: 'Назовіть мені payout review умови.', num: 20 },
    { question: 'Чи можна відеотерапію пройти KYC?', num: 21 },
    { question: 'Яка дозволена позиція під manifest error?', num: 22 },
    { question: 'Чи відбувалися commercial зміни правил?', num: 23 },
    { question: 'Що сказав мені дисклеймер у сервісі?', num: 24 },
    { question: 'Яка поточна версія правил?', num: 29 },
  ]
  for (const { question, num } of reach) {
    const selected = selectSections(question)
    assert.ok(selected.some((section) => section.num === num), `question "${question}" should select §${num}`)
  }
})

test('selectSections returns [] for an unanswerable question', () => {
  assert.deepEqual(selectSections('abc'), [])
})

test('selectSections respects maxSections', () => {
  const selected = selectSections('Як працюють payouts, resets, add-ons та news windows?')
  assert.ok(selected.length > 0)
  assert.ok(selected.length <= MAX_SECTIONS)
})

test('formatSectionsForPrompt renders verbatim markdown between headers', () => {
  const section: GroundingSection = { num: 5, title: 'Daily loss', markdown: '- Daily loss ліміт встановлюється на 00:00 CE(S)T.', kind: 'rule' }
  const prompt = formatSectionsForPrompt([section])
  assert.ok(prompt.includes('§5 — Daily loss'))
  assert.ok(prompt.includes('- Daily loss ліміт встановлюється на 00:00 CE(S)T.'))
})

test('verifyCitations accepts a verbatim quote from the rulebook', () => {
  const section = getSection(18)!
  const quote = 'Додається за **+50%** до fee'
  const normalizedQuote = normalizeForMatch(quote)
  assert.ok(normalizedQuote.length >= MIN_QUOTE_CHARS)
  assert.ok(normalizeForMatch(section.markdown).includes(normalizedQuote))
  const verdict = verifyCitations([{ section: 18, quote }], [{ ...section, kind: 'rule' }])
  assert.deepEqual(verdict, { ok: true })
})

test('verifyCitations rejects: empty, unknown section, short quote, not-found quote', () => {
  const sections: GroundingSection[] = [{ num: 18, title: 'Fees', markdown: 'Frozen backup add-on — +50% to fee.', kind: 'rule' }]
  assert.equal(verifyCitations(null, sections).ok, false)
  assert.equal(verifyCitations([], sections).ok, false)
  assert.equal(verifyCitations([{ section: 999, quote: 'anything here' }], sections).ok, false)
  assert.equal(verifyCitations([{ section: 18, quote: 'too short' }], sections).ok, false)
  assert.equal(verifyCitations([{ section: 18, quote: 'this sentence does not exist in the rules' }], sections).ok, false)
})

test('verifyCitations rejects more than MAX_CITATIONS quotes', () => {
  const sections: GroundingSection[] = [{ num: 18, title: 'Fees', markdown: 'Frozen backup add-on — +50% to fee. Fee is not refundable.', kind: 'rule' }]
  const quote = 'Frozen backup add-on — +50% to fee'
  const citations = Array.from({ length: MAX_CITATIONS + 1 }, () => ({ section: 18, quote }))
  assert.equal(verifyCitations(citations, sections).ok, false)
})

test('verifyCitations reports multiple failures at once', () => {
  const sections: GroundingSection[] = [{ num: 18, title: 'Fees', markdown: 'Fee', kind: 'rule' }]
  const verdict = verifyCitations([{ section: 1, quote: 'nonexistent sentence here' }], sections)
  assert.equal(verdict.ok, false)
  if (!verdict.ok) assert.ok(verdict.failures.length >= 1)
})

test('coerceSectionNumber accepts what the providers actually send', () => {
  assert.equal(coerceSectionNumber(18), 18)
  assert.equal(coerceSectionNumber('§18.3'), 18)
  assert.equal(coerceSectionNumber('§0'), 0)
  assert.equal(coerceSectionNumber('30'), 30)
  assert.equal(coerceSectionNumber(' 12.3 '), 12)
  assert.equal(coerceSectionNumber(18.9), 18)
})

test('coerceSectionNumber rejects everything that is not a section number', () => {
  for (const value of ['abc', '', '§', null, undefined, {}, [], -1, 1e6, Number.NaN, '§18abc']) {
    assert.equal(coerceSectionNumber(value), null, `should reject ${JSON.stringify(value)}`)
  }
})

test('a quote that spans two neighbouring list items is accepted', () => {
  // The model merges "1. Вік — 18+." and "2. Одна підтверджена особа…" into one
  // quote. The list numbering is formatting, so the quote is still verbatim.
  const sections: GroundingSection[] = [
    { num: 2, title: 'Хто може брати участь', markdown: '1. Вік — **18+**.\n2. Одна підтверджена особа = один KYC-профіль.', kind: 'rule' },
  ]
  const quote = 'Вік — 18+. Одна підтверджена особа = один KYC-профіль.'
  assert.deepEqual(verifyCitations([{ section: 2, quote }], sections), { ok: true })
})

test('stripping list markers does not let invented text through', () => {
  const sections: GroundingSection[] = [
    { num: 2, title: 'Хто може брати участь', markdown: '1. Вік — **18+**.\n2. Одна підтверджена особа = один KYC-профіль.', kind: 'rule' },
  ]
  const quote = 'Вік — 21+. Дві підтверджені особи = два KYC-профілі.'
  assert.equal(verifyCitations([{ section: 2, quote }], sections).ok, false)
})

const REPAIR_SECTIONS: GroundingSection[] = [
  { num: 4, title: 'Profit target', markdown: 'Profit target рахується від початкового балансу рахунку.\nПісля досягнення target нові ордери блокуються.', kind: 'rule' },
  { num: -2, title: 'Playbook', markdown: 'Для проходження ціль має бути досягнута із закритими позиціями.', kind: 'surface' },
]

test('a quote filed under the wrong section is re-pointed to its real section', () => {
  // The model quotes a §-2 playbook line but labels it §4.
  const [repaired] = repairCitations(
    [{ section: 4, quote: 'Для проходження ціль має бути досягнута із закритими позиціями.' }],
    REPAIR_SECTIONS,
  )
  assert.equal(repaired!.section, -2)
  assert.deepEqual(verifyCitations([repaired!], REPAIR_SECTIONS), { ok: true })
})

test('a quote with one inflected word is snapped to the source sentence', () => {
  const [repaired] = repairCitations(
    [{ section: 4, quote: 'Для проходження ціль має бути досягнуто із закритими позиціями.' }],
    REPAIR_SECTIONS,
  )
  assert.equal(repaired!.quote, 'Для проходження ціль має бути досягнута із закритими позиціями.')
  assert.deepEqual(verifyCitations([repaired!], REPAIR_SECTIONS), { ok: true })
})

test('repair never accepts a changed number or a fabricated quote', () => {
  const changedNumber = repairCitations(
    [{ section: 4, quote: 'Profit target рахується від початкового балансу 10000.' }],
    REPAIR_SECTIONS,
  )
  assert.equal(verifyCitations(changedNumber, REPAIR_SECTIONS).ok, false)

  const fabricated = repairCitations(
    [{ section: 4, quote: 'Ви можете заморозити акаунт у кабінеті трейдера.' }],
    REPAIR_SECTIONS,
  )
  assert.equal(verifyCitations(fabricated, REPAIR_SECTIONS).ok, false)

  // A one-word meaning change ("можете" -> "не можете") is not a typo.
  const negated = repairCitations(
    [{ section: 4, quote: 'Після досягнення target нові ордери не блокуються.' }],
    REPAIR_SECTIONS,
  )
  assert.equal(verifyCitations(negated, REPAIR_SECTIONS).ok, false)
})

const ID_SECTION: GroundingSection = {
  num: 10,
  title: 'Weekend holding',
  markdown: 'Positions must be closed before the trading day ends.\nSecond long source line that can be cited by its ID.',
  kind: 'rule',
}

test('formatSectionsForPrompt prints a stable ID in front of each line', () => {
  const prompt = formatSectionsForPrompt([ID_SECTION])
  assert.ok(prompt.includes('[S10-1] Positions must be closed before the trading day ends.'))
  assert.ok(prompt.includes('[S10-2] Second long source line that can be cited by its ID.'))
  assert.equal(sentenceId(10, 0), 'S10-1')
})

test('short lines get no ID, so a cited ID can never expand to a too-short quote', () => {
  const section: GroundingSection = {
    num: 11,
    title: 'Short lines',
    markdown: 'VIP\nThis is a long enough source line to be cited by its ID in the answer.',
    kind: 'rule',
  }
  const prompt = formatSectionsForPrompt([section])
  assert.ok(!prompt.includes('[S11-1] VIP'))
  assert.ok(prompt.includes('[S11-1] This is a long enough source line'))
  const resolved = resolveCitationIds([{ section: 11, quote: 'S11-1' }], [section])
  assert.equal(resolved[0]!.quote, 'This is a long enough source line to be cited by its ID in the answer.')
  assert.deepEqual(verifyCitations(resolved, [section]), { ok: true })
})

test('an ID citation expands to the exact source line and passes the strict gate', () => {
  const resolved = resolveCitationIds([{ section: 10, quote: 's10-2' }], [ID_SECTION])
  assert.equal(resolved[0]!.section, 10)
  assert.equal(resolved[0]!.quote, 'Second long source line that can be cited by its ID.')
  assert.deepEqual(verifyCitations(resolved, [ID_SECTION]), { ok: true })
})

test('an ID citation with a wrong section number is re-pointed, not accepted blindly', () => {
  const resolved = resolveCitationIds([{ section: 18, quote: 'S10-1' }], [ID_SECTION])
  assert.equal(resolved[0]!.section, 10)
  assert.deepEqual(verifyCitations(resolved, [ID_SECTION]), { ok: true })
})

test('an unknown ID is left intact and the gate still rejects it', () => {
  const resolved = resolveCitationIds([{ section: 10, quote: 'S10-99' }], [ID_SECTION])
  assert.equal(resolved[0]!.quote, 'S10-99')
  assert.equal(verifyCitations(resolved, [ID_SECTION]).ok, false)
})

test('verbatim citations keep working after ID resolution is added', () => {
  const citation = { section: 10, quote: 'Positions must be closed before the trading day ends.' }
  assert.deepEqual(resolveCitationIds([citation], [ID_SECTION]), [citation])
  assert.deepEqual(verifyCitations([citation], [ID_SECTION]), { ok: true })
})
