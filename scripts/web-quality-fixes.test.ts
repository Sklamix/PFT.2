import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

test('canonical URLs are absolute via metadataBase', () => {
  const layout = read('app/layout.tsx')
  assert.match(layout, /import \{ appUrl \} from '@\/lib\/app-url'/)
  assert.match(layout, /metadataBase: new URL\(appUrl\(\)\)/)
})

test('legal pages are indexable', () => {
  const dir = join(root, 'app/legal')
  const pages = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory())
  assert.equal(pages.length, 5)
  for (const page of pages) {
    const source = read(join('app/legal', page.name, 'page.tsx'))
    assert.ok(!source.includes('robots:'), `${page.name} must not set noindex`)
  }
})

test('accessible names contain their visible text', () => {
  assert.match(read('components/brand-logo.tsx'), /aria-label="PFT — Professional Funded Trader home"/)
})

test('help and compare pass the reported contrast checks', () => {
  for (const file of [
    'components/help/help-sections.tsx',
    'components/help/help-hub.tsx',
    'components/help/question-index.tsx',
  ]) {
    assert.ok(!read(file).includes('text-muted-foreground/70'), `${file} still uses muted/70`)
  }
  const compare = read('app/compare/page.tsx')
  assert.ok(!compare.includes('text-slate-500') && !compare.includes('text-slate-600'))
})

test('description lists and rule tables use correct semantics', () => {
  const calculator = read('components/challenge-calculator.tsx')
  assert.match(calculator, /<dt className="flex items-center gap-1\.5 text-sm text-slate-400">/)
  assert.ok(!calculator.includes('<div className="flex items-center gap-1.5">\n                    <dt'))
  const table = read('components/product-pages/ui.tsx')
  assert.match(table, /scope="row"/)
  assert.ok(!table.includes("index === 0\n                        ? 'font-medium"))
})

test('product hero is a preloaded responsive image', () => {
  const ui = read('components/product-pages/ui.tsx')
  assert.match(ui, /<picture/)
  assert.ok(ui.includes('max-width: 640px') && ui.includes("-640.webp"))
  assert.ok(ui.includes('max-width: 1200px') && ui.includes("-1200.webp"))
  assert.match(ui, /fetchPriority="high"/)
  assert.match(ui, /rel="preload" as="image"/)
  assert.ok(!ui.includes('next/image'))
  for (const name of ['one-step-hero', 'two-step-hero', 'frozen-backup-hero']) {
    for (const size of [640, 1200]) {
      const bytes = readFileSync(join(root, `public/art/${name}-${size}.webp`)).length
      assert.ok(bytes > 2_000, `${name}-${size}.webp must exist`)
    }
  }
})

test('product pages emit complete social metadata and structured data', () => {
  for (const slug of ['one-step', 'two-step', 'frozen-backup']) {
    const page = read(`app/challenges/${slug}/page.tsx`)
    assert.ok(page.includes(`url: '/challenges/${slug}'`), `${slug} needs og:url`)
    assert.match(page, /images: \[\{ url: '\/art\//, `${slug} needs og:image`)
    assert.match(page, /twitter: \{ card: 'summary_large_image'/)
    assert.ok(page.includes('<ProductSeoJsonLd'), `${slug} needs JSON-LD`)
    assert.ok(page.includes('items={FAQ_ITEMS}'), `${slug} must share FAQ copy with the schema`)
  }
  const seo = read('components/product-pages/seo.tsx')
  assert.match(seo, /'@type': 'Product'/)
  assert.match(seo, /'@type': 'FAQPage'/)
  assert.match(seo, /appUrl\(\)/)
  assert.match(seo, /\\u003c/, 'script payload must be escaped')
  assert.ok(!read('app/challenges/one-step/page.tsx').includes('3 minimum trading days'), 'description must fit 160 chars')
})

test("homepage hero stays short", () => {
  const hero = read("components/hero.tsx")
  assert.ok(hero.includes("Simulated evaluations. No time limits. Weekly payouts."))
  for (const old of ["Institutional-grade", "HIGHLIGHTS", "No deadline to pass", "Built in-house"]) {
    assert.ok(!hero.includes(old), `hero must not bring back: ${old}`)
  }
})
