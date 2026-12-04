import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  RESTRICTED_CODES,
  RESTRICTED_JURISDICTIONS,
  isRestrictedJurisdiction,
  restrictedJurisdictionError,
  restrictedJurisdictionMessage,
  restrictedNamesByReason,
  restrictionFor,
} from '../lib/legal/restricted-jurisdictions'

/**
 * The restricted-jurisdiction list is a legal control, so the tests are split in
 * two halves: the registry itself, and static guards that keep every enforcement
 * point wired to it. A future refactor that reintroduces a hardcoded country list
 * must fail here rather than silently reopen the funnel.
 */

const root = join(import.meta.dirname, '..')

function read(relativePath: string) {
  return readFileSync(join(root, relativePath), 'utf8')
}

test('the registry is well formed', () => {
  assert.ok(RESTRICTED_JURISDICTIONS.length >= 17, 'the sanctioned set must not shrink silently')

  const seen = new Set<string>()
  for (const entry of RESTRICTED_JURISDICTIONS) {
    assert.match(entry.code, /^[A-Z]{2}$/, `${entry.name} must carry an ISO 3166-1 alpha-2 code`)
    assert.ok(entry.name.trim().length > 0, `${entry.code} must have a display name`)
    assert.ok(!seen.has(entry.code), `${entry.code} is listed twice`)
    seen.add(entry.code)
  }

  assert.equal(RESTRICTED_CODES.size, RESTRICTED_JURISDICTIONS.length)
})

test('sanctions and regulatory restrictions are not conflated', () => {
  // The United States is a commercial choice backed by a licensing requirement.
  assert.equal(restrictionFor('US')?.reason, 'regulatory')
  // These are obligations, not choices.
  for (const code of ['IR', 'KP', 'SY', 'CU', 'RU', 'BY', 'SD', 'AF']) {
    assert.equal(restrictionFor(code)?.reason, 'sanctions', `${code} must be a sanctions block`)
  }
})

test('lookup is case-insensitive and fails open only for unknown codes', () => {
  assert.equal(restrictionFor('us')?.code, 'US')
  assert.equal(restrictionFor(' Us ')?.code, 'US')
  assert.equal(restrictionFor('ua'), null)
  assert.equal(restrictionFor(''), null)
  assert.equal(restrictionFor(null), null)
  assert.equal(restrictionFor(undefined), null)

  assert.equal(isRestrictedJurisdiction('RU'), true)
  assert.equal(isRestrictedJurisdiction('DE'), false)
})

test('the refusal message names the reason', () => {
  assert.match(restrictedJurisdictionMessage('regulatory'), /United States/)
  assert.match(restrictedJurisdictionMessage('sanctions'), /sanctioned/)
  assert.equal(restrictedJurisdictionError('US'), restrictedJurisdictionMessage('regulatory'))
  assert.equal(restrictedJurisdictionError('PL'), null)
})

test('the legal documents render their lists from the registry', () => {
  assert.ok(restrictedNamesByReason('sanctions').includes('Russia'))
  assert.deepEqual(restrictedNamesByReason('regulatory'), ['United States'])

  for (const page of ['app/legal/terms/page.tsx', 'app/legal/aml-kyc/page.tsx']) {
    const source = read(page)
    assert.match(source, /restrictedNamesByReason\('sanctions'\)/, `${page} must render the sanctions list`)
    assert.match(source, /restrictedNamesByReason\('regulatory'\)/, `${page} must render the regulatory list`)
    // The clause must not name jurisdictions by hand: that is how the documents
    // drifted from the code in the first place.
    assert.doesNotMatch(source, /United States of America\b/, `${page} must not hardcode the US`)
  }
})

test('every server-side gate calls the shared guard', () => {
  for (const route of [
    'app/api/profile/route.ts',
    'app/api/checkout/preferences/route.ts',
    'app/api/checkout/route.ts',
    // A paid reset and the "pay" action on a pending order also reach NOWPayments,
    // so they are purchase paths and must be gated like one.
    'app/api/accounts/[id]/reset/checkout/route.ts',
    'app/api/dashboard/billing/orders/[id]/pay/route.ts',
  ]) {
    const source = read(route)
    assert.match(
      source,
      /residenceRestrictionError|residenceBlockForUser/,
      `${route} must consult the restricted-jurisdiction registry`,
    )
    assert.match(source, /403/, `${route} must refuse a restricted resident`)
  }
})

test('checkout refuses an unresolvable country instead of treating it as allowed', () => {
  const source = read('app/api/checkout/route.ts')
  // The old endpoint accepted any string, so "Other" bypassed the whole list.
  assert.match(source, /if \(!residence\) \{/, 'checkout must reject an unknown country')
  assert.match(source, /countryByValue/, 'checkout must resolve the country before pricing')
})

test('the residence dropdown excludes the blocked countries', () => {
  const countries = read('lib/countries.ts')
  assert.match(countries, /export const RESIDENCE_COUNTRY_OPTIONS/)
  assert.match(countries, /!RESTRICTED_CODES\.has\(country\.code\)/)

  const combobox = read('components/profile/country-combobox.tsx')
  assert.match(combobox, /RESIDENCE_COUNTRY_OPTIONS/)
  // `\b` keeps this from matching the tail of `RESIDENCE_COUNTRY_OPTIONS`.
  assert.doesNotMatch(combobox, /\bCOUNTRY_OPTIONS\b/, 'the residence combobox must not list blocked countries')

  // Phone dial codes stay unfiltered: a dial code is not a residence claim.
  const phone = read('components/profile/phone-input.tsx')
  assert.match(phone, /COUNTRY_OPTIONS/, 'phone input must keep the full dial-code list')
})

test('the checkout form has no hardcoded shortlist or escape hatch', () => {
  const modal = read('components/checkout-modal.tsx')
  assert.match(modal, /RESIDENCE_COUNTRY_OPTIONS/, 'checkout must use the filtered residence list')
  assert.doesNotMatch(modal, /'United States'/, 'the United States must not be selectable at checkout')
  assert.doesNotMatch(modal, /'Other'/, 'an "Other" option bypasses the country gate')
  assert.doesNotMatch(modal, /const COUNTRIES = \[/, 'the hardcoded shortlist must stay deleted')
})

test('the public copy names the United States rather than hinting at it', () => {
  for (const file of ['lib/help/faq-content.ts', 'components/faq-section.tsx', 'lib/ai/faq-data.ts']) {
    assert.match(read(file), /United States/, `${file} must say the US is not served`)
  }
})
