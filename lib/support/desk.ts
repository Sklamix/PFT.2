/**
 * Pure helpers for the staff support desk.
 *
 * Kept out of the React components so the queue rules, age labels and the
 * "is this a new ticket?" decision can be unit-tested without a DOM. Nothing
 * here touches the network or the database.
 */

export type DeskView = 'available' | 'needs_reply' | 'mine' | 'unassigned' | 'closed' | 'all'

export const DESK_VIEWS = ['available', 'needs_reply', 'mine', 'unassigned', 'closed', 'all'] as const

export const DESK_VIEW_LABEL: Record<DeskView, string> = {
  available: 'Available',
  needs_reply: 'Needs reply',
  mine: 'Mine',
  unassigned: 'Unassigned',
  closed: 'Closed',
  all: 'All',
}

export function isDeskView(value: unknown): value is DeskView {
  return typeof value === 'string' && (DESK_VIEWS as readonly string[]).includes(value)
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * Compact age for a queue row: `now`, `7m`, `3h`, `2d`, then a date.
 *
 * Queue rows are scanned, not read, so the unit has to be obvious at a glance
 * and the width has to stay constant enough not to jitter the right column.
 */
export function ageLabel(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const diff = Math.max(0, now - then)
  if (diff < MINUTE) return 'now'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d`
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

/** Two letters for the queue avatar: from the name when there is one, else the email. */
export function initials(name: string | null | undefined, email: string): string {
  const source = (name ?? '').trim()
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return source.slice(0, 2).toUpperCase()
  }
  const local = email.split('@')[0] ?? ''
  return (local.slice(0, 2) || '?').toUpperCase()
}

type SearchableTicket = {
  subject: string
  publicId: string
  category: string
  trader: { name: string | null; email: string }
}

/** Case-insensitive match over the fields an agent actually types into the box. */
export function matchesSearch(ticket: SearchableTicket, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const haystack = [
    ticket.subject,
    ticket.publicId,
    ticket.category,
    ticket.trader.name ?? '',
    ticket.trader.email,
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

/**
 * Tickets that were not in the previous snapshot and were created after the
 * desk was opened. The `sinceMs` floor stops a first poll from alerting on the
 * whole backlog after a reload; the seen-set stops a re-render from alerting
 * twice on the same ticket.
 */
export function detectNewTickets<T extends { publicId: string; createdAt: string }>(
  seen: ReadonlySet<string>,
  items: readonly T[],
  sinceMs: number,
): T[] {
  return items.filter((item) => {
    if (seen.has(item.publicId)) return false
    const created = new Date(item.createdAt).getTime()
    return Number.isFinite(created) && created >= sinceMs
  })
}

/** Next/previous ticket id for `j`/`k`, wrapping at the ends. */
export function nextTicketId(
  items: readonly { publicId: string }[],
  currentId: string | null,
  direction: 1 | -1,
): string | null {
  if (items.length === 0) return null
  const index = currentId ? items.findIndex((item) => item.publicId === currentId) : -1
  if (index === -1) return items[direction === 1 ? 0 : items.length - 1].publicId
  const next = (index + direction + items.length) % items.length
  return items[next].publicId
}

/** Priority rank for sorting the queue client-side when the server sort is by update. */
export function priorityRank(priority: string): number {
  switch (priority) {
    case 'URGENT':
      return 3
    case 'HIGH':
      return 2
    case 'NORMAL':
      return 1
    default:
      return 0
  }
}
