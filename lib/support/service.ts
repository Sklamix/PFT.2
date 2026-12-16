import { Prisma, type SupportCategory, type SupportPriority, type SupportStatus } from '@prisma/client'
import { createHash, randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { recordActivity } from '@/lib/admin/activity'
import type { DeskView } from './desk'
import { canCommunicate, canDecline, claimBlockReason, claimErrorMessage } from './assignment'
import { notifySupport } from './push'
import {
  canTransition,
  cleanText,
  SUPPORT_LIMITS,
  ValidationError,
  type Paginated,
  type StaffTicketMessage,
  type TicketMessage,
  type TicketSummary,
} from './types'

const PUBLIC_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/**
 * Idempotency keys are namespaced by sender so a trader and a staff member can
 * never collide on the same ticket, and a retry can only ever return the
 * caller's own message.
 */
function scopedIdempotencyKey(senderType: 'TRADER' | 'STAFF', actorId: string, key: string | null) {
  return key ? `${senderType}:${actorId}:${key}` : null
}

function newPublicId() {
  const bytes = randomBytes(10)
  let suffix = ''
  for (let index = 0; index < 10; index += 1) suffix += PUBLIC_ID_ALPHABET[bytes[index]! % PUBLIC_ID_ALPHABET.length]
  return `SUP-${suffix}`
}

/**
 * Deterministic ticket reference for a keyed creation request. Two concurrent
 * requests that carry the same idempotency key derive the same `publicId`, so
 * the unique index lets exactly one insert win and the other is resolved by
 * reading the winner back. The key is a random client UUID, so the reference
 * stays unguessable.
 */
export function publicIdForKey(userId: string, key: string) {
  const digest = createHash('sha256').update(`support-handoff:${userId}:${key}`).digest()
  let suffix = ''
  for (let index = 0; index < 10; index += 1) suffix += PUBLIC_ID_ALPHABET[digest[index]! % PUBLIC_ID_ALPHABET.length]
  return `SUP-${suffix}`
}

const SUMMARY_SELECT = {
  publicId: true,
  subject: true,
  category: true,
  status: true,
  priority: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  closedAt: true,
  claimedAt: true,
  _count: { select: { messages: true } },
} as const

type SummaryRow = {
  publicId: string
  subject: string
  category: SupportCategory
  status: SupportStatus
  priority: SupportPriority
  createdAt: Date
  updatedAt: Date
  resolvedAt: Date | null
  closedAt: Date | null
  claimedAt: Date | null
  _count: { messages: number }
}

function toSummary(row: SummaryRow): TicketSummary {
  return {
    publicId: row.publicId,
    subject: row.subject,
    category: row.category,
    status: row.status,
    priority: row.priority,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    closedAt: row.closedAt?.toISOString() ?? null,
    claimedAt: row.claimedAt?.toISOString() ?? null,
    messageCount: row._count.messages,
  }
}

/**
 * Resolves a ticket by its public reference (preferred) or internal id.
 * Ownership is never inferred from the input — callers must still compare userId.
 */
async function resolveTicket(ref: string) {
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(ref)) return null
  return prisma.supportTicket.findFirst({
    where: { OR: [{ publicId: ref }, { id: ref }] },
    select: {
      id: true,
      publicId: true,
      userId: true,
      status: true,
      subject: true,
      assignedToId: true,
      declinedByIds: true,
      claimedAt: true,
    },
  })
}

/* -------------------------------------------------------------------------- */
/* Trader                                                                      */
/* -------------------------------------------------------------------------- */

