import assert from 'node:assert/strict'
import test from 'node:test'

// @ts-expect-error Node's native TS stripper needs the explicit .ts extension.
import { canCommunicate, canDecline, claimBlockReason, claimErrorMessage, isClosed } from '../lib/support/assignment.ts'

const AGENT = 'staff-1'
const OTHER = 'staff-2'

test('an unassigned open order can be claimed by anyone who has not declined', () => {
  const ticket = { assignedToId: null, declinedByIds: [] as string[], status: 'WAITING_FOR_STAFF' }
  assert.equal(claimBlockReason(ticket, AGENT), null)
  assert.equal(canDecline(ticket, AGENT), true)
  assert.equal(canCommunicate(ticket, AGENT), false)
})

test('a declined order is no longer claimable or visible to that worker', () => {
  const ticket = { assignedToId: null, declinedByIds: [AGENT], status: 'OPEN' }
  assert.equal(claimBlockReason(ticket, AGENT), 'declined')
  assert.equal(canDecline(ticket, AGENT), false)
  // Another worker can still take it.
  assert.equal(claimBlockReason(ticket, OTHER), null)
  assert.equal(canDecline(ticket, OTHER), true)
})

test('a claimed order is locked to its assignee', () => {
  const ticket = { assignedToId: AGENT, declinedByIds: [] as string[], status: 'IN_PROGRESS' }
  assert.equal(claimBlockReason(ticket, OTHER), 'taken')
  assert.equal(canDecline(ticket, OTHER), false)
  assert.equal(canCommunicate(ticket, OTHER), false)
  assert.equal(canCommunicate(ticket, AGENT), true)
})

test('closed orders cannot be claimed or declined', () => {
  for (const status of ['RESOLVED', 'CLOSED']) {
    const ticket = { assignedToId: null, declinedByIds: [] as string[], status }
    assert.equal(isClosed(status), true)
    assert.equal(claimBlockReason(ticket, AGENT), 'closed')
    assert.equal(canDecline(ticket, AGENT), false)
  }
})

test('claim errors are actionable for the desk', () => {
  assert.match(claimErrorMessage('taken'), /already taken/)
  assert.match(claimErrorMessage('declined'), /declined/)
  assert.match(claimErrorMessage('closed'), /closed/)
})
