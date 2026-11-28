import test from 'node:test'
import assert from 'node:assert/strict'
import { isMarketOpen, marketStatus } from '../lib/market/market-hours'

const at = (iso: string) => new Date(iso)

test('forex stays open until Friday 21:00 UTC', () => {
  assert.equal(marketStatus('EURUSD', at('2026-11-27T20:59:00Z')), 'OPEN')
  assert.equal(isMarketOpen('EURUSD', at('2026-11-27T20:59:00Z')), true)
  assert.equal(marketStatus('EURUSD', at('2026-11-27T21:01:00Z')), 'CLOSED_WEEKEND')
  assert.equal(isMarketOpen('EURUSD', at('2026-11-27T21:01:00Z')), false)
})

test('forex opens Sunday at 22:00 UTC', () => {
  assert.equal(marketStatus('EURUSD', at('2026-11-29T21:59:00Z')), 'CLOSED_WEEKEND')
  assert.equal(isMarketOpen('EURUSD', at('2026-11-29T22:01:00Z')), true)
})

test('forex is closed on Saturday', () => {
  assert.equal(marketStatus('XAUUSD', at('2026-11-28T12:00:00Z')), 'CLOSED_WEEKEND')
})

test('holidays from the static list are closed', () => {
  assert.equal(marketStatus('EURUSD', at('2026-12-25T12:00:00Z')), 'CLOSED_HOLIDAY')
})

test('index symbols delegate to index sessions', () => {
  assert.equal(marketStatus('US500', at('2026-12-05T12:00:00Z')), 'CLOSED_WEEKEND')
  assert.equal(marketStatus('US500', at('2026-12-02T15:00:00Z')), 'OPEN')
})

test('crypto is always open', () => {
  assert.equal(isMarketOpen('BTCUSD', at('2026-11-28T12:00:00Z')), true)
})
