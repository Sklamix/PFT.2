import { Prisma } from '@prisma/client'
import { isInternalEmail } from '@/lib/analytics/internal-traffic'
import { prisma } from '@/lib/prisma'

/**
 * Checkout funnel report for the operations desk.
 *
 * Behaviour (anonymous browser sessions) and commerce (orders with an identity)
 * have no shared key. They are deliberately reported as two funnels: blending
 * them would invent a conversion rate the data cannot support.
 */

export type FunnelStage = {
  id: string
  label: string
  count: number
  /** Share of the previous stage, 0–100, one decimal. `null` when the previous stage is 0. */
  stepRate: number | null
  /** Share of the first stage, 0–100, one decimal. `null` when the first stage is 0. */
  overallRate: number | null
}

export type FunnelSource = 'analytics' | 'commerce'

export type FunnelCaveat = {
  id: string
  label: string
  detail: string
  severity: 'warning' | 'info'
}

export type FunnelReport = {
  generatedAt: string
  windowDays: number
  since: string
  behaviour: FunnelStage[]
  commerce: FunnelStage[]
  internal: { orders: number; paidOrders: number; revenue: number }
  external: { orders: number; paidOrders: number; revenue: number }
  orderStatus: { status: string; count: number; amount: number }[]
  caveats: FunnelCaveat[]
}

const DAY_MS = 86_400_000

/** Query-string values are untrusted; a bad value must never become an unbounded scan. */
export function clampWindowDays(input: unknown): number {
  const parsed = typeof input === 'string' || typeof input === 'number' ? Number(input) : Number.NaN
  if (!Number.isFinite(parsed)) return 30
  return Math.min(365, Math.max(1, Math.trunc(parsed)))
}

/** A zero denominator is unknown, not zero percent. */
export function rate(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null
  return Math.round((numerator / denominator) * 1000) / 10
}

type StageDefinition = { id: string; label: string; key: string }

const BEHAVIOUR_STAGES: StageDefinition[] = [
  { id: 'sessions', label: 'Visitors', key: 'sessions' },
  { id: 'pricing', label: 'Pricing viewed', key: 'pricing' },
  { id: 'calculator', label: 'Calculator → checkout', key: 'calculator' },
  { id: 'details', label: 'Checkout opened', key: 'details' },
  { id: 'submitting', label: 'Form submitted', key: 'submitting' },
  { id: 'refused', label: 'Refused or failed', key: 'refused' },
]

type OrderRow = {
  amount: Prisma.Decimal
  status: string
  paymentUrl: string | null
  invoiceEmailStatus: string | null
  user: { email: string }
}

type CommerceTotals = { orders: number; paidOrders: number; revenue: number; invoices: number }

function commerceTotals(rows: OrderRow[], externalOnly: boolean): CommerceTotals {
  let orders = 0
  let paidOrders = 0
  let invoices = 0
  let revenue = 0
  for (const row of rows) {
    const isExternal = !isInternalEmail(row.user.email)
    if (externalOnly !== isExternal) continue
    orders += 1
    if (row.paymentUrl) invoices += 1
    if (row.status === 'PAID') {
      paidOrders += 1
      // Display-only. This number is never fed into a ledger or a payout calculation.
      revenue += Number(row.amount)
    }
  }
  return { orders, paidOrders, revenue: Math.round(revenue * 100) / 100, invoices }
}

const STATUS_ORDER = ['PAID', 'PENDING', 'EXPIRED', 'CANCELLED', 'FAILED', 'REFUNDED']