export async function createTicket(input: {
  userId: string
  subject: string
  category: SupportCategory
  body: string
  request: Request
  /** Optional client key; stored on the first message so a retried request cannot duplicate it. */
  idempotencyKey?: string | null
  /** Stored on the first message (handoff source tag: agent | user | system). */
  messageMetadata?: Prisma.InputJsonValue
}) {
  const subject = cleanText(input.subject, {
    min: SUPPORT_LIMITS.subjectMin,
    max: SUPPORT_LIMITS.subjectMax,
    field: 'Subject',
  })
  const body = cleanText(input.body, {
    min: SUPPORT_LIMITS.bodyMin,
    max: SUPPORT_LIMITS.bodyMax,
    field: 'Message',
  })

  // Status, priority and assignee are decided by the server only.
  const keyedId = input.idempotencyKey ? publicIdForKey(input.userId, input.idempotencyKey) : null
  let deterministicId = keyedId

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const ticket = await prisma.supportTicket.create({
        data: {
          publicId: deterministicId ?? newPublicId(),
          userId: input.userId,
          subject,
          category: input.category,
          status: 'OPEN',
          priority: 'NORMAL',
          messages: {
            create: {
              senderType: 'TRADER',
              senderUserId: input.userId,
              body,
              ...(input.messageMetadata ? { metadata: input.messageMetadata } : {}),
              idempotencyKey: scopedIdempotencyKey('TRADER', input.userId, input.idempotencyKey ?? null),
            },
          },
        },
        select: SUMMARY_SELECT,
      })

      void recordActivity({
        actorId: input.userId,
        action: 'TRADER_SUPPORT_TICKET_CREATED',
        request: input.request,
        metadata: { publicId: ticket.publicId, category: ticket.category },
      })

      // Best-effort staff push; never affects the response.
      void notifySupport({
        publicId: ticket.publicId,
        kind: 'ticket.created',
        subject,
        // A fresh order is unassigned; declined workers are filtered in notifySupport.
        assignedToId: null,
      })

      return { ...toSummary(ticket), reused: false as const }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        if (deterministicId) {
          // A retry (or a concurrent duplicate) already created this ticket.
          const existing = await prisma.supportTicket.findFirst({
            where: { publicId: deterministicId, userId: input.userId, status: { not: 'CLOSED' } },
            select: SUMMARY_SELECT,
          })
          if (existing) return { ...toSummary(existing), reused: true as const }
          // Reference taken by another user or the ticket was closed: use a random id.
          deterministicId = null
          continue
        }
        // Random reference collision only.
        if (attempt < 3) continue
      }
      throw error
    }
  }
  throw new Error('Unable to allocate a ticket reference')
}

export async function listTraderTickets(userId: string, options: {
  page: number
  pageSize: number
  status?: SupportStatus
}): Promise<Paginated<TicketSummary>> {
  const where: Prisma.SupportTicketWhereInput = { userId, ...(options.status ? { status: options.status } : {}) }
  const [rows, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      select: SUMMARY_SELECT,
      orderBy: { updatedAt: 'desc' },
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
    }),
    prisma.supportTicket.count({ where }),
  ])
  return { items: rows.map(toSummary), page: options.page, pageSize: options.pageSize, total }
}

/** Returns null for both "missing" and "someone else's ticket" so IDs cannot be probed. */
export async function getTraderTicket(userId: string, ref: string, pagination: { page: number; pageSize: number }, since?: Date | null) {
  const found = await resolveTicket(ref)
  if (!found || found.userId !== userId) return null

  const ticket = await prisma.supportTicket.findUnique({ where: { id: found.id }, select: SUMMARY_SELECT })
  if (!ticket) return null
  const messageWhere: Prisma.SupportMessageWhereInput = { ticketId: found.id }
  if (since) messageWhere.createdAt = { gte: since }
  const [messages, total] = await Promise.all([
    prisma.supportMessage.findMany({
      where: messageWhere,
      orderBy: { createdAt: 'asc' },
      // A delta request (`since`) always starts at the newest boundary; paging only applies to a full read.
      ...(since ? {} : { skip: (pagination.page - 1) * pagination.pageSize }),
      take: pagination.pageSize,
      select: { id: true, senderType: true, body: true, createdAt: true },
    }),
    prisma.supportMessage.count({ where: { ticketId: found.id } }),
  ])
  const items: TicketMessage[] = messages.map((message) => ({
    id: message.id,
    senderType: message.senderType,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
  }))
  return {
    ticket: toSummary(ticket),
    messages: { items, page: pagination.page, pageSize: pagination.pageSize, total, hasMore: items.length === pagination.pageSize },
  }
}

