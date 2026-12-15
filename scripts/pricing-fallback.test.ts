import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

test('pricing endpoint degrades to the bundled seed instead of a 500', () => {
  const route = read('app/api/pricing/route.ts')
  assert.match(route, /import \{ PRICE_LIST \} from '@\/lib\/pricing\/price-list'/)
  assert.match(route, /catch \(error\)/)
  assert.match(route, /source: 'bundled'/)
  assert.ok(!route.includes("status: 500"), 'no 500 on a pricing outage')

  const list = read('lib/pricing/price-list.ts')
  assert.match(list, /accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 3, price: 43/)
  assert.match(list, /accountSize: 10_000, challengeType: '2-STEP', dailyLossType: 5, price: 58/)
  assert.match(list, /accountSize: 10_000, challengeType: '1-STEP', dailyLossType: 4, price: 69/)
})
