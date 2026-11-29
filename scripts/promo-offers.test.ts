import test from 'node:test'
import assert from 'node:assert/strict'
import type { PromoOffer } from '@prisma/client'
import { isOfferVisible, selectActiveOffer, toActiveOffer } from '../lib/offers/active'
import { offerStatus } from '../lib/offers/status'
import { detectOfferImage, needsAspectWarning, readOfferImageDimensions } from '../lib/offers/image'
import { DELETION_HINT, deletionBlocked } from '../lib/offers/delete-guard'
import { PRODUCTION_MIGRATIONS } from '../scripts/production-migration-executor'

const now = new Date('2026-11-28T12:00:00Z')
const offer = (overrides: Partial<PromoOffer> = {}): PromoOffer =>
  ({
    id: 'o1',
    title: 'Black Friday',
    body: 'Save now',
    ctaLabel: 'Learn more',
    targetUrl: 'https://example.com/offer',
    tone: 'blue',
    startsAt: null,
    endsAt: null,
    active: true,
    sortOrder: 0,
    archivedAt: null,
    createdById: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }) as PromoOffer

test('visibility requires active, not archived and inside the window', () => {
  assert.equal(isOfferVisible(offer(), now), true)
  assert.equal(isOfferVisible(offer({ active: false }), now), false)
  assert.equal(isOfferVisible(offer({ archivedAt: now }), now), false)
  assert.equal(isOfferVisible(offer({ startsAt: new Date(now.getTime() + 60_000) }), now), false)
  assert.equal(isOfferVisible(offer({ endsAt: new Date(now.getTime() - 60_000) }), now), false)
})

test('lowest sortOrder wins, newest breaks ties', () => {
  const first = offer({ id: 'first', sortOrder: 0 })
  const second = offer({ id: 'second', sortOrder: 0, createdAt: new Date(now.getTime() + 1000) })
  const third = offer({ id: 'third', sortOrder: 5 })
  assert.equal(selectActiveOffer([third, first, second], now)?.id, 'second')
})

test('offerStatus is truthful for live, draft, scheduled and archived offers', () => {
  assert.equal(offerStatus(offer(), now).kind, 'live')
  assert.equal(offerStatus(offer({ active: false }), now).label, 'Draft (not published)')
  assert.ok(offerStatus(offer({ startsAt: new Date(now.getTime() + 60_000) }), now).label.startsWith('Scheduled (starts'))
  assert.equal(offerStatus(offer({ archivedAt: now }), now).kind, 'archived')
})

test('active payload never exposes targetUrl', () => {
  const payload = toActiveOffer(offer())
  assert.equal('targetUrl' in payload, false)
  assert.equal(payload.id, 'o1')
})

test('banner upload accepts only PNG/JPEG/WebP magic bytes and reads PNG dimensions', () => {
  const png = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
    0, 0, 3, 160, 0, 0, 1, 208,
  ])
  assert.equal(detectOfferImage(png), 'image/png')
  assert.deepEqual(readOfferImageDimensions(png, 'image/png'), { width: 928, height: 464 })
  assert.equal(needsAspectWarning(928, 464), false)
  assert.equal(needsAspectWarning(1920, 1080), true)
  assert.equal(detectOfferImage(new TextEncoder().encode('<svg></svg>')), null)
})

test('offers with attribution cannot be deleted', () => {
  assert.equal(deletionBlocked(0, 0), false)
  assert.equal(deletionBlocked(1, 0), true)
  assert.equal(deletionBlocked(0, 1), true)
  assert.match(DELETION_HINT, /Archive/)
})

test('promo-offers migration is registered with table and index postconditions', () => {
  const migration = PRODUCTION_MIGRATIONS.find((entry) => entry.file === 'promo-offers.sql')
  assert.ok(migration)
  const labels = migration!.postconditions.map((condition) => condition.label)
  assert.ok(labels.some((label) => label.includes('PromoOfferEvent')))
  assert.ok(labels.some((label) => label.includes('indexes')))
})

test('promo-offer-image migration follows the base migration and checks new columns', () => {
  const files = PRODUCTION_MIGRATIONS.map((entry) => entry.file)
  assert.ok(files.indexOf('promo-offer-image.sql') > files.indexOf('promo-offers.sql'))
  const migration = PRODUCTION_MIGRATIONS.find((entry) => entry.file === 'promo-offer-image.sql')
  const labels = migration!.postconditions.map((condition) => condition.label)
  assert.ok(labels.some((label) => label.includes('imageBytes')))
  assert.ok(labels.some((label) => label.includes('imageUpdatedAt')))
})
