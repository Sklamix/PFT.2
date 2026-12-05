import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONSENT_COOKIE, hasOptionalConsent, parseConsent } from '../lib/consent'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

/** The helpers are pure; the integrations are guarded at source level. */
test('only two consent values are accepted', () => {
  assert.equal(parseConsent('all'), 'all')
  assert.equal(parseConsent('necessary'), 'necessary')
  for (const bad of ['ALL', 'yes', '', null, undefined, 'all; pft_tz=Europe/Kyiv']) {
    assert.equal(parseConsent(bad), null, `${bad} must be rejected`)
  }
})

test('optional storage requires an explicit accept', () => {
  assert.equal(hasOptionalConsent('all'), true)
  assert.equal(hasOptionalConsent('necessary'), false)
  assert.equal(hasOptionalConsent(null), false)
  assert.equal(hasOptionalConsent(undefined), false)
})

test('the banner writes only the consent cookie', () => {
  const banner = read('components/consent/consent-banner.tsx')
  const writes = banner.match(/document\.cookie\s*=|writeConsentCookie\(/g) ?? []
  assert.equal(writes.length, 1, 'the banner must not set any other cookie directly')
  assert.match(banner, /href="\/legal\/privacy"/)
  assert.match(banner, /Essential only/)
})

test('the layout gates analytics and the intro on consent', () => {
  const layout = read('app/layout.tsx')
  assert.match(layout, /<ConsentBanner \/>/)
  assert.ok(layout.indexOf('const consent') < layout.indexOf('<Analytics'))
  assert.match(layout, /consent && !onOpsHost/)
  assert.match(layout, /!consent \|\| \(await readIntroShown\(\)\)/)
})

test('first-party analytics checks consent before creating a session id', () => {
  const track = read('lib/analytics/track.ts')
  assert.match(track, /hasOptionalConsent\(readConsentCookie\(\)\)/)
  assert.ok(track.indexOf('hasOptionalConsent') < track.indexOf('getSessionId()'), 'no id before consent')
})

test('Plerdy is not requested before acceptance', () => {
  const plerdy = read('components/analytics/plerdy.tsx')
  assert.match(plerdy, /'use client'/)
  assert.match(plerdy, /subscribeToConsent/)
  assert.match(plerdy, /getServerAllowed/)
  assert.ok(plerdy.indexOf('!allowed') < plerdy.indexOf('<Script'), 'script renders only when allowed')
})

test('preference and attribution cookies are gated server-side', () => {
  const prefs = read('app/api/settings/preferences/route.ts')
  assert.match(prefs, /CONSENT_COOKIE/)
  assert.ok(prefs.indexOf('hasOptionalConsent') < prefs.indexOf(`store.set(TIMEZONE_COOKIE`))
  const offer = read('app/api/offers/[id]/click/route.ts')
  assert.match(offer, /CONSENT_COOKIE/)
  assert.ok(offer.indexOf('hasOptionalConsent') < offer.indexOf(`response.cookies.set('pft_offer'`))
  assert.match(read('components/pft-intro/PFTIntroProvider.tsx'), /hasOptionalConsent/)
})

test('strictly necessary cookies are not touched by the consent layer', () => {
  for (const name of ['pft_admin_session', 'pft_trader_session', 'CF_Authorization']) {
    assert.ok(!read('components/consent/consent-banner.tsx').includes(name), `${name} must stay unaffected`)
  }
  assert.equal(CONSENT_COOKIE, 'pft_consent')
})
