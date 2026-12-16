import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ageLabel,
  detectNewTickets,
  initials,
  isDeskView,
  matchesSearch,
  nextTicketId,
  priorityRank,
} from '../lib/support/desk'

const NOW = new Date('2026-11-30T12:00:00.000Z').getTime()

test('ageLabel: sub-minute reads as now', () => {
  assert.equal(ageLabel('2026-11-30T11:59:40.000Z', NOW), 'now')
})

test('ageLabel: minutes, hours, days', () => {
  assert.equal(ageLabel('2026-11-30T11:53:00.000Z', NOW), '7m')
  assert.equal(ageLabel('2026-11-30T09:00:00.000Z', NOW), '3h')
  assert.equal(ageLabel('2026-11-28T12:00:00.000Z', NOW), '2d')
})

test('ageLabel: a week or older falls back to a date', () => {
  assert.equal(ageLabel('2026-11-10T12:00:00.000Z', NOW), '10 Nov')
})

test('ageLabel: invalid input never renders NaN', () => {
  assert.equal(ageLabel('not-a-date', NOW), '—')
})

test('ageLabel: a clock skew in the future reads as now, not negative', () => {
  assert.equal(ageLabel('2026-11-30T12:05:00.000Z', NOW), 'now')
})

test('initials: two words, one word, email fallback', () => {
  assert.equal(initials('Andrii Pihii', 'a@b.c'), 'AP')
  assert.equal(initials('Andrii', 'a@b.c'), 'AN')
  assert.equal(initials(null, 'qa.visual@pft.local'), 'QA')
  assert.equal(initials('   ', 'x@pft.local'), 'X')
})

test('isDeskView accepts the six saved views only', () => {
  assert.equal(isDeskView('available'), true)
  assert.equal(isDeskView('needs_reply'), true)
  assert.equal(isDeskView('mine'), true)
  assert.equal(isDeskView('pending'), false)
  assert.equal(isDeskView(null), false)
})

const ticket = {
  subject: 'Payout not received',
  publicId: 'PFT-9F2A',
  category: 'PAYOUT',
  trader: { name: 'Jon Jonov', email: 'jon@example.com' },
}

test('matchesSearch: empty query keeps everything', () => {
  assert.equal(matchesSearch(ticket, '   '), true)
})

test('matchesSearch: subject, id, category, trader name and email', () => {
  assert.equal(matchesSearch(ticket, 'payout'), true)
  assert.equal(matchesSearch(ticket, 'pft-9f2a'), true)
  assert.equal(matchesSearch(ticket, 'jon@'), true)
  assert.equal(matchesSearch(ticket, 'jonov'), true)
  assert.equal(matchesSearch(ticket, 'kyc'), false)
})

test('detectNewTickets: ignores known ids and the pre-existing backlog', () => {
  const seen = new Set(['PFT-OLD'])
  const items = [
    { publicId: 'PFT-OLD', createdAt: '2026-11-30T11:59:00.000Z' },
    { publicId: 'PFT-BACKLOG', createdAt: '2026-11-20T10:00:00.000Z' },
    { publicId: 'PFT-NEW', createdAt: '2026-11-30T11:59:30.000Z' },
  ]
  const fresh = detectNewTickets(seen, items, NOW - 60_000)
  assert.deepEqual(fresh.map((item) => item.publicId), ['PFT-NEW'])
})

test('detectNewTickets: an empty seen-set still respects the since floor', () => {
  const items = [{ publicId: 'PFT-1', createdAt: '2026-11-01T10:00:00.000Z' }]
  assert.deepEqual(detectNewTickets(new Set(), items, NOW - 60_000), [])
})

test('detectNewTickets: an invalid date never counts as new', () => {
  const items = [{ publicId: 'PFT-X', createdAt: 'nope' }]
  assert.deepEqual(detectNewTickets(new Set(), items, 0), [])
})

test('nextTicketId wraps in both directions and starts sensibly', () => {
  const items = [{ publicId: 'a' }, { publicId: 'b' }, { publicId: 'c' }]
  assert.equal(nextTicketId(items, null, 1), 'a')
  assert.equal(nextTicketId(items, null, -1), 'c')
  assert.equal(nextTicketId(items, 'b', 1), 'c')
  assert.equal(nextTicketId(items, 'c', 1), 'a')
  assert.equal(nextTicketId(items, 'a', -1), 'c')
  assert.equal(nextTicketId([], 'a', 1), null)
})

test('priorityRank orders urgent above high above normal above low', () => {
  assert.equal(priorityRank('URGENT'), 3)
  assert.equal(priorityRank('HIGH'), 2)
  assert.equal(priorityRank('NORMAL'), 1)
  assert.equal(priorityRank('LOW'), 0)
  assert.equal(priorityRank('UNKNOWN'), 0)
})
