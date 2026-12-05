import { prisma } from '@/lib/prisma'

/**
 * Per-order pipeline for the operations desk.
 *
 * The aggregate funnel answers "how many"; this answers "who stopped where".
 * Every order becomes one card, and the stage is derived from the order's own
 * timestamps rather than from analytics: an order is the only object that exists
 * from invoice to credentials, so it can carry the whole journey.
 */

export type PipelineStageId =
  | 'created'
  | 'invoice'
  | 'paid'
  | 'provisioned'
  | 'credentials'
  | 'lost'

export type PipelineCard = {
  id: string
  providerOrderId: string
  status: string
  stage: PipelineStageId
  stageLabel: string
  amount: number
  currency: string
  createdAt: string
  /** Hours since the last event on this order — how long it has been sitting. */
  stalledHours: number
  customer: {
    id: string
    name: string
    email: string
    registeredAt: string
    ordersCount: number
    riskFlagged: boolean
    abuseFlagged: boolean
  }
  product: {
    planSize: number | null
    evaluation: string | null
    drawdown: string | null
    frozenBackup: boolean
    country: string | null
    promo: string | null
    payCurrency: string | null
  }
  delivery: {
    paymentUrl: string | null
    invoiceEmail: string | null
    invoiceEmailError: string | null
    provisionedAt: string | null
    accountDisplayId: string | null
    credentialsEmail: string | null
    credentialsEmailError: string | null
  }
}

export type PipelineReport = {
  generatedAt: string
  windowDays: number
  cards: PipelineCard[]
  byStage: { stage: PipelineStageId; label: string; count: number }[]
}

export const STAGE_LABELS: Record<PipelineStageId, string> = {
  created: 'Order created',
  invoice: 'Invoice sent',
  paid: 'Paid',
  provisioned: 'Account provisioned',
  credentials: 'Credentials delivered',
  lost: 'Closed without payment',
}

export const STAGE_ORDER: PipelineStageId[] = ['created', 'invoice', 'paid', 'provisioned', 'credentials']

export function clampDays(input: unknown): number {
  const parsed = typeof input === 'string' || typeof input === 'number' ? Number(input) : Number.NaN
  if (!Number.isFinite(parsed)) return 30
  return Math.min(365, Math.max(1, Math.trunc(parsed)))
}

type StageInput = {
  status: string
  provisionedAt: Date | null
  credentialsEmailSentAt: Date | null
  invoiceEmailSentAt: Date | null
}

/** Pure so the rule can be tested without a database. */
export function deriveStage(order: StageInput): PipelineStageId {
  if (order.status === 'PAID') {
    if (!order.provisionedAt) return 'paid'
    if (!order.credentialsEmailSentAt) return 'provisioned'
    return 'credentials'
  }
  if (order.status === 'PENDING') {
    return order.invoiceEmailSentAt ? 'invoice' : 'created'
  }
  return 'lost'
}

function lastActivity(order: {
  updatedAt: Date
  provisionedAt: Date | null
  credentialsEmailSentAt: Date | null
  invoiceEmailSentAt: Date | null
  createdAt: Date
}): Date {
  return [order.updatedAt, order.provisionedAt, order.credentialsEmailSentAt, order.invoiceEmailSentAt, order.createdAt]
    .filter((value): value is Date => value instanceof Date)
    .reduce((latest, value) => (value.getTime() > latest.getTime() ? value : latest))
}

export async function collectPipeline(days: number): Promise<PipelineReport> {
  const since = new Date(Date.now() - days * 86_400_000)
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true,
      providerOrderId: true,
      status: true,
      amount: true,
      currency: true,
      createdAt: true,
      updatedAt: true,
      paymentUrl: true,
      invoiceEmailStatus: true,
      invoiceEmailSentAt: true,
      invoiceEmailError: true,
      provisionedAt: true,
      credentialsEmailStatus: true,
      credentialsEmailSentAt: true,
      credentialsEmailError: true,
      rawPayload: true,
      account: { select: { displayId: true } },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          riskFlaggedAt: true,
          abuseFlaggedAt: true,
          _count: { select: { orders: true } },
        },
      },
    },
  })

  const cards: PipelineCard[] = orders.map((order) => {
    const payload =
      order.rawPayload && typeof order.rawPayload === 'object' && !Array.isArray(order.rawPayload)
        ? (order.rawPayload as Record<string, unknown>)
        : {}
    const stage = deriveStage(order)
    const last = lastActivity(order)

    return {
      id: order.id,
      providerOrderId: order.providerOrderId,
      status: order.status,
      stage,
      stageLabel: STAGE_LABELS[stage],
      amount: Number(order.amount),
      currency: order.currency,
      createdAt: order.createdAt.toISOString(),
      stalledHours: Math.max(0, Math.round((Date.now() - last.getTime()) / 3_600_000)),
      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
        registeredAt: order.user.createdAt.toISOString(),
        ordersCount: order.user._count.orders,
        riskFlagged: Boolean(order.user.riskFlaggedAt),
        abuseFlagged: Boolean(order.user.abuseFlaggedAt),
      },
      product: {
        planSize: typeof payload.planSize === 'number' ? payload.planSize : null,
        evaluation: typeof payload.evaluationType === 'string' ? payload.evaluationType : null,
        drawdown: typeof payload.drawdownMode === 'string' ? payload.drawdownMode : null,
        frozenBackup: payload.hasFrozenBackup === true,
        country: typeof payload.country === 'string' ? payload.country : null,
        promo: typeof payload.promoCode === 'string' ? payload.promoCode : null,
        payCurrency: typeof payload.payCurrency === 'string' ? payload.payCurrency : null,
      },
      delivery: {
        paymentUrl: order.paymentUrl,
        invoiceEmail: order.invoiceEmailStatus,
        invoiceEmailError: order.invoiceEmailError,
        provisionedAt: order.provisionedAt?.toISOString() ?? null,
        accountDisplayId: order.account?.displayId ?? null,
        credentialsEmail: order.credentialsEmailStatus,
        credentialsEmailError: order.credentialsEmailError,
      },
    }
  })

  const byStage = STAGE_ORDER.map((stage) => ({
    stage,
    label: STAGE_LABELS[stage],
    count: cards.filter((card) => card.stage === stage).length,
  }))
  byStage.push({
    stage: 'lost',
    label: STAGE_LABELS.lost,
    count: cards.filter((card) => card.stage === 'lost').length,
  })

  return {
    generatedAt: new Date().toISOString(),
    windowDays: days,
    cards,
    byStage,
  }
}
