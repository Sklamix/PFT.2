import test from 'node:test'
import assert from 'node:assert/strict'
import { CRON_STALE_MS, pausedScanDetail, scanSeverity } from '../lib/ops/cron-freshness'
import { marketStatus } from '../lib/market/market-hours'

/**
 * The trading cron pauses its hourly scans whenever the feed reports no fresh
 * quotes, which is every weekend. Readiness must not call that a blocker, and
 * must still call a genuine stall one.
 */

const MINUTE = 60_000

test('a fresh scan is fine whatever the market is doing', () => {
  assert.equal(scanSeverity(0, 'OPEN'), 'ok')
  assert.equal(scanSeverity(30 * MINUTE, 'OPEN'), 'ok')
  assert.equal(scanSeverity(CRON_STALE_MS, 'CLOSED_WEEKEND'), 'ok')
})

test('a stale scan on a closed market is a pause, not a fault', () => {
  assert.equal(scanSeverity(CRON_STALE_MS + 1, 'CLOSED_WEEKEND'), 'ok')
  assert.equal(scanSeverity(12 * 60 * MINUTE, 'CLOSED_WEEKEND'), 'ok')
  assert.equal(scanSeverity(12 * 60 * MINUTE, 'CLOSED_HOLIDAY'), 'ok')
})

test('a stale scan on an open market is a blocker', () => {
  assert.equal(scanSeverity(CRON_STALE_MS + 1, 'OPEN'), 'blocker')
  assert.equal(scanSeverity(12 * 60 * MINUTE, 'OPEN'), 'blocker')
})

test('the pause explanation names the reason', () => {
  assert.match(pausedScanDetail('CLOSED_HOLIDAY'), /holiday/)
  assert.match(pausedScanDetail('CLOSED_WEEKEND'), /market is closed/)
})

test('the market clock closes forex over the weekend', () => {
  // Saturday 12:00 UTC — the exact state production was in when the desk went red.
  assert.equal(marketStatus('EURUSD', new Date('2026-12-05T12:00:00Z')), 'CLOSED_WEEKEND')
  // Wednesday 12:00 UTC — same clock, market open, so the same stale scan blocks.
  assert.equal(marketStatus('EURUSD', new Date('2026-12-02T12:00:00Z')), 'OPEN')
  // Sunday before the 22:00 UTC open.
  assert.equal(marketStatus('EURUSD', new Date('2026-12-06T12:00:00Z')), 'CLOSED_WEEKEND')
})
