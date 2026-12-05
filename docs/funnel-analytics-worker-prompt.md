# Worker prompt — checkout funnel analytics for the operations desk

**Status:** ready to hand to a worker agent
**Written:** 2026-12-04
**Repo:** `C:\Users\User\Documents\Типовий проєкт` (PFT, Next.js 16 App Router + Prisma 6 + Neon Postgres)
**Scope:** read-only observability. No schema changes, no migration, no change to payment logic.

---

## 0. Ground rules for the worker

1. Read this whole document before touching a file. It is self-contained; you have no access to the conversation that produced it.
2. **Do not invent data.** Every number in §3 was read from the production database. If a query you write returns something different, say so in your final report instead of silently adjusting the copy.
3. **Do not create tables or migrations.** `AnalyticsEvent`, `Order` and `CheckoutIntent` already exist and are enough.
4. **Do not change checkout, payment, promo or provisioning behaviour.** The only permitted edit inside the checkout flow is one `trackEvent(...)` call on the failure path (§9).
5. **Do not deploy.** Commit and push to `main` is allowed; running `vercel`, `wrangler` or any `db:migrate:*` command is not. The owner deploys.
6. Match the existing house style: `@/` path aliases, no `any`, no `as unknown as`, comments that explain *why* rather than *what*, `'use client'` only where interactivity requires it.
7. If `tsx` / `esbuild` fails in your sandbox with `Error: The service was stopped: write EPIPE`, that is an environment fault, not your code. Fall back to `npx tsc <file> --outDir .tmp --module commonjs` plus plain-Node assertions, and state clearly in your report which tests you could not execute.

---

## 1. Mission

Build a **checkout funnel panel** in the admin operations desk (`/admin`) that answers one question honestly:

> Of the people who arrived, how many opened the calculator, opened checkout, submitted, got an invoice, and paid — and where exactly do they stop?

Two data sources exist and they **cannot be joined**:

| Source | Granularity | Identified by | What it proves |
| --- | --- | --- | --- |
| `AnalyticsEvent` | anonymous browser events | `sessionId` (per-tab, `sessionStorage`) | what visitors *did* on the site |
| `CheckoutIntent` + `Order` | commercial records | `email` / `userId` | what money was actually asked for |

There is no column linking an `AnalyticsEvent` to an `Order`. **Do not fake a join.** The panel must present two funnels side by side, each labelled with its own source and its own limitations. A single blended conversion percentage would be a lie and is explicitly out of scope.

---

## 2. Why this exists (the diagnostic that motivated it)

The owner asked "where do we lose buyers?" and the honest answer turned out to be: nowhere yet. Production has **28 orders and 27 of them are the owner's own test purchases**. The funnel is not leaking — it has barely been walked through. The panel therefore has two jobs:

1. Show the stage counts truthfully, **including the empty case**, without dressing zeros up as a conversion problem.
2. Separate **internal/test traffic from external traffic** so that the first real visitor is visible against a quiet background instead of being buried under 27 test orders.

A panel that reports "3.6% conversion" off one paid test order is worse than no panel at all. Design for the empty state first.

---

## 3. Verified production facts (2026-12-04)

Read from the **production** database (`PFT_PROD_DATABASE_URL`, host `ep-jolly-resonance-b4oprbt2`), not `.env.local` (which points at the dev branch `ep-curly-frog-b4m2x6hl`). Getting this wrong produced several false conclusions earlier; always confirm which database you are querying.

**Orders — 28 rows total**

| Status | Count | Note |
| --- | --- | --- |
| `EXPIRED` | 9 | invoice issued, never paid, link lapsed |
| `PENDING` | 9 | invoice issued, awaiting payment |
| `CANCELLED` | 9 | abandoned or superseded |
| `PAID` | **1** | **$43.00** |

