/**
 * Pure rules for the "ticket as an order" workflow.
 *
 * A new ticket is unassigned: any support worker may accept or decline it.
 * Once accepted it is locked to that worker — no other staff member may reply
 * or change its state. A decline is remembered per worker so the ticket is
 * never offered or pushed to them again.
 *
 * Kept out of the Prisma/service layer so the rules are unit-testable without
 * a database. The service repeats the same predicates in its UPDATE `where`
 * clauses, which is the concurrency-safe part.
 */

export type ClaimableTicket = {
  assignedToId: string | null
  declinedByIds: readonly string[]
  status: string
}

export const CLOSED_STATUSES = ['RESOLVED', 'CLOSED'] as const

export function isClosed(status: string): boolean {
  return (CLOSED_STATUSES as readonly string[]).includes(status)
}

/** Why an agent cannot accept this order, or null when they can. */
export function claimBlockReason(ticket: ClaimableTicket, actorId: string): 'closed' | 'declined' | 'taken' | null {
  if (isClosed(ticket.status)) return 'closed'
  if (ticket.assignedToId !== null) return 'taken'
  if (ticket.declinedByIds.includes(actorId)) return 'declined'
  return null
}

export function canDecline(ticket: ClaimableTicket, actorId: string): boolean {
  return !isClosed(ticket.status) && ticket.assignedToId === null && !ticket.declinedByIds.includes(actorId)
}

/** Only the assignee may communicate with the trader from this point on. */
export function canCommunicate(ticket: ClaimableTicket, actorId: string): boolean {
  return ticket.assignedToId !== null && ticket.assignedToId === actorId
}

export function claimErrorMessage(reason: NonNullable<ReturnType<typeof claimBlockReason>>): string {
  switch (reason) {
    case 'closed':
      return 'This order is closed.'
    case 'declined':
      return 'You declined this order. It will not be offered to you again.'
    case 'taken':
      return 'This order was already taken. Refresh the queue.'
  }
}