export async function addTraderMessage(input: {
  userId: string
  ref: string
  body: string
  idempotencyKey: string | null
  request: Request
  /** Stored on the message (handoff source tag: agent | user | system). */
  messageMetadata?: Prisma.InputJsonValue
}) {
  const found = await resolveTicket(input.ref)
  if (!found || found.userId !== input.userId) return { error: 'Ticket not found.' as const, status: 404 }
  if (found.status === 'CLOSED') {
    return { error: 'This ticket is closed. Open a new ticket for further help.' as const, status: 409 }
  }

  const body = cleanText(input.body, {
    min: SUPPORT_LIMITS.bodyMin,
    max: SUPPORT_LIMITS.bodyMax,
    field: 'Message',
  })

  const storedKey = scopedIdempotencyKey('TRADER', input.userId, input.idempotencyKey)

  // Fast path for retries: return the stored message instead of attempting a duplicate insert.
  if (storedKey) {
    const existing = await prisma.supportMessage.findFirst({
      where: { ticketId: found.id, idempotencyKey: storedKey },
      select: { id: true, senderType: true, body: true, createdAt: true },
    })
    if (existing) {
      return {
        ok: true as const,
        message: {
          id: existing.id,
          senderType: existing.senderType,
          body: existing.body,
          createdAt: existing.createdAt.toISOString(),
        } satisfies TicketMessage,
        duplicate: true,
      }
    }
  }

  const reopened = found.status === 'RESOLVED' || found.status === 'WAITING_FOR_USER'

  try {
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.supportMessage.create({
        data: {
          ticketId: found.id,
          senderType: 'TRADER',
          senderUserId: input.userId,
          body,
          ...(input.messageMetadata ? { metadata: input.messageMetadata } : {}),
          idempotencyKey: storedKey,
        },
        select: { id: true, senderType: true, body: true, createdAt: true },
      })
      await tx.supportTicket.update({
        where: { id: found.id },
        data: {
          updatedAt: new Date(),
          ...(reopened ? { status: 'WAITING_FOR_STAFF', resolvedAt: null } : {}),
        },
      })
      return created
    })

    void recordActivity({
      actorId: input.userId,
      action: 'TRADER_SUPPORT_MESSAGE_SENT',
      request: input.request,
      metadata: { publicId: found.publicId, length: body.length },
    })

    // Best-effort staff push for a new trader message. The duplicate fast
    // paths above return before reaching this line, so retries never re-push.
    void notifySupport({
      publicId: found.publicId,
      kind: 'message.from_trader',
      // A reply on a claimed order is only pushed to its assignee.
      assignedToId: found.assignedToId,
    })

    return {
      ok: true as const,
      message: {
        id: message.id,
        senderType: message.senderType,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      } satisfies TicketMessage,
      duplicate: false,
    }
  } catch (error) {
    // Retried request with the same idempotency key: return the original message.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && storedKey) {
      const existing = await prisma.supportMessage.findFirst({
        where: { ticketId: found.id, idempotencyKey: storedKey },
        select: { id: true, senderType: true, body: true, createdAt: true },
      })
      if (existing) {
        return {
          ok: true as const,
          message: {
            id: existing.id,
            senderType: existing.senderType,
            body: existing.body,
            createdAt: existing.createdAt.toISOString(),
          } satisfies TicketMessage,
          duplicate: true,
        }
      }
    }
    throw error
  }
}

/* -------------------------------------------------------------------------- */
/* Staff                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Accept an unassigned ticket as an "order".
 *
 * The guard is repeated in the UPDATE `where` clause: two agents tapping
 * Accept at the same time must produce one winner and one 409, never two
 * assignees. A worker who previously declined the ticket cannot accept it.
 */
export async function claimSupportTicket(input: {
  ref: string
  actorId: string
  request: Request
}) {
  const found = await resolveTicket(input.ref)
  if (!found) return { error: 'Ticket not found.' as const, status: 404 }

  const blocked = claimBlockReason(found, input.actorId)
  if (blocked) return { error: claimErrorMessage(blocked), status: 409 }

  const claimedAt = new Date()
  const applied = await prisma.supportTicket.updateMany({
    where: {
      id: found.id,
      assignedToId: null,
      NOT: { declinedByIds: { has: input.actorId } },
      status: { notIn: ['RESOLVED', 'CLOSED'] },
    },
    data: {
      assignedToId: input.actorId,
      claimedAt,
      status: 'IN_PROGRESS',
      updatedAt: claimedAt,
    },
  })
  if (applied.count === 0) {
    return { error: 'This order was already taken. Refresh the queue.' as const, status: 409 }
  }

  void recordActivity({
    actorId: input.actorId,
    action: 'SUPPORT_TICKET_CLAIMED',
    request: input.request,
    metadata: { publicId: found.publicId },
  })

  const updated = await prisma.supportTicket.findUnique({
    where: { id: found.id },
    select: SUMMARY_SELECT,
  })
  if (!updated) return { error: 'Ticket not found.' as const, status: 404 }
  return { ok: true as const, ticket: toSummary(updated) }
}

/**
 * Decline an unassigned ticket. The worker is added to `declinedByIds`, so the
 * ticket leaves their available queue and never pushes to them again.
 */
