/**
 * DB-free source guards for the landing-page proof links and the header CTA.
 * Rendering needs public stats, so these tests inspect the shipped source the
 * same way scripts/certificates.test.ts inspects certificate policy.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

function source(file: string): string {
  return readFileSync(resolve(process.cwd(), file), 'utf8')
}

function count(haystack: string, needle: RegExp): number {
  return haystack.match(needle)?.length ?? 0
}

const proofs = source('components/payout-proofs.tsx')
const header = source('components/site-header.tsx')
const hero = source('components/hero.tsx')

function verifyLinks(code: string): string[] {
  return [...code.matchAll(/<a\s[\s\S]*?href=\{`\/verify\/[^`]+`\}[\s\S]*?<\/a>/g)].map((match) => match[0])
}

test('every public /verify/ link on the landing page opens a new tab safely', () => {
  const links = verifyLinks(proofs)
  assert.equal(links.length, 3, 'payout card + certificate text + certificate image')
  for (const link of links) {
    assert.match(link, /target="_blank"/)
    assert.match(link, /rel="noopener noreferrer"/)
  }
  // No other public /verify/ link elsewhere on the landing surface.
  for (const file of ['app/page.tsx', 'components/hero.tsx', 'components/site-header.tsx', 'components/site-footer.tsx']) {
    assert.equal(count(source(file), /\/verify\//g), 0, `${file}: unexpected /verify/ link`)
  }
})

test('proof analytics and carousel accessibility are preserved', () => {
  assert.equal(count(proofs, /proof_verify_click/g), 2)
  const openingTag = (link: string) => link.slice(0, link.indexOf('>'))
  const decorative = verifyLinks(proofs).find((link) => openingTag(link).includes('aria-hidden="true"'))
  assert.ok(decorative, 'decorative certificate image link must stay')
  assert.match(decorative!, /tabIndex=\{-1\}/)
  assert.match(decorative!, /target="_blank"/)
  assert.match(decorative!, /rel="noopener noreferrer"/)
  assert.ok(!openingTag(decorative!).includes('aria-label'), 'decorative duplicate must not gain a label')
  assert.ok(verifyLinks(proofs).filter((link) => !openingTag(link).includes('aria-hidden="true"')).every((link) =>
    link.includes('aria-label="Verify certificate (opens in a new tab)"'),
  ))
})

test('hero CTA is the observer target and the header uses exactly one observer', () => {
  assert.match(hero, /data-hero-cta/)
  assert.match(hero, /hero_cta_click/)
  assert.equal(count(header, /new IntersectionObserver/g), 1)
  assert.match(header, /document\.querySelector\('\[data-hero-cta\]'\)/)
  assert.match(header, /observer\.observe\(heroCta\)/)
  assert.ok(!header.includes('hero_cta_click'), 'header must not duplicate hero analytics')
})

test('desktop CTA mirrors hero visibility; mobile CTA keeps its scroll gate', () => {
  assert.match(header, /setHeroCtaVisible\(ctaVisible\)/)
  assert.match(header, /window\.scrollY > 120 && !ctaVisible/)

  const desktop = header.slice(
    header.indexOf('href="#challenges"'),
    header.indexOf('Log in'),
  )
  assert.match(desktop, /aria-hidden=\{heroCtaVisible\}/)
  assert.match(desktop, /tabIndex=\{heroCtaVisible \? -1 : 0\}/)
  assert.match(desktop, /sticky_cta_click/)
  assert.match(desktop, /pointer-events-none translate-y-1 opacity-0/)
  assert.match(desktop, /translate-y-0 opacity-100/)
  assert.match(desktop, /transition-all duration-300/)
  assert.match(desktop, /motion-reduce:transition-none/)

  const mobile = header.slice(header.indexOf('home-floating-cta'))
  assert.match(mobile, /\$10k · \$43 — Start/)
  assert.match(mobile, /showStickyCta \? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'/)
  assert.match(mobile, /lg:hidden/)
})
