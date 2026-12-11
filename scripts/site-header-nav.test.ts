import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

const header = read('components/site-header.tsx')

function groupTable(): string {
  const start = header.indexOf('const PRODUCT_GROUPS')
  const end = header.indexOf('export function SiteHeader')
  assert.ok(start >= 0 && end > start, 'PRODUCT_GROUPS must sit beside NAV_LINKS')
  return header.slice(start, end)
}

test('PRODUCT_GROUPS is the only product label list', () => {
  const table = groupTable()
  assert.equal(header.match(/const PRODUCT_GROUPS/g)?.length ?? 0, 1)
  assert.ok((header.match(/PRODUCT_GROUPS\.map\(/g)?.length ?? 0) >= 2, 'desktop and mobile both iterate it')

  // Labels subtitles live only in the table — a second copy would drift.
  const outside = header.replace(table, '')
  for (const unique of ['Frozen Backup', 'Answers before purchase', 'Preview the chart before buying', 'activates if the primary breaches']) {
    assert.ok(table.includes(unique), `${unique} must be in PRODUCT_GROUPS`)
    assert.ok(!outside.includes(unique), `${unique} must not be duplicated outside the table`)
  }
  assert.match(table, /CHALLENGES\['one-step'\]\.label/)
  assert.match(table, /CHALLENGES\['two-step'\]\.label/)
  assert.match(table, /FROZEN_BACKUP_RATE/)
})

test('every product destination exists and no placeholder link is emitted', () => {
  const allowed = new Set([
    '/challenges/one-step',
    '/challenges/two-step',
    '/challenges/frozen-backup',
    '#faq',
    '/terminal',
    '/rules',
  ])
  const hrefs = [...groupTable().matchAll(/href: '([^']+)'/g)].map((match) => match[1])
  assert.ok(hrefs.length >= 6, 'all product entries carry an href')
  for (const href of hrefs) assert.ok(allowed.has(href), `unknown destination ${href}`)
  assert.ok(!hrefs.includes('#'))
  assert.match(header, /href=\{anchor\(entry\.href\)\}/)
})

test('the dropdown portals instead of being clipped by home transforms', () => {
  // DropdownMenuContent already portals to body; the comment records why there
  // is no extra DropdownMenuPortal wrapper around it.
  assert.match(header, /DropdownMenuContent portals to the body/)
  assert.match(header, /backdrop-blur-xl/)
  assert.match(header, /rounded-2xl border border-white\/10 bg-card\/95 p-2/)
  assert.match(header, /openOnHover=\{false\}/)
  assert.match(header, /aria-haspopup="menu"/)
  assert.match(header, /motion-reduce:transition-none/)
})

test('the header stays sticky and the Payouts gate is intact', () => {
  assert.match(header, /sticky top-0 z-50/)
  assert.match(header, /proofs\.count > 0 \|\| certificates\.length > 0/)
  assert.match(header, /className="sticky top-0 z-50 border-b border-white\/10 bg-card\/95 backdrop-blur-xl"/)
})

test('product analytics are allowlisted and emitted on both surfaces', () => {
  const events = read('lib/analytics/events.ts')
  assert.match(events, /'nav_products_open'/)
  assert.match(events, /'nav_product_click'/)
  assert.match(header, /trackEvent\('nav_products_open'\)/)
  assert.ok((header.match(/trackEvent\('nav_product_click'/g)?.length ?? 0) >= 2)
  assert.match(header, /trackEvent\('sticky_cta_click'\)/)
})

test('mobile entries close the sheet and keep 40px touch targets', () => {
  assert.match(header, /min-h-10 items-start gap-3 rounded-lg px-3 py-2\.5/)
  assert.match(header, /setOpen\(false\)/)
  assert.match(header, /text-\[11px\] leading-snug text-muted-foreground/)
  assert.ok(!header.includes('href="#"'))
})
