import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clampDays, deriveStage, STAGE_LABELS } from '../lib/admin/pipeline'

const root = join(import.meta.dirname, '..')
const read = (relative: string) => readFileSync(join(root, relative), 'utf8')

const order = (overrides: Partial<Parameters<typeof deriveStage>[0]> = {}) => ({
  status: 'PENDING',
  provisionedAt: null,
  credentialsEmailSentAt: null,
  invoiceEmailSentAt: null,
  ...overrides,
})

test('a card reports the furthest stage the order actually reached', () => {
  assert.equal(deriveStage(order()), 'created')
  assert.equal(deriveStage(order({ invoiceEmailSentAt: new Date() })), 'invoice')
  assert.equal(deriveStage(order({ status: 'PAID' })), 'paid')
  assert.equal(deriveStage(order({ status: 'PAID', provisionedAt: new Date() })), 'provisioned')
  assert.equal(
    deriveStage(order({ status: 'PAID', provisionedAt: new Date(), credentialsEmailSentAt: new Date() })),
    'credentials',
  )
  assert.equal(deriveStage(order({ status: 'EXPIRED' })), 'lost')
  assert.equal(deriveStage(order({ status: 'FAILED', invoiceEmailSentAt: new Date() })), 'lost')
})

test('the pipeline window cannot become an unbounded scan', () => {
  assert.equal(clampDays('oops'), 30)
  assert.equal(clampDays('0'), 1)
  assert.equal(clampDays('9999'), 365)
  assert.equal(clampDays('30'), 30)
  assert.equal(Object.values(STAGE_LABELS).length, 6)
})

test('guest checkout cannot claim an existing account', () => {
  const route = read('app/api/checkout/route.ts')
  const guard = route.indexOf('if (!traderSession)')
  assert.ok(guard > 0, 'a guest guard must exist')
  assert.ok(guard < route.indexOf('claimCheckoutIntent('), 'before any invoice is claimed')
  assert.match(route, /code: 'ACCOUNT_EXISTS'/)
  assert.match(route, /status: 409/)
  assert.match(route, /mode: 'insensitive'/)
  // A pending-invite row created by an earlier unpaid checkout is not a
  // registered account: blocking it would strand a returning buyer.
  assert.match(route, /select: \{ id: true, passwordHash: true \}/)
  assert.match(route, /existing\.passwordHash !== PENDING_INVITE_HASH/)
  assert.match(route, /const PENDING_INVITE_HASH = 'pending-invite'/)
  assert.match(route, /Forgot password on the sign-in page/)
  // The signed-in path must keep working: it already matched the session email.
  assert.match(route, /traderSession\.email\.toLowerCase\(\) !== traderEmail/)
})

test('the modal turns that error into a sign-in action', () => {
  const modal = read('components/checkout-modal.tsx')
  assert.match(modal, /data\.code === 'ACCOUNT_EXISTS'/)
  assert.match(modal, /href="\/auth\/login\?next=%2Fdashboard"/)
  assert.match(modal, /setAccountExists\(false\)/)
})

test('the desk has a dedicated Sales tab backed by its own API', () => {
  const desk = read('components/admin/admin-desk.tsx')
  assert.match(desk, /id: 'pipeline', label: 'Sales'/)
  assert.match(desk, /api\/admin\/pipeline\?days=/)
  const api = read('app/api/admin/pipeline/route.ts')
  assert.match(api, /requireAdmin\(\)/)
  assert.match(api, /clampDays/)
  const panel = read('components/admin/pipeline-panel.tsx')
  // Board is the default view: one column per step, compact order cards inside.
  assert.match(panel, /useState<'board' \| 'table'>\('board'\)/)
  assert.match(panel, /const COLUMNS: PipelineStageId\[\] = \[\.\.\.STAGE_ORDER, 'lost'\]/)
  assert.match(panel, /inColumn\.map\(\(card\) => <BoardCard key=\{card\.id\} card=\{card\} \/>\)/)
  assert.match(panel, /function BoardCard/)
  assert.match(panel, /card\.customer\.email/)
  // Wheel: vertical over a column, horizontal over the board itself.
  assert.match(panel, /board\.addEventListener\('wheel', onWheel, \{ passive: false \}\)/)
  assert.match(panel, /closest<HTMLElement>\('\[data-pipeline-column\]'\)/)
  assert.match(panel, /board\.scrollLeft \+= event\.deltaY/)
  assert.match(panel, /data-pipeline-column/)
  assert.match(panel, /flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain/, 'each column scrolls on its own')
  // Dedicated wheel/drag strip in the empty band above the columns.
  assert.match(panel, /function ScrollStrip/)
  assert.match(panel, /<ScrollStrip info=\{scrollInfo\} onScrollTo=\{scrollBoardTo\} onWheelDelta=\{scrollBoardBy\} \/>/)
  assert.match(panel, /strip\.addEventListener\('wheel', onWheel, \{ passive: false \}\)/)
  assert.match(panel, /onScrollTo\(ratio \* Math\.max\(0, info\.width - info\.client\)\)/)
  assert.match(panel, /new ResizeObserver\(update\)/)
  assert.match(panel, /<Board cards=\{cards\} byStage=\{report\.byStage\} boardRef=\{boardRef\} \/>/)
  // The table is kept as a secondary view, still stage-sorted.
  assert.match(panel, /function TableView/)
  assert.match(panel, /label="Step" column="stage"/)
  assert.match(panel, /useState<Sort>\(\{ key: 'stage', direction: 'asc' \}\)/)
  assert.match(panel, /STAGE_ORDER\.indexOf\(stage\)/)
  assert.match(panel, /step \{stageRank\(card\.stage\) \+ 1\}/)
  assert.match(panel, /b\.stalledHours - a\.stalledHours/, 'longest-stalled first inside a step')
})

test('the collector carries customer, product and delivery data', () => {
  const source = read('lib/admin/pipeline.ts')
  assert.match(source, /riskFlaggedAt: true/)
  assert.match(source, /abuseFlaggedAt: true/)
  assert.match(source, /_count: \{ select: \{ orders: true \} \}/)
  assert.match(source, /invoiceEmailError: true/)
  assert.match(source, /credentialsEmailError: true/)
  assert.match(source, /take: 200/)
})
