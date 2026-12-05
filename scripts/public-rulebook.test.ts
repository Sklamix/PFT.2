import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * `/rules` publishes the evaluation rulebook, because Terms §4 promises the rules are
 * "shown in full before purchase and also available on this website". That promise is only
 * kept while the published page and the numbers the engine enforces stay identical, so these
 * assertions read both files and compare them rather than trusting either one.
 */
const challenges = read('lib/challenges.ts')
const rulebook = read('lib/rules/public-rulebook.ts')
const terms = read('app/legal/terms/page.tsx')

function rulesFor(type: 'one-step' | 'two-step') {
  const block = new RegExp(`'${type}':\\s*{([\\s\\S]*?)\\n  },`).exec(challenges)?.[1]
  assert.ok(block, `${type} block must exist in lib/challenges.ts`)
  const num = (key: string) => Number(new RegExp(`${key}: (\\d+)`).exec(block!)?.[1])
  return {
    phase1Target: num('phase1Target'),
    phase2Target: block!.includes('phase2Target: null') ? null : num('phase2Target'),
    dailyDrawdown: num('dailyDrawdown'),
    overallDrawdown: num('overallDrawdown'),
    minTradingDays: num('minTradingDays'),
  }
}

test('the published 1-Step limits match the engine', () => {
  const rules = rulesFor('one-step')
  assert.equal(rules.phase1Target, 10)
  assert.equal(rules.dailyDrawdown, 4)
  assert.equal(rules.overallDrawdown, 6)
  assert.equal(rules.minTradingDays, 3)

  assert.match(rulebook, /Profit target', '10%'/)
  assert.match(rulebook, /Max daily loss', '4%'/)
  assert.match(rulebook, /Max overall drawdown', '6%'/)
  assert.match(rulebook, /\['1-Step', '3 trading days'\]/)
})

test('the published 2-Step limits match the engine', () => {
  const rules = rulesFor('two-step')
  assert.equal(rules.phase1Target, 8)
  assert.equal(rules.phase2Target, 5)
  assert.equal(rules.overallDrawdown, 10)
  assert.equal(rules.minTradingDays, 4)

  assert.match(rulebook, /\['Profit target', '8%', '5%', 'None'\]/)
  assert.match(rulebook, /\['Max overall drawdown', '10%', '10%', '10%'\]/)
  assert.match(rulebook, /\['2-Step, Phase 1', '4 trading days'\]/)
  assert.match(rulebook, /\['2-Step, Phase 2', '4 trading days'\]/)
})

test('every clause is published, numbered and addressable', () => {
  const numbers = [...rulebook.matchAll(/number: (\d+),/g)].map((match) => Number(match[1]))
  assert.deepEqual(numbers, Array.from({ length: 24 }, (_, index) => index + 1))
  const ids = [...rulebook.matchAll(/id: '([a-z-]+)',/g)].map((match) => match[1])
  assert.equal(new Set(ids).size, ids.length, 'clause ids must be unique — they are anchor targets')
})

test('the version and effective date come from the one version module', () => {
  const version = read('lib/rules/version.ts')
  assert.match(version, /RULES_VERSION = '1\.6'/)
  assert.match(version, /RULES_EFFECTIVE_DATE = '2026-10-27'/)

  // Not re-declared: the page must read the same constants the terminal and the changelog use.
  assert.match(rulebook, /from '@\/lib\/rules\/version'/)
  assert.match(rulebook, /RULES_VERSION/)
  assert.match(rulebook, /RULES_EFFECTIVE_DATE/)
  assert.ok(!/RULEBOOK_VERSION = 'v1/.test(rulebook), 'version must not be hardcoded')

  assert.match(terms, /RULEBOOK_VERSION/)
  assert.match(terms, /RULEBOOK_EFFECTIVE/)
  assert.match(terms, /href="\/rules"/)
})

test('the published page covers every clause the generated rulebook contains', () => {
  const generated = JSON.parse(read('lib/rules/rulebook.generated.json')) as {
    version: string
    effective: string
    sections: { num: number }[]
  }
  assert.equal(generated.version, '1.6')
  assert.equal(generated.effective, '2026-10-27')

  // 29 is the internal changelog section; the public page carries the operative 1–24.
  const generatedNumbers = generated.sections.map((section) => section.num).filter((num) => num <= 24)
  const publishedNumbers = [...rulebook.matchAll(/number: (\d+),/g)].map((match) => Number(match[1]))
  assert.deepEqual(publishedNumbers, generatedNumbers, 'a clause added to the rulebook must reach the page')
})

test('the published rules carry no internal implementation notes', () => {
  for (const marker of ['engine', 'SQL', 'TODO', 'міграц', 'prisma']) {
    assert.ok(!rulebook.includes(marker), `public rulebook must not mention "${marker}"`)
  }
})

test('the claims the landing makes are qualified where they are made', () => {
  const hero = read('components/hero.tsx')
  assert.match(hero, /inactivity only: a warning at 60 days without a closed trade, closure at 90/)
  assert.match(hero, /Payouts run every 7 days once three profitable days are met/)
  assert.match(hero, /href="\/rules"/)
})
