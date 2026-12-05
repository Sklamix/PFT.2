import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/**
 * Rulebook §21: KYC comes after the pass and before funded credentials.
 *
 * There are four ways an account can become funded, and every one of them has to
 * enforce it. The audit that produced this file found a FUNDED account in production
 * with `kycStatus = NOT_STARTED`: the automatic path checked KYC, the admin paths
 * did not. These are source assertions, not behavioural ones — the point is that a
 * future refactor cannot silently drop the check from one of the four.
 */

test('automatic funding refuses an unverified trader', () => {
  const source = read('lib/trading/funding.ts')
  assert.match(source, /kycStatus !== 'APPROVED'\) return null/)
  assert.match(source, /kycStatus: true/)
})

test('canFundAccount is the shared gate and checks KYC', () => {
  const source = read('lib/trading/passing.ts')
  assert.match(source, /export async function canFundAccount/)
  assert.match(source, /reason: 'kyc_not_approved'/)
})

test('the approval flow runs canFundAccount before funding', () => {
  const source = read('lib/admin/override-approval.ts')
  assert.match(source, /const eligibility = await canFundAccount\(accountId\)/)
  assert.match(source, /'KYC must be approved before funding\.'/)
})

test('the admin status override refuses to fund an unverified trader', () => {
  const source = read('lib/admin/repository.ts')
  assert.match(source, /kyc_not_approved/)
  assert.match(source, /current\.user\.kycStatus !== 'APPROVED'/)
  // A repeated override on an already-funded account must stay a no-op, not an error.
  assert.ok(
    source.indexOf('return { alreadyApplied: true }') < source.indexOf("current.user.kycStatus !== 'APPROVED'"),
    'KYC gate must sit after the idempotent no-op return',
  )
})

test('granting an account as funded requires approved KYC', () => {
  const route = read('app/api/admin/users/[id]/grant-account/route.ts')
  assert.match(route, /kycStatus: true/)
  assert.match(route, /grantAs === 'funded' && trader\.kycStatus !== 'APPROVED'/)
  assert.match(route, /KYC must be approved before an account can be granted as funded\./)
})

test('the override error code maps to a client error, not a 404', () => {
  const source = read('lib/admin/override-approval.ts')
  assert.match(source, /error\.code === 'kyc_not_approved'/)
  assert.match(source, /\? 'not_eligible'/)
})