export async function declineSupportTicket(input: {
  ref: string
  actorId: string
  request: Request
}) {
  const found = await resolveTicket(input.ref)
  if (!found) return { error: 'Ticket not found.' as const, status: 404 }
  if (!canDecline(found, input.actorId)) {
    return { error: 'This order is no longer available to decline.' as const, status: 409 }
  }

  const applied = await prisma.supportTicket.updateMany({
    where: {
      id: found.id,
      assignedToId: null,
      NOT: { declinedByIds: { has: input.actorId } },
    },
    data: { declinedByIds: { push: input.actorId } },
  })
  if (applied.count === 0) return { ok: true as const, duplicate: true as const }

  void recordActivity({
    actorId: input.actorId,
    action: 'SUPPORT_TICKET_DECLINED',
    request: input.request,
    metadata: { publicId: found.publicId },
  })
  return { ok: true as const, duplicate: false as const }
}

export async function listStaffTickets(options: {
  page: number
  pageSize: number
  status?: SupportStatus
  priority?: SupportPriority
  category?: SupportCategory
  assignedToId?: string | null
  sort: 'updated' | 'priority'
  /** Saved view from the desk rail. `mine` needs `viewerId`. */
  view?: DeskView
  viewerId?: string
  /** Free-text search over subject, reference, category and trader identity. */
  q?: string
}): Promise<Paginated<TicketSummary & {
  trader: { name: string; email: string }
  assignedTo: { id: string; name: string; email: string } | null
}>> {
  const openStatuses: SupportStatus[] = ['OPEN', 'WAITING_FOR_STAFF']
  const closedStatuses: SupportStatus[] = ['RESOLVED', 'CLOSED']

  const viewer = options.viewerId ?? '__none__'
  const availableWhere: Prisma.SupportTicketWhereInput = {
    assignedToId: null,
    NOT: { declinedByIds: { has: viewer } },
    status: { in: openStatuses },
  }

  const viewWhere: Prisma.SupportTicketWhereInput =
    options.view === 'available'
      ? availableWhere
      : options.view === 'needs_reply'
        ? {
            status: { in: openStatuses },
            // An agent sees the open pool minus what they declined, plus their own orders.
            OR: [availableWhere, { assignedToId: viewer }],
          }
      : options.view === 'closed'
        ? { status: { in: closedStatuses } }
        : options.view === 'unassigned'
          ? { assignedToId: null, status: { notIn: closedStatuses } }
          : options.view === 'mine'
            ? { assignedToId: options.viewerId ?? '__none__', status: { notIn: closedStatuses } }
            : {}

  const query = options.q?.trim()
  const searchWhere: Prisma.SupportTicketWhereInput = query
    ? {
        OR: [
          { subject: { contains: query, mode: 'insensitive' } },
          { publicId: { contains: query, mode: 'insensitive' } },
          { user: { email: { contains: query, mode: 'insensitive' } } },
          { user: { name: { contains: query, mode: 'insensitive' } } },
        ],
      }
    : {}

  const where: Prisma.SupportTicketWhereInput = {
    ...viewWhere,
    ...(options.status ? { status: options.status } : {}),
    ...(options.priority ? { priority: options.priority } : {}),
    ...(options.category ? { category: options.category } : {}),
    ...(options.assignedToId === null
      ? { assignedToId: null }
      : options.assignedToId
        ? { assignedToId: options.assignedToId }
        : {}),
    ...searchWhere,
  }

  const orderBy: Prisma.SupportTicketOrderByWithRelationInput[] =
    options.sort === 'priority'
      ? [{ priority: 'desc' }, { updatedAt: 'desc' }]
      : [{ updatedAt: 'desc' }]

  const [rows, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      orderBy,
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
      select: {
        ...SUMMARY_SELECT,
        // Only what support needs; no phone, DOB or KYC documents.
        user: { select: { name: true, email: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.supportTicket.count({ where }),
  ])

  return {
    items: rows.map((row) => ({
      ...toSummary(row),
      trader: row.user,
      assignedTo: row.assignedTo ?? null,
    })),
    page: options.page,
    pageSize: options.pageSize,
    total,
  }
}

export async function getStaffTicket(ref: string, pagination: { page: number; pageSize: number }, since?: Date | null) {
  const found = await resolveTicket(ref)
  if (!found) return null

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: found.id },
    select: {
      ...SUMMARY_SELECT,
      user: { select: { name: true, email: true, kycStatus: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  })
  if (!ticket) return null
  const messageWhere: Prisma.SupportMessageWhereInput = { ticketId: found.id }
  if (since) messageWhere.createdAt = { gte: since }
  const [messages, total] = await Promise.all([
    prisma.supportMessage.findMany({
      where: messageWhere,
      orderBy: { createdAt: 'asc' },
      // A delta request (`since`) always starts at the newest boundary; paging only applies to a full read.
      ...(since ? {} : { skip: (pagination.page - 1) * pagination.pageSize }),
      take: pagination.pageSize,
      select: {
        id: true,
        senderType: true,
        body: true,
        createdAt: true,
        metadata: true,
        senderUser: { select: { name: true, email: true } },
      },
    }),
    prisma.supportMessage.count({ where: { ticketId: found.id } }),
  ])

  const items: StaffTicketMessage[] = messages.map((message) => ({
    id: message.id,
    senderType: message.senderType,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
    senderName: message.senderUser?.name ?? null,
    senderEmail: message.senderUser?.email ?? null,
    metadata: message.metadata ?? null,
  }))

  return {
    ticket: {
      ...toSummary(ticket),
      trader: { name: ticket.user.name, email: ticket.user.email, kycStatus: ticket.user.kycStatus },
      assignedTo: ticket.assignedTo ?? null,
    },
    messages: { items, page: pagination.page, pageSize: pagination.pageSize, total, hasMore: items.length === pagination.pageSize },
  }
}

export async function addStaffMessage(input: {
  actorId: string
  ref: string
  body: string
  idempotencyKey: string | null
  request: Request
}) {
  const found = await resolveTicket(input.ref)
  if (!found) return { error: 'Ticket not found.' as const, status: 404 }
  if (found.status === 'CLOSED') {
    return { error: 'This ticket is closed. Reopen it before replying.' as const, status: 409 }
  }
  // Exclusivity is enforced server-side: accepting an order is the only way to
  // communicate with its trader. Admins cannot bypass this; they may reassign.
  if (!canCommunicate(found, input.actorId)) {
    return {
      error: 'This order is assigned to another agent. Accept an available order instead.',
      status: 403,
    } as const
  }

  const body = cleanText(input.body, {
    min: SUPPORT_LIMITS.bodyMin,
    max: SUPPORT_LIMITS.bodyMax,
    field: 'Message',
  })

  const storedKey = scopedIdempotencyKey('STAFF', input.actorId, input.idempotencyKey)

  // Retry fast path (see trader endpoint); the unique index still guards races.
  if (storedKey) {
    const existing = await prisma.supportMessage.findFirst({
      where: { ticketId: found.id, idempotencyKey: storedKey },
      select: { id: true, senderType: true, body: true, createdAt: true },
    })
    if (existing) {
      return {
        ok: true as const,
        message: {
          id: existing.id,
          senderType: existing.senderType,
          body: existing.body,
          createdAt: existing.createdAt.toISOString(),
        } satisfies TicketMessage,
        duplicate: true,
      }
    }
  }

  const isActive = found.status === 'OPEN' || found.status === 'IN_PROGRESS' || found.status === 'WAITING_FOR_STAFF'
  // A staff reply on a resolved ticket reopens it for follow-up (documented contract).
  const replyStatus = isActive
    ? { status: 'WAITING_FOR_USER' as const }
    : found.status === 'RESOLVED'
      ? { status: 'IN_PROGRESS' as const, resolvedAt: null }
      : {}

  try {
    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.supportMessage.create({
        data: {
          ticketId: found.id,
          senderType: 'STAFF',
          senderUserId: input.actorId,
          body,
          idempotencyKey: storedKey,
        },
        select: { id: true, senderType: true, body: true, createdAt: true },
      })
      await tx.supportTicket.update({
        where: { id: found.id },
        data: {
          updatedAt: new Date(),
          ...replyStatus,
        },
      })
      return created
    })

    void recordActivity({
      actorId: input.actorId,
      action: 'SUPPORT_TICKET_REPLIED',
      request: input.request,
      metadata: { publicId: found.publicId, length: body.length },
    })

    return {
      ok: true as const,
      message: {
        id: message.id,
        senderType: message.senderType,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      } satisfies TicketMessage,
      duplicate: false,
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && storedKey) {
      const existing = await prisma.supportMessage.findFirst({
        where: { ticketId: found.id, idempotencyKey: storedKey },
        select: { id: true, senderType: true, body: true, createdAt: true },
      })
      if (existing) {
        return {
          ok: true as const,
          message: {
            id: existing.id,
            senderType: existing.senderType,
            body: existing.body,
            createdAt: existing.createdAt.toISOString(),
          } satisfies TicketMessage,
          duplicate: true,
        }
      }
    }
    throw error
  }
}

