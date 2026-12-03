/**
 * DB-free guards for Gmail's native one-time-code detection.
 *
 * Gmail recognises a code when it is a single contiguous text node in the HTML
 * part and the same code is present verbatim in the text/plain part. The tests
 * below render the exact cards used by the auth routes and assert that shape,
 * so a future "styling" change cannot silently break the native COPY chip.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { appUrl } from '@/lib/app-url'
import { buildEmailCard, type CardId } from '@/lib/email/cards'
import { emailCodePlainText, escapeHtml } from '@/lib/email/pft-email'

const CODE = '629472'
const CODE_CARDS = ['14-code-registration', '15-code-signin', '16-code-verification'] as const
const PLAIN_SENTENCE = escapeHtml(emailCodePlainText(CODE))

function render(card: CardId): string {
  return buildEmailCard(card, { values: { email: 'trader@example.com' }, code: CODE })
}

function occurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1
}

/** Text nodes that consist of nothing but the six digits. */
function standaloneCodeNodes(html: string): string[] {
  return html
    .split(/<[^>]*>/)
    .map((part) => part.trim())
    .filter((part) => /^\d{6}$/.test(part))
}

test('each code email has exactly one contiguous 6-digit text node', () => {
  for (const card of CODE_CARDS) {
    const html = render(card)
    const nodes = standaloneCodeNodes(html)
    assert.deepEqual(nodes, [CODE], `${card}: expected a single ${CODE} text node`)
    assert.ok(html.includes(`>${CODE}<`), `${card}: code must be text directly inside one element`)
  }
})

test('code is never split into per-digit <span>/<td> elements', () => {
  const perDigit = /<(span|td)[^>]*>\s*\d\s*<\/\1>/gi
  for (const card of CODE_CARDS) {
    const html = render(card)
    assert.equal(html.match(perDigit)?.length ?? 0, 0, `${card}: digit-per-element markup`)
  }
  const source = readFileSync(resolve(process.cwd(), 'lib/email/pft-email.ts'), 'utf8')
  assert.ok(!/code\s*\.\s*split\s*\(/.test(source), 'styled block must not split the code')
})

test('a plain sentence with the code follows the styled block exactly once', () => {
  for (const card of CODE_CARDS) {
    const html = render(card)
    assert.equal(occurrences(html, PLAIN_SENTENCE), 1, `${card}: plain sentence missing or duplicated`)
    assert.ok(
      html.indexOf('letter-spacing:8px') < html.indexOf(PLAIN_SENTENCE),
      `${card}: plain sentence must sit outside the styled block`,
    )
  }
  assert.equal(emailCodePlainText(CODE), `Your PFT verification code is ${CODE}.`)
})

test('no <script>, script src or javascript: URL in any code email', () => {
  for (const card of CODE_CARDS) {
    const html = render(card)
    assert.ok(!/<script\b/i.test(html), `${card}: inline script`)
    assert.ok(!/<script\s+src=/i.test(html), `${card}: external script`)
    assert.ok(!/javascript:/i.test(html), `${card}: javascript URL`)
  }
})

test('COPY chip points only at /copy#c=... on our own domain', () => {
  const ownOrigin = new URL(appUrl()).origin
  for (const card of CODE_CARDS) {
    const html = render(card)
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])
    const copyLinks = hrefs.filter((href) => href.includes('/copy#c='))
    assert.ok(copyLinks.length >= 1, `${card}: no COPY fallback`)
    for (const href of copyLinks) {
      assert.equal(href, `${appUrl()}/copy#c=${encodeURIComponent(CODE)}`, `${card}: wrong COPY target`)
      assert.equal(new URL(href).origin, ownOrigin, `${card}: off-domain COPY target`)
      assert.ok(!href.includes('?'), `${card}: code must stay in the fragment, never the query`)
    }
    assert.ok(!/<script/i.test(html), `${card}: script-based copy service`)
  }
})

/** The `text:` templates in both senders must carry the raw code exactly once. */
function plainTextTemplate(file: string): string {
  const source = readFileSync(resolve(process.cwd(), file), 'utf8')
  const match = source.match(/text:\s*`([\s\S]*?)`/)
  assert.ok(match, `${file}: no text/plain part found`)
  return match[1]
}

test('text/plain parts contain the same contiguous code, once, unformatted', () => {
  for (const file of [
    'app/api/auth/email-code/route.ts',
    'lib/trader/email-codes.ts',
  ]) {
    const text = plainTextTemplate(file)
    assert.equal(occurrences(text, '${code}'), 1, `${file}: code must appear exactly once in text/plain`)
    assert.ok(!/\$\{\s*code\s*\.\s*split/.test(text), `${file}: code split in text/plain`)
    // The rendered value is six digits and carries no spacing or markup.
    const rendered = text.replace('${code}', CODE)
    assert.ok(rendered.includes(CODE), `${file}: code missing after interpolation`)
    assert.ok(!rendered.includes(`> ${CODE.split('').join(' ')} <`), `${file}: spaced digits`)
  }
})

test('registration, sign-in, verification and STEP_UP all obey the same rules', () => {
  const stepUp = plainTextTemplate('lib/trader/email-codes.ts')
  assert.ok(stepUp.includes('Your PFT verification code'), 'STEP_UP text must name the code')
  assert.ok(stepUp.includes('It expires in 10 minutes.'), 'STEP_UP text must keep the expiry')

  const auth = plainTextTemplate('app/api/auth/email-code/route.ts')
  assert.ok(auth.includes('It expires in 10 minutes.'), 'auth text must keep the expiry')

  for (const card of CODE_CARDS) {
    assert.equal(standaloneCodeNodes(render(card)).join(''), CODE, `${card}: inconsistent code node`)
  }
})
