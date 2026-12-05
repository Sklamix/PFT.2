import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * The homepage section is a projection of the Certificate table: it takes the
 * six newest VERIFIED rows. So "remove from homepage" must be a revocation,
 * never a hard delete — the verify page and the audit trail stay intact.
 */
test('the public feed still selects six newest verified certificates', () => {
  const source = read('lib/stats/public-stats.ts')
  assert.match(source, /PUBLIC_CERTIFICATE_LIMIT = 6/)
  assert.match(source, /status: 'VERIFIED'/)
  assert.match(source, /orderBy: \{ issuedAt: 'desc' \}/)
  assert.match(source, /take: PUBLIC_CERTIFICATE_LIMIT/)
})

test('the admin list can be loaded without searching for a trader', () => {
  const route = read('app/api/admin/certificates/route.ts')
  assert.match(route, /params\.get\('trader'\)/)
  assert.ok(route.indexOf("trader.length > 0") < route.indexOf("status === 'VERIFIED'"), 'trader path stays first')
  assert.match(route, /Math\.min\(100, Math\.max\(1, Number\(params\.get\('limit'\)\)/)
  assert.match(route, /verifyUrl: `\/verify\/\$\{cert\.publicId\}`/)
  assert.match(route, /displayName:/)
  assert.match(route, /Trader not found\./)
})

test('restoring is admin-only, reversible in status and audited', () => {
  const route = read('app/api/admin/certificates/[publicId]/restore/route.ts')
  assert.match(route, /session\.role !== 'ADMIN'/)
  assert.match(route, /status: 'REVOKED'/)
  assert.match(route, /status: 'VERIFIED', revokedAt: null, revokeReason: null, revokedById: null/)
  assert.match(route, /CERTIFICATE_RESTORED/)
  assert.ok(!/certificate\.delete\(/.test(route), 'no hard delete')
})

test('the panel mirrors the homepage rule and uses both endpoints', () => {
  const panel = read('components/admin/homepage-achievements-panel.tsx')
  assert.match(panel, /HOMEPAGE_LIMIT = 6/)
  assert.match(panel, /\/revoke/)
  assert.match(panel, /\/restore/)
  assert.match(panel, /homepage/)
  assert.ok(!panel.includes("method: 'DELETE'"), 'removal is a revocation, not a delete')
  assert.match(panel, /CERTIFICATE_TYPES/)
})

test('the desk exposes the panel as its own section', () => {
  const desk = read('components/admin/admin-desk.tsx')
  assert.match(desk, /id: 'homepage', label: 'Homepage'/)
  assert.match(desk, /section === 'homepage' \? <HomepageAchievementsPanel \/> : null/)
})

test('the verify page marks revoked certificates rather than 404-ing them', () => {
  assert.match(read('app/verify/[publicId]/page.tsx'), /cert\.status === 'REVOKED'/)
})

test('a payout card can show the amount it paid', () => {
  // Storage: an additive, nullable column registered like every other migration.
  assert.match(read('prisma/schema.prisma'), /amount\s+Decimal\?\s+@db\.Decimal\(14, 2\)/)
  assert.match(read('prisma/sql/certificate-amount.sql'), /ADD COLUMN IF NOT EXISTS "amount" DECIMAL\(14, 2\)/)
  assert.match(read('scripts/production-migration-executor.ts'), /file: 'certificate-amount\.sql'/)
  assert.match(read('scripts/bootstrap-production.cjs'), /'certificate-amount\.sql'/)

  // Projection: the public feed carries the label, the card renders it first.
  assert.match(read('lib/stats/public-stats.ts'), /amountLabel:/)
  assert.match(read('lib/stats/types.ts'), /amountLabel: string \| null/)
  assert.match(read('components/payout-proofs.tsx'), /certificate\.amountLabel/)

  // Capture: manual issuance stores it, and only for PAYOUT.
  const admin = read('app/api/admin/certificates/route.ts')
  assert.match(admin, /body\.type === 'PAYOUT' && typeof body\.amount === 'number'/)
  assert.match(admin, /new Prisma\.Decimal\(body\.amount\.toFixed\(2\)\)/)

  // Correction path for cards issued before the column existed.
  const patch = read('app/api/admin/certificates/[publicId]/amount/route.ts')
  assert.match(patch, /session\.role !== 'ADMIN'/)
  assert.match(patch, /cert\.type !== 'PAYOUT'/)
  assert.match(patch, /CERTIFICATE_AMOUNT_UPDATED/)
})