export async function updateStaffTicket(input: {
  actorId: string
  actorRole: 'ADMIN' | 'RISK_MANAGER' | 'SUPPORT'
  ref: string
  status?: SupportStatus
  priority?: SupportPriority
  assign?: { assignedToId: string | null }
  request: Request
}) {
  const found = await resolveTicket(input.ref)
  if (!found) return { error: 'Ticket not found.' as const, status: 404 }

  // An accepted order belongs to one agent. Only the assignee may change its
  // state; an admin may reassign it but still cannot edit someone else's order.
  const assignedToOther = found.assignedToId !== null && found.assignedToId !== input.actorId
  const wantsStateChange = Boolean(input.status || input.priority)
  if (assignedToOther && wantsStateChange) {
    return {
      error: 'This order is assigned to another agent. It is read-only for you.',
      status: 403,
    } as const
  }
  if (assignedToOther && input.assign && input.actorRole !== 'ADMIN') {
    return { error: 'Only an admin can reassign another agent’s order.' as const, status: 403 }
  }

  const data: Prisma.SupportTicketUncheckedUpdateManyInput = {}
  const audit: { action: string; metadata: Record<string, unknown> }[] = []

  if (input.status) {
    if (!canTransition(found.status, input.status)) {
      return {
        error: `Invalid status transition: ${found.status} → ${input.status}.` as const,
        status: 409,
      }
    }
    if (input.status !== found.status) {
      data.status = input.status
      if (input.status === 'RESOLVED') data.resolvedAt = new Date()
      if (input.status === 'CLOSED') {
        data.closedAt = new Date()
      }
      if (input.status === 'IN_PROGRESS') data.closedAt = null
      audit.push({
        action: 'SUPPORT_TICKET_STATUS_CHANGED',
        metadata: { publicId: found.publicId, from: found.status, to: input.status },
      })
    }
  }

  if (input.priority) {
    data.priority = input.priority
    audit.push({
      action: 'SUPPORT_TICKET_PRIORITY_CHANGED',
      metadata: { publicId: found.publicId, to: input.priority },
    })
  }

  if (input.assign) {
    const target = input.assign.assignedToId
    if (target) {
      const staff = await prisma.user.findUnique({ where: { id: target }, select: { id: true, role: true } })
      if (!staff || staff.role === 'TRADER') {
        return { error: 'Assignee must be a staff member.' as const, status: 400 }
      }
      // SUPPORT can only take tickets itself; ADMIN can assign anyone.
      if (input.actorRole !== 'ADMIN' && staff.id !== input.actorId) {
        return { error: 'Support staff can only assign tickets to themselves.' as const, status: 403 }
      }
    }
    data.assignedToId = target
    data.claimedAt = target ? new Date() : null
    // Releasing an order returns it to the available pool.
    if (!target && found.status === 'IN_PROGRESS' && !input.status) data.status = 'WAITING_FOR_STAFF'
    audit.push({
      action: 'SUPPORT_TICKET_ASSIGNED',
      metadata: { publicId: found.publicId, assignedToId: target },
    })
  }

  if (Object.keys(data).length === 0) {
    return { error: 'No supported fields were submitted.' as const, status: 400 }
  }

  data.updatedAt = new Date()

  // Optimistic concurrency: only apply when the status is still the one we read.
  // Two admins acting at the same time can therefore never apply conflicting
  // transitions; the loser gets a 409 and retries against fresh state.
  const applied = await prisma.supportTicket.updateMany({
    where: { id: found.id, status: found.status },
    data,
  })
  if (applied.count === 0) {
    return { error: 'Ticket changed while you were editing it. Refresh and retry.' as const, status: 409 }
  }

  const updated = await prisma.supportTicket.findUnique({ where: { id: found.id }, select: SUMMARY_SELECT })
  if (!updated) {
    // Deleted between the guarded update and this read.
    return { error: 'Ticket not found.' as const, status: 404 }
  }
  for (const entry of audit) {
    void recordActivity({
      actorId: input.actorId,
      action: entry.action,
      request: input.request,
      metadata: entry.metadata,
    })
  }

  return { ok: true as const, ticket: toSummary(updated) }
}

export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError
}

export { ValidationError }