export async function collectFunnel(windowDays: number): Promise<FunnelReport> {
  const days = clampWindowDays(windowDays)
  const sinceDate = new Date(Date.now() - days * DAY_MS)

  // One aggregate query: distinct sessions, not event rows. The two indexes on
  // AnalyticsEvent (name+createdAt and createdAt) cover every arm below.
  const behaviourRows = await prisma.$queryRaw<{ stage: string; sessions: number }[]>(Prisma.sql`
    SELECT 'sessions' AS stage, COUNT(DISTINCT "sessionId")::int AS sessions
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "sessionId" IS NOT NULL
    UNION ALL
    SELECT 'pricing', COUNT(DISTINCT "sessionId")::int
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "name" = 'pricing_section_view'
    UNION ALL
    SELECT 'calculator', COUNT(DISTINCT "sessionId")::int
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "name" = 'calculator_checkout_open'
    UNION ALL
    SELECT 'details', COUNT(DISTINCT "sessionId")::int
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "name" = 'checkout_step_view' AND "props"->>'step' = 'details'
    UNION ALL
    SELECT 'submitting', COUNT(DISTINCT "sessionId")::int
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "name" = 'checkout_step_view' AND "props"->>'step' = 'submitting'
    UNION ALL
    SELECT 'refused', COUNT(DISTINCT "sessionId")::int
      FROM "AnalyticsEvent"
     WHERE "createdAt" >= ${sinceDate} AND "name" = 'checkout_submit_failed'
  `)

  const counts = new Map(behaviourRows.map((row) => [row.stage, Number(row.sessions)]))
  const first = counts.get('sessions') ?? 0
  const behaviour: FunnelStage[] = BEHAVIOUR_STAGES.map((definition, index) => {
    const count = counts.get(definition.key) ?? 0
    const diagnostic = definition.id === 'refused'
    const previous = index === 0 ? count : counts.get(BEHAVIOUR_STAGES[index - 1].key) ?? 0
    return {
      id: definition.id,
      label: definition.label,
      count,
      // The refusal count is a diagnostic on the last step, not a funnel stage.
      stepRate: diagnostic ? null : rate(count, previous),
      overallRate: diagnostic ? null : rate(count, first),
    }
  })

  const intentRows = await prisma.$queryRaw<{ email: string; n: number }[]>(Prisma.sql`
    SELECT "email", COUNT(*)::int AS n
      FROM "CheckoutIntent"
     WHERE "createdAt" >= ${sinceDate}
     GROUP BY "email"
  `)
  let externalIntents = 0
  for (const row of intentRows) {
    if (!isInternalEmail(row.email)) externalIntents += Number(row.n)
  }

  const orderRows = await prisma.order.findMany({
    where: { createdAt: { gte: sinceDate } },
    select: {
      amount: true,
      status: true,
      paymentUrl: true,
      invoiceEmailStatus: true,
      user: { select: { email: true } },
    },
  })
  const rows = orderRows as OrderRow[]
  const internalTotals = commerceTotals(rows, false)
  const externalTotals = commerceTotals(rows, true)

  const histogram = new Map<string, { count: number; amount: number }>()
  for (const row of rows) {
    const status = String(row.status)
    const bucket = histogram.get(status) ?? { count: 0, amount: 0 }
    bucket.count += 1
    bucket.amount += Number(row.amount)
    histogram.set(status, bucket)
  }
  const orderStatus = STATUS_ORDER.filter((status) => histogram.has(status)).map((status) => {
    const bucket = histogram.get(status)!
    return { status, count: bucket.count, amount: Math.round(bucket.amount * 100) / 100 }
  })

  const skipped = rows.filter((row) => row.invoiceEmailStatus === 'SKIPPED').length
  const caveats: FunnelCaveat[] = []
  if (skipped > 0) {
    caveats.push({
      id: 'email-skipped',
      label: 'Invoices without an email',
      detail: `${skipped} ${skipped === 1 ? 'order was' : 'orders were'} issued without an invoice email (invoiceEmailStatus = SKIPPED). A buyer who did not see the confirmation may not know the invoice exists.`,
      severity: 'warning',
    })
  }
  caveats.push({
    id: 'network-minimum',
    label: 'Network minimum top-up',
    detail: 'Prices below the provider minimum are charged the minimum plus 5c (e.g. $9 → $9.93). Expected behaviour, not a pricing bug.',
    severity: 'info',
  })
  caveats.push({
    id: 'unavailable-tiers',
    label: 'Unavailable account tiers',
    detail: '50k / 100k / 200k are not purchasable, so their absence from the funnel is by design.',
    severity: 'info',
  })
  if (externalTotals.paidOrders === 0) {
    caveats.push({
      id: 'internal-share',
      label: 'No real customer has paid yet',
      detail: 'All paid orders in this window are internal. The funnel has not been exercised by a real customer yet.',
      severity: 'warning',
    })
  }

  const commerceCounts: [string, string, number][] = [
    ['intents', 'Checkout intents', externalIntents],
    ['orders', 'Orders created', externalTotals.orders],
    ['invoices', 'Invoice links issued', externalTotals.invoices],
    ['paid', 'Paid', externalTotals.paidOrders],
  ]
  const commerce: FunnelStage[] = commerceCounts.map(([id, label, count], index) => {
    const previous = index === 0 ? count : commerceCounts[index - 1][2]
    return { id, label, count, stepRate: rate(count, previous), overallRate: rate(count, commerceCounts[0][2]) }
  })

  return {
    generatedAt: new Date().toISOString(),
    windowDays: days,
    since: sinceDate.toISOString(),
    behaviour,
    commerce,
    internal: {
      orders: internalTotals.orders,
      paidOrders: internalTotals.paidOrders,
      revenue: internalTotals.revenue,
    },
    external: {
      orders: externalTotals.orders,
      paidOrders: externalTotals.paidOrders,
      revenue: externalTotals.revenue,
    },
    orderStatus,
    caveats,
  }
}
