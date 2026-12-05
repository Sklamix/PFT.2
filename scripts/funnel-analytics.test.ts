import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isInternalEmail } from '../lib/analytics/internal-traffic'
import { clampWindowDays, rate } from '../lib/ops/funnel'

/**
 * Funnel tests stay database-free: the classifier and the pure helpers run for
 * real, while the Prisma-backed collector and the desk wiring are guarded at the
 * source level (a runtime import would pull Prisma into the test process).
 */
const root = join(import.meta.dirname, '..')

function read(relativePath: string) {
  return readFileSync(join(root, relativePath), 'utf8')
}

test('operator and CI addresses are classified as internal', () => {
  for (const address of [
    'andripigij@gmail.com',
    'ANDRIPIGIJ+shop@gmail.com',
    'andripigijjk@gmail.com',
    'uatranslationformods@gmail.com',
    'ops2@pft.local',
    'someone@example.com',
    'dev@mail.pft.local',
    'lucasbrenner717+788641@gmail.com',
  ]) {
    assert.equal(isInternalEmail(address), true, `${address} must be internal`)
  }
})

test('a fabricated mailbox is not a lead, but the untagged one stays external', () => {
  // Google sign-in confirms the +788641 mailbox does not exist: the $64.50
  // unpaid checkout was a bot, not customer demand.
  assert.equal(isInternalEmail('lucasbrenner717+788641@gmail.com'), true)
  assert.equal(isInternalEmail('lucasbrenner717@gmail.com'), false)
})

test('production artefacts are classified the way they actually are', () => {
  // Real rows from the production Order and CheckoutIntent tables: a typo in the
  // owner's own mailbox, a synthetic probe, and an address on an RFC 2606
  // reserved TLD. All three would otherwise be reported as external demand that
  // never existed.
  assert.equal(isInternalEmail('andripigij!@gmail.com'), true)
  assert.equal(isInternalEmail('pftprobe3927@gmail.com'), true)
  assert.equal(isInternalEmail('payment-probe@pft.test'), true)
  assert.equal(isInternalEmail('efrg@gmail.com'), false, 'ambiguous, so kept external on purpose')
})

test('malformed addresses are external and never throw', () => {
  for (const address of [null, undefined, '', 'no-at-sign', '@pft.local']) {
    assert.equal(isInternalEmail(address), false)
  }
})

test('local parts are matched exactly, never as substrings', () => {
  assert.equal(isInternalEmail('andripigij.fan@gmail.com'), false)
  assert.equal(isInternalEmail('notandripigij@gmail.com'), false)
  assert.equal(isInternalEmail('notpft.local'), false)
})

test('rates return null on a zero denominator, one decimal otherwise', () => {
  assert.equal(rate(0, 0), null)
  assert.equal(rate(5, 0), null)
  assert.equal(rate(5, 5), 100)
  assert.equal(rate(1, 3), 33.3)
})

test('window days clamp to 1..365 with a 30-day default', () => {
  assert.equal(clampWindowDays(null), 30)
  assert.equal(clampWindowDays('abc'), 30)
  assert.equal(clampWindowDays('0'), 1)
  assert.equal(clampWindowDays('5000'), 365)
  assert.equal(clampWindowDays('7'), 7)
})

test('behaviour funnel counts distinct sessions and never exports props', () => {
  const source = read('lib/ops/funnel.ts')
  assert.match(source, /COUNT\(DISTINCT "sessionId"\)/)
  assert.match(source, /"createdAt" >= \$\{sinceDate\}/)
  assert.match(source, /checkout_submit_failed/)
  assert.ok(!/SELECT\s+"?props"?\b/i.test(source), 'props must not be selected wholesale')
})

test('admin route authorises before touching the database', () => {
  const source = read('app/api/admin/funnel/route.ts')
  assert.match(source, /requireAdmin/)
  assert.match(source, /safeError/)
  assert.match(source, /clampWindowDays/)
  assert.ok(source.indexOf('requireAdmin()') < source.indexOf('collectFunnel('))
})

test('failure event is allowlisted and emitted on every failure path', () => {
  assert.match(read('lib/analytics/events.ts'), /'checkout_submit_failed'/)
  const checkout = read('components/checkout-modal.tsx')
  const calls = checkout.match(/trackEvent\('checkout_submit_failed'/g) ?? []
  assert.ok(calls.length >= 3, `expected three failure paths, found ${calls.length}`)
  for (const reason of ['residence', 'validation', 'provider', 'pending', 'network']) {
    assert.ok(checkout.includes(`'${reason}'`), `missing ${reason} failure reason`)
  }
})

test('the panel has no Prisma import and keeps the empty-state sentence', () => {
  const source = read('components/admin/funnel-panel.tsx')
  assert.ok(!source.includes('@prisma/client'))
  assert.match(source, /No external traffic in this window\. The funnel is not broken — it has not been exercised yet\. Next step is traffic, not conversion tuning\./)
  assert.match(source, /onWindowChange/)
  assert.match(source, /role="presentation"/)
})

test('desk loads the funnel panel alongside readiness', () => {
  const source = read('components/admin/admin-desk.tsx')
  assert.match(source, /<FunnelPanel report=\{funnel\} onWindowChange=\{setFunnelDays\} \/>/)
  assert.ok(source.indexOf('<ReadinessPanel') < source.indexOf('<FunnelPanel'))
  assert.match(source, /api<FunnelSummary>\(`\/api\/admin\/funnel\?days=\$\{funnelDays\}`\)/)
})
