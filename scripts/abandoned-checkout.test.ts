import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PROMO_PUBLIC_ERROR } from '../lib/promo/validate'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

test('a hidden honeypot is sent and silently refused', () => {
  const modal = read('components/checkout-modal.tsx')
  assert.match(modal, /tabIndex={-1} autoComplete="off" value=\{company\}/)
  assert.match(modal, /aria-hidden="true" className="absolute left-\[-9999px\]/)
  assert.match(modal, / {8}company,\n/)
  const route = read('app/api/checkout/route.ts')
  assert.match(route, /company\?: unknown/)
  assert.match(route, /typeof company === 'string' && company\.trim\(\)\.length > 0/)
  assert.match(route, /Unable to start checkout\. Please try again\./)
})

test('invoice creation is bounded per IP and per email', () => {
  const route = read('app/api/checkout/route.ts')
  assert.match(route, /isRateLimited\(`checkout-ip:\$\{clientIp\(req\)\}`, 15, 60 \* 60_000\)/)
  assert.match(route, /isRateLimited\(`checkout-email:\$\{traderEmail\}`, 5, 60 \* 60_000\)/)
  assert.match(route, /status: 429, headers: \{ 'Retry-After': '3600' \}/)
  // Rate limiting runs before the guest guard and before any provider call.
  assert.ok(route.indexOf('checkout-ip:') < route.indexOf('Guest checkout is for new customers only'))
})

test('every rejected promo returns the same public answer', () => {
  assert.match(PROMO_PUBLIC_ERROR, /invalid or cannot be applied/)
  const checkout = read('app/api/checkout/route.ts')
  assert.match(checkout, /\{ error: PROMO_PUBLIC_ERROR \}, \{ status: 400 \}/)
  assert.ok(!checkout.includes('PROMO_REASON_MESSAGE['), 'no reason-specific public message')
  assert.ok(!/error: PROMO_PUBLIC_ERROR, reason/.test(checkout))

  const preview = read('app/api/promo/preview/route.ts')
  assert.match(preview, /\{ error: PROMO_PUBLIC_ERROR \}/)
  assert.ok(!preview.includes('PROMO_REASON_MESSAGE['), 'preview must not leak reason')
  assert.ok(!preview.includes('redeemedCount: result.redeemedCount'), 'no redemption counts to callers')
})

test('stale guest debris is swept after seven days, with financial guards', () => {
  const source = read('lib/maintenance/abandoned-checkout.ts')
  assert.match(source, /status: 'PENDING'/)
  assert.match(source, /passwordHash: PENDING_INVITE_HASH/)
  assert.match(source, /Math\.max\(1, days\) \* DAY_MS/)
  assert.match(source, /prisma\.order\.count\(\{ where: \{ userId: id \} \}\)/)
  assert.match(source, /prisma\.tradingAccount\.count/)
  assert.match(source, /prisma\.payout\.count/)
  assert.match(source, /remainingOrders === 0 && accounts === 0 && payouts === 0/)
  assert.match(source, /prisma\.checkoutIntent\.deleteMany/)

  const cron = read('app/api/cron/abandoned-checkout/route.ts')
  assert.match(cron, /safeSecretEqual\(auth, `Bearer \$\{secret\}`\)/)
  assert.match(cron, /cleanAbandonedCheckouts\(\)/)
  const config = JSON.parse(read('vercel.json')) as { crons: { path: string; schedule: string }[] }
  assert.ok(config.crons.some((item) => item.path === '/api/cron/abandoned-checkout'))
})
