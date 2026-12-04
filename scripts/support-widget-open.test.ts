import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = process.cwd()
const faq = readFileSync(resolve(root, 'components/faq-section.tsx'), 'utf8')
const widget = readFileSync(resolve(root, 'components/support/launch-widget.tsx'), 'utf8')

test('the FAQ button opens the support widget instead of a mail client', () => {
  assert.ok(faq.includes("window.dispatchEvent(new CustomEvent('pft:support-open'))"))
  assert.ok(!faq.includes('mailto:support@professionalfundedtrader.com'))
  assert.ok(faq.includes("trackEvent('faq_contact_support')"))
})

test('the widget listens for the FAQ event and resets to the home tab', () => {
  assert.ok(widget.includes("window.addEventListener('pft:support-open'"))
  assert.ok(widget.includes("window.removeEventListener('pft:support-open'"))
  assert.ok(widget.includes("setTab('home')"))
})

test('the widget panel is always mounted and animates both ways', () => {
  assert.ok(widget.includes('inert={!open}'))
  assert.ok(widget.includes('aria-hidden={!open}'))
  assert.ok(widget.includes('transition-all duration-300 ease-out'))
  assert.ok(widget.includes('motion-reduce:transition-none'))
  assert.ok(widget.includes('translate-y-0 scale-100 opacity-100'))
  assert.ok(widget.includes('pointer-events-none translate-y-4 scale-95 opacity-0'))
})