- Invoice creation succeeded **28 / 28**: every row has a non-null `paymentUrl`. The NOWPayments integration is not the bottleneck.
- `invoiceEmailStatus = SKIPPED` on **6** orders, including the only `PAID` one — the mail transport was unconfigured at the time. Newer rows are `SENT`.
- **No genuine external lead has been recorded.** The $64.50, 10000 2-Step, `PENDING` order from `lucasbrenner717+788641@gmail.com` is a bot artefact: Google sign-in reports that mailbox does not exist. It is now classified as internal.
- 8 users, 4 `TradingAccount` rows.
- `ChallengePricing` holds 15 rows, **$9 – $159** (25k 1-Step $159, 2-Step5 $148, 2-Step3 $109).
- `ACCOUNT_TIERS` in `lib/challenges.ts` marks 50k / 100k / 200k as `isAvailable: false`, yet historical orders exist for 200k. The panel must not imply those tiers are purchasable.

**Known internal addresses** (the owner's own): `andripigij@gmail.com` (17 orders), `uatranslationformods@gmail.com` (4), `andripigijjk@gmail.com`, plus staff accounts `ops@pft.local` / `ops2@pft.local`.

**The $9 → $9.93 effect is real and intentional.** `resolveInvoiceAmount` in `lib/payments/nowpayments-invoice.ts` raises a below-minimum charge to the network minimum:

```ts
Math.ceil((min + 0.05) * 100) / 100
```

The UI discloses it as a top-up. Do not "fix" it; surface it as a caveat so nobody later reads $9.93 as a pricing bug.

**One more defect to report, not to fix:** the `AnalyticsEvent` model comment in `prisma/schema.prisma` claims "Rows are pruned by the trading cron once they are older than the retention window." Grep confirms **no pruning code exists** — `analyticsEvent` appears only in `app/api/events/route.ts`, `lib/analytics/*`, `prisma/sql/analytics-event.sql` and the migration executor. The table grows forever. Mention this in your final report; implementing retention is a separate task, out of scope here.

---

## 4. Non-goals

- No new analytics vendor, no cookies, no IP or user-agent capture. The existing pipeline is anonymous by construction and must stay that way.
- No user-level or session-level drill-down ("who was this visitor"). There is nothing to drill into.
- No attribution, UTM parsing, referrer tracking or cohort analysis.
- No realtime stream. The panel refreshes with the rest of the desk.
- No changes to `app/api/events/route.ts` validation or its always-204 failure rule.
- No A/B testing hooks.

---

## 5. Deliverable 1 — `lib/analytics/internal-traffic.ts`

A dependency-free module (no Prisma, no React) so the server, the client and the tests can all import it. This is the single source of truth for "is this our own traffic".

```ts
/**
 * Classification of operator/test traffic.
 *
 * Production carries more test purchases than real ones, so every funnel number
 * is reported twice: once as recorded, once with internal rows removed. The list
 * lives here, in one place, because a second copy will drift.
 */

/** Local parts that belong to the owner or to CI, matched exactly after normalisation. */
export const INTERNAL_LOCAL_PARTS: readonly string[] = [
  'andripigij',
  'andripigijjk',
  'uatranslationformods',
]

/** Whole domains that never belong to a customer. */
export const INTERNAL_DOMAINS: readonly string[] = ['pft.local', 'example.com', 'example.org', 'test.com']

export function isInternalEmail(email: string | null | undefined): boolean
```

Requirements for `isInternalEmail`:

- Return `false` for `null`, `undefined`, `''`, and anything without an `@`.
- Normalise with `trim().toLowerCase()`. Check the **full exact address first**, before stripping the `+tag` — a few confirmed bot mailboxes are only identifiable by their tag.
- Then strip a `+tag` suffix from the local part before comparing the rest.
- Match the local part **exactly** (`===`), never by substring. A future customer `andripigij.fan@gmail.com` must stay external; a substring rule would hide a real buyer.
- Match the domain exactly, or as a suffix on a subdomain (`mail.pft.local` counts, `notpft.local` does not).
- `lucasbrenner717+788641@gmail.com` **must** return `true` (fabricated mailbox). The untagged `lucasbrenner717@gmail.com` stays `false`. Add tests for both.

---

## 6. Deliverable 2 — `lib/ops/funnel.ts`

Modelled on `lib/ops/readiness.ts` (`collectReadiness(): Promise<ReadinessReport>`, 470 lines, same directory, same tone). Exports:

```ts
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
  behaviour: FunnelStage[]      // source: 'analytics'
  commerce: FunnelStage[]       // source: 'commerce'
  internal: { orders: number; paidOrders: number; revenue: number }
  external: { orders: number; paidOrders: number; revenue: number }
  orderStatus: { status: string; count: number; amount: number }[]
  caveats: FunnelCaveat[]
}

export function clampWindowDays(input: unknown): number   // default 30, clamp 1..365, NaN → 30
export function rate(numerator: number, denominator: number): number | null
export async function collectFunnel(windowDays: number): Promise<FunnelReport>
```

### 6.1 Behaviour funnel (source `AnalyticsEvent`)

Stages, in order. Each count is **distinct `sessionId`**, not event count — one visitor refreshing the calculator must not look like two.

| id | label | Query condition |
| --- | --- | --- |
| `sessions` | `Visitors` | any event in window, `sessionId IS NOT NULL` |
| `pricing` | `Pricing viewed` | `name = 'pricing_section_view'` |
| `calculator` | `Calculator → checkout` | `name = 'calculator_checkout_open'` |
| `details` | `Checkout opened` | `name = 'checkout_step_view' AND props->>'step' = 'details'` |
| `submitting` | `Form submitted` | `name = 'checkout_step_view' AND props->>'step' = 'submitting'` |
| `refused` | `Refused or failed` | `name = 'checkout_submit_failed'` (added in §9) |

`refused` is not a drop-off stage — it is a diagnostic attached to the last step. Render it visually distinct (amber, not part of the tapering bar) and compute no rate for it.

Use a single aggregate query rather than pulling rows into Node:

```ts
await prisma.$queryRaw<{ stage: string; sessions: number }[]>(Prisma.sql`
  SELECT 'sessions' AS stage, COUNT(DISTINCT "sessionId")::int AS sessions
    FROM "AnalyticsEvent"
   WHERE "createdAt" >= ${since} AND "sessionId" IS NOT NULL
  UNION ALL
  SELECT 'pricing', COUNT(DISTINCT "sessionId")::int
    FROM "AnalyticsEvent"
   WHERE "createdAt" >= ${since} AND "name" = 'pricing_section_view'
  UNION ALL
  -- … one arm per stage
`)
```

`COUNT(DISTINCT …)` already ignores `NULL`, so no extra guard is needed for rows written before `sessionId` existed. The index `AnalyticsEvent_name_createdAt_idx` covers every arm except the first, which uses `AnalyticsEvent_createdAt_idx`.

**Hard limitation to state in the panel copy:** `AnalyticsEvent` carries no email, so the behaviour funnel **cannot** be filtered to external traffic. It includes the operator's own browsing until real traffic exists. Say so in one line under the heading. Do not attempt a workaround by joining `sessionId` to anything — there is nothing to join it to.

### 6.2 Commerce funnel (source `CheckoutIntent` + `Order`)

| id | label | Query condition |
| --- | --- | --- |
| `intents` | `Checkout intents` | `CheckoutIntent.createdAt >= since` |
| `orders` | `Orders created` | `Order.createdAt >= since` |
| `invoices` | `Invoice links issued` | `Order.createdAt >= since AND paymentUrl IS NOT NULL` |
| `paid` | `Paid` | `Order.createdAt >= since AND status = 'PAID'` |

Counts are **rows**, not distinct people: one customer can open several intents. Label the stages "orders", not "customers".

Compute this funnel twice — once over all rows, once excluding `isInternalEmail(order.user.email)` (or `CheckoutIntent.email` for the intent stage) — and report both in `internal` / `external`. The stage arrays in the payload are the **external** funnel, because that is the one that matters commercially; the all-rows totals go in `internal` + `external` so the panel can show "27 of 28 orders are ours".

Revenue = `sum(Order.amount)` over `PAID` rows in the window, as a number (Prisma `Decimal` → `Number(...)`; state in a comment that this is display-only and must never feed a ledger).

`orderStatus` is the status histogram for the window with `count` and summed `amount`, ordered `PAID`, `PENDING`, `EXPIRED`, `CANCELLED`, `FAILED` — whatever `OrderStatus` actually contains; read the enum, do not guess.

### 6.3 Caveats the panel must show

Build them in `collectFunnel` so the copy lives next to the data:

1. **`email-skipped`** (warning, only when such rows exist in the window): `N orders were issued without an invoice email (invoiceEmailStatus = SKIPPED).` Explain that a buyer with no email may not know the invoice exists.
2. **`network-minimum`** (info): prices below the provider minimum are charged the minimum plus 5c (e.g. $9 → $9.93). Expected behaviour, not a pricing bug.
3. **`unavailable-tiers`** (info): 50k / 100k / 200k are not purchasable, so their absence from the funnel is by design.
4. **`internal-share`** (warning, only when external paid orders = 0): `All paid orders in this window are internal. The funnel has not been exercised by a real customer yet.`

Caveat 4 is the one that prevents the owner from misreading his own test purchases as demand.

---

## 7. Deliverable 3 — `app/api/admin/funnel/route.ts`

Copy the shape of `app/api/admin/readiness/route.ts` exactly — it is five lines of intent and it is the house pattern:

```ts
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/auth'
import { safeError } from '@/lib/admin/http'
import { clampWindowDays, collectFunnel } from '@/lib/ops/funnel'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error
  try {
    const days = clampWindowDays(new URL(request.url).searchParams.get('days'))
    return NextResponse.json(await collectFunnel(days))
  } catch (error) {
    return safeError(error)
  }
}
```

Constraints:

- `requireAdmin()` **before** any query — no data may be read for an unauthorised caller.
- Never echo a raw Prisma error. `safeError` is what keeps connection strings out of responses.
- The route lives under `/api/admin`, which Cloudflare Access already covers; do not add a second auth mechanism.
- No `no-store` header juggling needed: `dynamic = 'force-dynamic'` plus the desk's `fetch` already bypass the cache. Confirm by checking how `components/admin/admin-desk.tsx` calls `api<T>()`.

---

## 8. Deliverable 4 — `components/admin/funnel-panel.tsx`

`'use client'`. Model on `components/admin/readiness-panel.tsx`: same `<section className="rounded-lg border border-border bg-card p-4">` shell, same `<h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">` heading with a `lucide-react` icon (`Filter` or `TrendingDown`), same muted `text-xs` body, same `divide-y divide-border` list.

Requirements:

1. Export `FunnelSummary` as a local mirror of `FunnelReport` — the panel must **not** import Prisma types into the client bundle. `readiness-panel.tsx` sets this precedent with the comment "Mirrors the server-side readiness payload without importing Prisma types into the client bundle."
2. Props: `{ report: FunnelSummary | null }`. Return `null` when absent, exactly like `ReadinessPanel`.
3. Two labelled columns, `Behaviour (anonymous sessions)` and `Commerce (orders, external only)`, stacked on narrow screens (`grid gap-4 md:grid-cols-2`).
4. Each stage row: label, count, `stepRate` as a right-aligned percentage, and a thin horizontal bar whose width is `overallRate`. Bar colour must use semantic tokens (`bg-primary`, `bg-muted`), never a hardcoded hex.
5. `null` rates render as `—`, never as `0%`. A zero denominator is not a zero conversion.
6. A footer line with the internal/external split, e.g. `27 of 28 orders in this window are internal (owner test purchases).`
7. Render `caveats` as a compact list at the bottom, warning severity in `text-amber-500`, info in `text-muted-foreground`.
8. **Empty state**, when external paid orders = 0 and external orders = 0:
   > `No external traffic in this window. The funnel is not broken — it has not been exercised yet. Next step is traffic, not conversion tuning.`
   This sentence is the point of the whole panel. Keep it.
9. Window selector: three buttons `7 / 30 / 90 days` that call a `onWindowChange(days)` prop. Keep the state in `admin-desk.tsx` so a refresh preserves it.
10. No `useEffect` fetch inside the panel. The desk owns loading, as it does for every other panel.

Accessibility: percentage text is not decoration, so keep it as real text (not `aria-hidden`), and give each bar `role="presentation"` so screen readers read the number rather than an empty div.

---

## 9. Deliverable 5 — one new analytics event

`lib/analytics/events.ts` is the allowlist shared by the client helper and the ingest route; the route rejects anything not in it. Add exactly one entry:

```ts
'checkout_submit_failed',
```

Then add one call site in `components/checkout-modal.tsx`, inside `handleSubmit`, on the three failure paths that already exist there. Do not restructure the function; insert only.

| Path (existing code) | Props |
| --- | --- |
| `if (!response.ok \|\| !data.url)` | `{ status: response.status, reason: response.status === 403 ? 'residence' : response.status === 400 ? 'validation' : 'provider' }` |
| `202` + `status.error` (still preparing) | `{ status: 202, reason: 'pending' }` |
| `catch` (network) | `{ status: 0, reason: 'network' }` |

`reason` is a closed set of five strings — keep it closed. `props` is capped at 8 keys / 64 characters per string by `app/api/events/route.ts`; a free-text error message would be truncated and would leak server copy into analytics, so do not send `data.error`.

Do **not** add a success event. Success is already recorded as an `Order` row, and `trackEvent` is fire-and-forget by design — the redirect to the invoice URL would race it. The existing `checkout_step_view { step: 'submitting' }` stays where it is.

The `residence` reason matters: since the jurisdiction block landed, a US visitor is refused with a 403 before an invoice exists. Without this event those refusals are invisible — they look identical to "never submitted".

---

## 10. Deliverable 6 — wire it into the desk

`components/admin/admin-desk.tsx` (905 lines) loads every panel in one `Promise.allSettled` so that one failing panel cannot blank the desk. Five edits, all additive:

1. Import: `import { FunnelPanel, type FunnelSummary } from '@/components/admin/funnel-panel'` next to the existing `ReadinessPanel` import.
2. State: `const [funnel, setFunnel] = useState<FunnelSummary | null>(null)` next to `const [readiness, setReadiness] = useState<ReadinessSummary | null>(null)`.
3. Add an eleventh promise to the destructuring array and to the `Promise.allSettled([...])` list, in the same position:

   ```ts
   user.role === 'ADMIN' ? api<FunnelSummary>(`/api/admin/funnel?days=${funnelDays}`) : Promise.resolve(null),
   ```

   The array is destructured by position — appending at the end and updating both lists together is the only safe edit. Do not reorder existing entries.
4. `apply(funnelResult, 'funnel', setFunnel)` after `apply(abuseResult, 'abuse monitor', setAbuse)`.
5. Render `<FunnelPanel report={funnel} onWindowChange={setFunnelDays} />` immediately **after** `<ReadinessPanel report={readiness} />`, so the desk reads: readiness (what blocks launch) → funnel (what the launch is doing).

The failed-panel warning already names the section, so `'funnel'` is enough; no new error UI.

---

## 11. Deliverable 7 — tests

New file `scripts/funnel-analytics.test.ts`, DB-free, `node:test` + `node:assert/strict`, following the shape of `scripts/restricted-jurisdictions.test.ts` (read that file first; it uses `const root = join(import.meta.dirname, '..')` and asserts against source text where a runtime import would pull in Prisma).

Required cases:

1. `isInternalEmail` — the three owner addresses, a `+tag` variant, `ops2@pft.local`, `someone@example.com`, `dev@mail.pft.local` → all `true`.
2. `isInternalEmail('lucasbrenner717+788641@gmail.com')` → **`true`**. The mailbox does not exist, so the order is a bot artefact; `isInternalEmail('lucasbrenner717@gmail.com')` stays `false`.
3. `isInternalEmail` on `null`, `''`, `'no-at-sign'`, `'@pft.local'` → `false`, no throw.
4. Exact-local-part rule: `andripigij.fan@gmail.com` and `notandripigij@gmail.com` → `false`.
5. `rate(0, 0)` → `null`; `rate(5, 0)` → `null`; `rate(5, 5)` → `100`; `rate(1, 3)` → `33.3`.
6. `clampWindowDays` — `null`/`'abc'` → `30`, `'0'` → `1`, `'5000'` → `365`, `'7'` → `7`.
7. Source assertions on `lib/ops/funnel.ts`: contains `COUNT(DISTINCT "sessionId")`, filters on `"createdAt"`, and never selects `props` wholesale into the response.
8. Source assertions on `app/api/admin/funnel/route.ts`: imports `requireAdmin` and `safeError`, calls `requireAdmin()` before `collectFunnel`.
9. `lib/analytics/events.ts` contains `'checkout_submit_failed'`, and `components/checkout-modal.tsx` calls `trackEvent('checkout_submit_failed'` at least twice.
10. `components/admin/funnel-panel.tsx` contains the empty-state sentence and does not import from `@prisma/client`.

Register it:

```json
"test:funnel": "node scripts/run-db-free-tests.cjs --import tsx --test scripts/funnel-analytics.test.ts"
```

and insert `npm run test:funnel` into `test:unit` **immediately after** `npm run test:restricted-jurisdictions`.

---

## 12. Acceptance criteria

- [ ] `npx tsc --noEmit` passes with no new errors.
- [ ] `npm run lint` passes.
- [ ] `npm run test:funnel` passes, all cases above.
- [ ] `npm run test:unit` still passes end to end.
- [ ] `GET /api/admin/funnel` returns 401/403 JSON for an unauthenticated caller, and a well-formed `FunnelReport` for an admin.
- [ ] `?days=0` clamps to 1 and `?days=abc` to 30 — no 500, no unbounded scan.
- [ ] The panel renders the empty state on a database with zero external orders (the dev branch is exactly that: it has no production orders).
- [ ] No file under `prisma/` changed. `git diff --stat prisma/` is empty.
- [ ] `git diff` touches only: `lib/analytics/internal-traffic.ts` (new), `lib/analytics/events.ts`, `lib/ops/funnel.ts` (new), `app/api/admin/funnel/route.ts` (new), `components/admin/funnel-panel.tsx` (new), `components/admin/admin-desk.tsx`, `components/checkout-modal.tsx` (one event, three call sites), `scripts/funnel-analytics.test.ts` (new), `package.json`.

---

## 13. Verification commands

```bash
cd "C:/Users/User/Documents/Типовий проєкт"

npx tsc --noEmit
npm run lint
npm run test:funnel
npm run test:unit

# no schema drift
git diff --stat prisma/          # must print nothing

# which database is this? (dev vs prod trap)
node -e "require('dotenv').config({path:'.env.local'});console.log(process.env.DATABASE_URL?.match(/ep-[a-z0-9-]+/)?.[0])"
```

To inspect the numbers by hand against production (read-only; do not paste the connection string anywhere):

```sql
SELECT status, COUNT(*), SUM(amount) FROM "Order" GROUP BY status ORDER BY 2 DESC;
SELECT COUNT(*) FROM "Order" o JOIN "User" u ON u.id = o."userId" WHERE u.email ILIKE '%andripigij%' OR u.email LIKE '%@pft.local';
SELECT name, COUNT(*) FROM "AnalyticsEvent" GROUP BY name ORDER BY 2 DESC LIMIT 20;
SELECT COUNT(DISTINCT "sessionId") FROM "AnalyticsEvent" WHERE "createdAt" > now() - interval '30 days';
```

---

## 14. Final report the worker must produce

Keep it under 400 words and answer exactly this:

1. Which files were created and which modified, with a one-line reason each.
2. The output of `npm run test:funnel` (pass/fail counts) and whether `tsc`/`lint` were clean.
3. What `collectFunnel(30)` returned against **production** — the six behaviour counts, the four commerce counts, and the internal/external split. If you could not reach production, say so; do not substitute dev numbers.
4. Whether the empty state fired, and which caveats were present.
5. The `AnalyticsEvent` retention discrepancy from §3 — confirm or refute that no pruning code exists.
6. Anything in this prompt that turned out to be wrong about the codebase. Be blunt; the next worker will trust this document.
