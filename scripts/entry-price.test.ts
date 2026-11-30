import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { ENTRY_PRICE_USD, PRICE_LIST, canonicalPrice, entryPriceLabel } from '@/lib/pricing/price-list'

test('entry price mirrors the real pricing table', () => {
  assert.equal(PRICE_LIST.length, 15)
  assert.equal(ENTRY_PRICE_USD, 9)
  assert.equal(entryPriceLabel(), 'from $9')
})

test('canonical price resolves the three plan variants', () => {
  assert.equal(canonicalPrice({ accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 3 }), 43)
  assert.equal(canonicalPrice({ accountSize: 10_000, challengeType: '1-STEP', dailyLossType: 4 }), 69)
  assert.equal(canonicalPrice({ accountSize: 25_000, challengeType: '2-STEP', dailyLossType: 5 }), 148)
  assert.equal(canonicalPrice({ accountSize: 100_000, challengeType: '2-STEP', dailyLossType: 3 }), null)
})

test('marketing copy has no stale $15 literal', () => {
  for (const file of ['components/hero.tsx', 'components/how-it-works.tsx', 'components/final-cta.tsx']) {
    const source = readFileSync(resolve(process.cwd(), file), 'utf8')
    assert.equal(source.includes('$15'), false, `${file} still hardcodes $15`)
  }
})
