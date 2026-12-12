import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

const one = read('app/challenges/one-step/page.tsx')
const two = read('app/challenges/two-step/page.tsx')
const backup = read('app/challenges/frozen-backup/page.tsx')
const index = read('app/challenges/page.tsx')
const header = read('components/site-header.tsx')
const sitemap = read('app/sitemap.ts')
const diagrams = read('components/product-pages/diagrams.tsx')
const helpContent = read('lib/help/faq-content.ts')
const ui = read('components/product-pages/ui.tsx')

test('all four product routes exist and are indexable', () => {
  for (const [file, canonical] of [
    [one, '/challenges/one-step'],
    [two, '/challenges/two-step'],
    [backup, '/challenges/frozen-backup'],
    [index, '/challenges'],
  ]) {
    assert.match(file, /alternates: \{ canonical:/)
    assert.ok(file.includes(canonical), `${canonical} must be the canonical URL`)
    assert.ok(file.includes('<SiteHeader />') && file.includes('<SiteFooter />'))
  }
  for (const route of ['/challenges', '/challenges/one-step', '/challenges/two-step', '/challenges/frozen-backup']) {
    assert.ok(sitemap.includes(route), `${route} must be in the sitemap`)
  }
})

test('trailing floor uses a fixed dollar budget, not a percentage of the peak', () => {
  // Rule 6: peak MINUS 6%/10% of the STARTING balance. $10,000/6%/peak $10,500
  // is $9,900; $100,000/10%/peak $110,000 is $100,000.
  assert.match(diagrams, /const fixedDollarBudget = start \* \(pct \/ 100\)/)
  assert.match(diagrams, /const raisedFloor = peak - fixedDollarBudget/)
  assert.ok(!diagrams.includes('peak * (1 - pct / 100)'), 'percentage-of-peak formula must not return')
  const floor = (start: number, pct: number, peak: number) => peak - start * (pct / 100)
  assert.equal(floor(10_000, 6, 10_500), 9_900)
  assert.equal(floor(100_000, 10, 110_000), 100_000)
})

test('the 1-Step page uses only the published numbers', () => {
  assert.match(one, /const rules = CHALLENGES\['one-step'\]/)
  for (const value of ['10%', '4%', '6%', '$1,000', '$25,000', '80%']) {
    assert.ok(one.includes(value), `1-Step page must state ${value}`)
  }
  assert.ok(one.includes('rules.minTradingDays'), 'minimum days must come from the shared constant')
  assert.match(one, /start=\{10_000\} pct=\{6\} peak=\{10_500\} breach=\{9_900\}/)
  assert.match(one, /\['Guardrail', 'Equity may not touch \$9,600'\]/)
  assert.match(one, /60 days/)
  assert.match(one, /90 days/)
  assert.ok(!one.includes('Unlimited daily rewards'))
  assert.ok(!one.includes('world first'))
})

test('the 2-Step page reflects both phases and the payout rules', () => {
  assert.match(two, /const rules = CHALLENGES\['two-step'\]/)
  for (const value of ['8%', '5%', '10%', '3% or 5%', '80 / 20']) {
    assert.ok(two.includes(value), `2-Step page must state ${value}`)
  }
  assert.match(two, /start=\{100_000\}\s+pct=\{10\}\s+peak=\{110_000\}\s+breach=\{100_000\}/)
  assert.match(two, /\['Guardrail', 'Equity may not touch \$95,000'\]/)
  assert.match(two, /seven-day cycle/)
  assert.match(two, /Methods: USDT, USDC and bank wire/)
  assert.ok(!two.includes('double the room'), '10% vs 6% is not double')
})

test('Frozen Backup is presented as a new category with honest arithmetic', () => {
  assert.match(backup, /New category \/ Reserve account/)
  assert.match(backup, /New in prop trading/)
  assert.match(backup, /FROZEN_BACKUP_RATE/)
  for (const value of ['$21.50', '$64.50', '$43.00', '$200,000', 'Up to 3']) {
    assert.ok(backup.includes(value), `backup page must state ${value}`)
  }
  assert.match(backup, /If you pass, the primary continues to funded review/)
  assert.match(backup, /Counts only when activated/)
  assert.match(backup, /Full fee terms in rule 18/)
  assert.ok(!backup.includes('world first'), 'do not make an unverifiable market claim')
  assert.ok(!backup.includes('no countdown'))
  // Negative fee wording lives in the rulebook, not on the presentation page.
  for (const file of [one, two, backup]) {
    assert.ok(!file.includes('not refundable'), 'no refund wording on product pages')
    assert.ok(!file.includes('no refund'), 'no refund wording on product pages')
  }
})

test('the three pages cross-link and the dropdown reaches each one', () => {
  for (const [file, others] of [
    [one, ['/challenges/two-step', '/challenges/frozen-backup', '/rules']],
    [two, ['/challenges/one-step', '/challenges/frozen-backup', '/rules']],
    [backup, ['/challenges/one-step', '/challenges/two-step', '/rules']],
  ]) {
    for (const href of others) assert.ok(file.includes(href), `missing cross-link ${href}`)
  }
  for (const href of ['/challenges/one-step', '/challenges/two-step', '/challenges/frozen-backup']) {
    assert.ok(header.includes(`href: '${href}'`), `dropdown must link to ${href}`)
  }
  assert.match(index, /Three ways in/)
  assert.ok(header.includes('3% or 5% daily · 4 min days'), 'the 2-Step daily loss must show both choices')
})

test('help model cards link to real sections on the product pages', () => {
  assert.match(ui, /scroll-mt-32/, 'anchored sections must clear the sticky header')
  const modelsBlock = helpContent.slice(
    helpContent.indexOf('export const HELP_MODELS'),
    helpContent.indexOf('export const HELP_STEPS'),
  )
  const modelCards = [...modelsBlock.matchAll(/href: '(\/[^']+)'/g)].map((match) => match[1])
  assert.equal(modelCards.length, 8, 'four cards per model')
  for (const href of modelCards) {
    const [path, hash] = href.split('#')
    assert.ok(['/challenges/one-step', '/challenges/two-step', '/rules'].includes(path), `unknown path ${path}`)
    if (path === '/rules') {
      const rulebook = read('lib/rules/public-rulebook.ts')
      assert.ok(rulebook.includes(`id: '${hash}'`), `missing rulebook section ${hash}`)
    } else {
      const source = path === '/challenges/one-step' ? one : two
      assert.ok(source.includes(`id="${hash}"`), `missing section ${href}`)
    }
  }
  assert.ok(!helpContent.includes("href: '#q-"), 'no more in-page FAQ hash links on model cards')
})
