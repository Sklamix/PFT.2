# Email card redesign — worker brief

**Status:** ready to implement
**Owner decision:** every transactional email must look like the reference cards in
`docs/email/cards/`, replacing the current plain shell.

---

## Part 0 — Context for someone who has never seen this repo

PFT (Professional Funded Trader) is a Next.js 16 App Router app: traders buy a
challenge, get a simulated funded account, trade it in a browser terminal, and
receive transactional email about all of it.

All email goes through one transport:

- `lib/email/resend.ts` — `sendEmail()`. Resend REST API, 8 s timeout, returns
  `{ status: 'SENT' | 'SKIPPED' | 'FAILED' }`, never throws for API errors. It
  refuses to send from the sandbox sender in production (fails closed).
- `lib/email/pft-email.ts` — `pftEmailShell({ tone, title, body, cta, footer })`,
  the shared HTML frame every email is supposed to use.
- Each message has its own module that builds `{ subject, html, text }` and calls
  `sendEmail` with an **idempotency key**. Those keys are the duplicate-send
  guard. They are not decorative — do not remove or reword them.

Today there are 27 distinct subjects. 23 of them use `pftEmailShell`. Four do not:

| File | What it does today |
|---|---|
| `app/api/auth/email-code/route.ts` | inline `<div>` on `#090D16`, no brand row |
| `lib/trader/email-codes.ts` | inline `<div>` on `#090D16`, no brand row |
| `lib/security/session-risk.ts` | `<div style="color:#111">` — **light** email, no brand |
| `lib/rules/risk-flags.ts` | `<div style="color:#111">` — **light** email, no brand |

So a security alert — the one email where trust matters most — currently looks
like it came from a different company. That is the single worst defect this task
fixes.

---

## Part 1 — What you are building

1. Extend `pftEmailShell` into the **card** layout shown in the references
   (icon medallion, brand row, title, body, outlined CTA, mono footer line).
2. Migrate **all 28 messages** below onto it. No email keeps its own hand-rolled
   markup afterwards.
3. Add **one new sender**: `Security settings updated` (card 08). It does not
   exist yet.
4. Ship the icon assets so they render in Gmail.

Non-goals are listed in Part 9. Read them before you "improve" anything.

---

## Part 2 — Assets already prepared

```
docs/email/cards/    28 reference cards, 1:1 crops, semantic filenames
docs/email/icons/    28 matching icon medallions, 128×128 PNG, transparent-ish dark tile
                     + 00-contact-sheet.png (visual index of all 28)
```

The card PNGs are **visual reference only**. Do not embed them in emails, do not
ship them as images. The email is rebuilt as HTML; the card is the target look.

The icons **are** shippable. Copy them to `public/email/icons/` and reference them
by absolute URL (`appUrl() + '/email/icons/<name>-icon.png'`). Gmail strips inline
`<svg>` and refuses `.svg` in `<img>`, so PNG is the only option that works.

> Every card in the folder has AI-garbled body text ("A nvv devicent...",
> "Leant Biece", "Your eccoueuseol.ilty setlings..."). **Do not OCR them.** Do not
> try to guess what they said. The correct copy is in Part 3 and it is final.

---

## Part 3 — Copy for every card (use verbatim)

`{placeholders}` are real values already available in the sender. Keep the exact
punctuation: the cards use a middle dot `·` with spaces around it, not a hyphen.

### 3.1 Security

| # | Card file | Subject | Title | Body | CTA | Footer line |
|---|---|---|---|---|---|---|
| 01 | `01-security-new-device.png` | `Security alert · Sign-in from a new device` | same as subject | A new device signed in to your PFT account. If this was you, no action is needed. | Review activity | `{country} · {ip} · {time} UTC` |
| 02 | `02-security-new-country.png` | `Security alert · Sign-in from a new country` | same | Your account was accessed from a country we have not seen before. If this was you, no action is needed. | Review activity | `{country} · {ip} · {time} UTC` |
| 03 | `03-security-concurrent-countries.png` | `Security alert · Concurrent sign-ins from different countries` | same | Two or more sign-ins from different countries were detected at the same time. | Review activity | `{country} · {ip} · {time} UTC` |
| 04 | `04-security-multiple-countries.png` | `Security alert · Sign-ins from three or more countries` | same | Your account was signed in from three or more countries within 24 hours. | Review activity | `{country} · {ip} · {time} UTC` |
| 05 | `05-security-vps-location.png` | `Security alert · Sign-in outside the declared VPS location` | same | A sign-in was detected outside the VPS location you declared. Declare a new location before you trade from it. | Review activity | `Declared {declaredVpsCountry} · seen {country}` |
| 08 | `08-security-settings-updated.png` | `Security settings updated` | `Security settings updated` | `{what}` was changed on your PFT account. If you did not make this change, reset your password immediately. | View settings | `{email} · {time} UTC` |

CTA target for 01–05 **and** 08: `${appUrl()}/dashboard/settings` — that is the
only security page that exists (`app/dashboard/settings/page.tsx`, with the
`SecurityPanel` form). There is no activity log, so do **not** invent an
`/activity` route and do not link to a 404.

### 3.2 Account, risk and policy

| # | Card file | Subject | Title | Body | CTA | Footer line |
|---|---|---|---|---|---|---|
| 06 | `06-account-review-opened.png` | `Account review opened` | same | We opened a risk review on your trading activity. New purchases and payout requests are paused while it runs. Trading is unaffected. | View review | `{violations} violation(s) · {accounts} account(s) · {date}` |
| 07 | `07-rules-update.png` | `Rules update · version {version}` | same | Our trading rules were updated. Review the changes before your next trade. | View changes | `Effective {effectiveDate} · {n} change(s)` |
| 09 | `09-news-risk-warning.png` | `News risk warning · {displayId}` | same | `{eventTitle}` is due at `{time} UTC` and you hold an open position on `{symbol}`. New positions are blocked during the ±5 minute window. | View position | `Account {displayId} · {symbol}` |
| 10 | `10-news-window-violation.png` | `News-window violation · {displayId}` | same | A position on `{symbol}` was opened inside the news window for `{eventTitle}`. Profit from that trade was annulled. | View details | `Account {displayId} · violation {n}` |
| 12 | `12-account-closed.png` | `Account closed · {displayId} · {label}` | `Account closed · {displayId}` | Your account was closed: `{reason}` | View details | `Account {displayId} · {date}` |
| 13 | `13-account-closed-inactivity.png` | `Account closed for inactivity · {displayId}` | `Account closed for inactivity` | Your account was closed after `{days}` days without a closed trade. | View details | `Account {displayId} · {date}` |
| 27 | `27-rule-violation-warning.png` | `Rule violation warning · {displayId} · {label}` | `Rule violation warning · {displayId}` | A `{label}` was recorded on this account. A further violation closes the account. | Review rules | `Account {displayId} · {date}` |
| 28 | `28-inactivity-warning.png` | `Inactivity warning · {displayId}` | same | No closed trades for `{days}` days. Accounts inactive for 90 days may be closed without a refund. | Open terminal | `Account {displayId} · {date}` |

### 3.3 Access and purchase

| # | Card file | Subject | Title | Body | CTA | Footer line |
|---|---|---|---|---|---|---|
| 14 | `14-code-registration.png` | `Your PFT account registration code` | same | Use this code to finish creating your PFT account. It expires in 10 minutes. | *(none — the code block is the action)* | `Requested for {email} · expires in 10 minutes` |
| 15 | `15-code-signin.png` | `Your PFT sign-in code` | same | Use this code to sign in to your PFT account. It expires in 10 minutes. | *(none)* | `Requested for {email} · expires in 10 minutes` |
| 16 | `16-code-verification.png` | `Your PFT verification code` | same | Use this code to confirm this request. It expires in 10 minutes. | *(none)* | `Requested for {email} · expires in 10 minutes` |
| 17 | `17-password-reset.png` | `Reset your PFT trader password` | same | Choose a new password for your PFT trader login. The link expires in one hour. | Reset password | `If you did not request this, ignore this email.` |
| 18 | `18-payment-pending.png` | `Complete your payment — {plan} ({orderId})` | `Complete your payment` | Your challenge order is created and waiting for payment. Finish it to activate your account. | `Pay {total} now` | `Order {orderId} · {plan}` |
| 19 | `19-account-ready.png` | `Your {plan} account is ready — {displayId}` | `Your {plan} account is ready` | Payment confirmed. Your account is live — login details and objectives are below. | Open terminal | `Account {displayId} · {plan}` |

The three code cards replace the CTA with a **code block**: 32 px mono, letter
spacing 8 px, colour = tone, centred, inside a 1 px tone-tinted box with 12 px
radius. It must be selectable text, never an image.

### 3.4 Terminal

| # | Card file | Subject | Title | Body | CTA | Footer line |
|---|---|---|---|---|---|---|
| 11 | `11-notifications-digest.png` | `Your PFT notifications` | same | You have `{n}` new notification(s) in your terminal. | Open notifications | `{n} item(s) · {date}` |
| 20 | `20-order-filled.png` | `Order filled · {displayId}` | `Order filled` | `{orderMessage}` | View position | `Account {displayId} · {time} UTC` |
| 21 | `21-take-profit-hit.png` | `Take profit hit · {symbol}` | same | Your position closed at take profit. `{pnl}` on `{lots}` lots. | View details | `Account {displayId} · {time} UTC` |
| 22 | `22-stop-loss-hit.png` | `Stop loss hit · {symbol}` | same | Your position closed at stop loss. `{pnl}` on `{lots}` lots. | View details | `Account {displayId} · {time} UTC` |
| 23 | `23-position-closed.png` | `Position closed · {symbol}` | same | Your position was closed. `{pnl}` on `{lots}` lots. | View details | `Account {displayId} · {time} UTC` |
| 24 | `24-position-liquidated.png` | `Position liquidated · {symbol}` | same | Your position was liquidated because equity reached the account limit. | View details | `Account {displayId} · {time} UTC` |
| 25 | `25-price-alert.png` | `Price alert · {symbol} {above\|below} {target}` | same | `{symbol}` is now `{actual}`, crossing the level you set. This is the only email for this alert. | Open terminal | `Alert {alertId} · {time} UTC` |
| 26 | `26-risk-rule-approaching.png` | `Risk rule approaching limit · {displayId}` | same | Your `{daily loss\|trailing drawdown}` rule is at `{pct}%` of its limit. `{buffer}` left. | Open terminal | `Account {displayId} · {date}` |

---

## Part 4 — Design spec

The card is **560 px wide** in the email (the reference is 416 px; keep the
absolute token values, they look correct at 560). Everything below is inline CSS.

```
┌──────────────────────────────────────────────┐
│  (orbit) PFT        PROFESSIONAL FUNDED TRADER│  brand row
│                                               │
│            (( 96 px icon ))                   │  medallion
│                                               │
│  Title · 22 px / 1.32 / 600 / #f8fafc         │
│  Body · 14 px / 1.6 / #94a3b8                 │
│                                               │
│  [ outlined CTA ]                             │
│                                               │
│  ── existing data rows (optional) ──          │  kept from today
│                                               │
│  legal paragraphs                             │  kept from today
│  Account PFT-10K-43870 · 28 Nov 2026, 21:04   │  mono footer
└──────────────────────────────────────────────┘
```

**Tokens**

| Token | Value |
|---|---|
| page background | `#05070d` |
| card background | `#0a0e17` |
| card border | `1px solid` tone at 22 % alpha |
| card radius | `20px` (Outlook will square it — accept) |
| card padding | `28px` |
| brand wordmark | `PFT`, 15 px, `letter-spacing:6px`, `#f8fafc` |
| eyebrow | `PROFESSIONAL FUNDED TRADER`, 9 px, uppercase, `letter-spacing:3px`, tone at 45 % |
| icon | 96×96 `<img>`, `border-radius:50%`, margin `22px 0 18px` |
| title | 22 px, line-height 1.32, weight 600, `#f8fafc` |
| body | 14 px, line-height 1.6, `#94a3b8`, margin-top `10px` |
| CTA | inline-block, `1px solid` tone, colour tone, radius `10px`, padding `12px 26px`, 13 px, weight 600, margin-top `22px` |
| data rows | reuse `emailRows()`, `border-top:1px solid #1f2937`, 20 px above |
| legal | 12 px, `#64748b`, `border-top:1px solid #1f2937`, 20 px above |
| footer line | 10 px mono, `#475569`, `letter-spacing:0.6px`, margin-top `20px` |

**Tones** — extend the existing `ACCENT` map in `lib/email/pft-email.ts`, do not
invent new colours elsewhere:

```ts
const ACCENT = {
  info:    '#38bdf8',
  success: '#34d399',
  pending: '#f5b942',
  error:   '#f87171',
  muted:   '#a78bfa',   // new — inactivity closure only
}
```

Per-card tone:

| Tone | Cards |
|---|---|
| `info` | 01 02 03 04 07 14 15 16 17 20 23 25 27 |
| `pending` | 05 08 09 18 24 28 |
| `success` | 06 11 19 21 26 |
| `error` | 10 12 22 |
| `muted` | 13 |

---

## Part 5 — Email-client constraints (this is where redesigns die)

1. **Inline styles only.** No `<style>` block — Gmail strips it in several
   clients and Android app mode ignores it.
2. **No flexbox, no grid.** Nested `<table role="presentation">` with explicit
   `cellpadding="0" cellspacing="0" border="0"`.
3. **No inline SVG.** Gmail removes it. Icons must be `<img>` pointing at a
   public PNG.
4. **Absolute URLs.** `src` must be `${appUrl()}/email/icons/...`. Relative paths
   break in Gmail (no base URL).
5. **No `box-shadow`.** Simulate the glow with a wrapper cell at
   `background:rgba(tone,0.05)` plus the 1 px border. Do not fake it with images.
6. **Width.** Outer table `width="100%"`, inner `width="560"` with
   `max-width:560px`. It must collapse cleanly at 320 px.
7. **Fonts.** `Arial, Helvetica, sans-serif`; mono `Menlo, Consolas, monospace`.
   No web fonts.
8. **Dark mode.** Add `<meta name="color-scheme" content="dark">` and
   `<meta name="supported-color-schemes" content="dark">`. Gmail's forced dark
   mode will still shift greys slightly — verify it stays readable, do not chase
   pixel equality.
9. **Plain text stays.** Every `sendEmail` call already passes `text`. Keep it in
   sync with the new copy; it is not optional.
10. **Alt text.** `alt=""` on the icon (decorative) so a blocked image does not
    leave a broken box with a filename.

---

## Part 6 — Code changes

### 6.1 `lib/email/pft-email.ts` — extend, do not fork

```ts
type ShellOptions = {
  tone?: PFTEmailTone
  icon: string          // 'security-new-device' → public/email/icons/<icon>-icon.png
  title: string
  body: string          // paragraphs, code block, whatever the card needs
  cta?: { label: string; url: string }
  /** Existing data table, rendered under the CTA. */
  rows?: [string, string][]
  /** Legal paragraphs. Rendered above the mono footer line. */
  legal?: string
  /** The single mono line at the bottom of the card. */
  meta: string
}
```

Keep `pftEmailShell` exported under the same name so the 26 current call sites do
not all break at once, but change its signature and fix every caller in the same
commit. `emailRows()` and `escapeHtml()` stay as they are.

`escapeHtml` must wrap **every** interpolated value — including `meta`, `icon`'s
alt text, and `cta.label`. `reason` in the breach email comes from admin input.

### 6.2 Migrate the four bypassers

| File | Change |
|---|---|
| `app/api/auth/email-code/route.ts` | replace the inline `<div>` with the shell, card 14/15, icon `code-registration` / `code-signin` |
| `lib/trader/email-codes.ts` | card 16, icon `code-verification` |
| `lib/security/session-risk.ts` | card 01–05 by signal, icon per signal; add the CTA that does not exist today |
| `lib/rules/risk-flags.ts` | card 06, icon `account-review-opened` |

### 6.3 New sender — `lib/email/security-settings.ts`

```ts
export type SecuritySettingsChange =
  | 'Password changed'
  // The union is here to grow. Email change and two-factor do not exist yet:
  // `app/api/settings/route.ts` returns `twoFactorSupported: false`, and no route
  // mutates `User.email`. Do not add them to the type until they are real.
  // Do not build the feature to justify the type.

export async function sendSecuritySettingsUpdated(input: {
  to: string
  name: string
  userId: string
  change: SecuritySettingsChange
  at: Date
}): Promise<EmailResult>
```

Subject `Security settings updated`, idempotency key
`security-settings-${userId}-${change}-${at.toISOString()}` — pass `userId`, not
the email, because the email is exactly the thing that can change.

There is exactly **one** call site today. Verify before wiring:

```bash
grep -rn "hashPassword" --include="*.ts" app/api
```

It resolves to `app/api/settings/password/route.ts` (POST, after the
`tokenVersion` bump inside the transaction). Send from there, after the
transaction commits, wrapped so a mail failure cannot fail the password change:

```ts
void sendSecuritySettingsUpdated({ ... }).catch(() => {})
```

That last line matters: a user who just changed their password must not see an
error because Resend was slow.

### 6.4 Icon assets

```
public/email/icons/security-new-device-icon.png
...one per card, 28 files, copied from docs/email/icons/
```

Do not run them through an optimiser that flattens the dark tile — the tile is
what makes the medallion sit on the card background.

---

## Part 7 — What must not change

These are load-bearing. Breaking one is worse than shipping the old design.

1. **Legal text.** `NO_ACQUIRED_RIGHT` (`lib/rules/version.ts`) appears in breach,
   soft-breach and rules emails. The appeal window, the reset discount and its
   expiry date, and "One reset per product every 30 days" must all survive. The
   card is a header; it is not a licence to shorten the contract.
2. **Data rows.** The credentials email carries login, MT5 login, server, starting
   balance, leverage, objectives and the standby account. The invoice carries the
   price breakdown. The trade emails carry entry/exit/P&L. None of it may be
   dropped for the sake of a tidy card.
3. **Idempotency keys.** Same strings, same uniqueness. `trade-close-${id}`,
   `price-alert-${alertId}`, `breach-${reference}`, `rule-proximity-…-${date}`,
   `checkout-invoice/${orderId}`, and the rest.
4. **Sender policy** in `lib/email/resend.ts`. `RESEND_FROM_EMAIL` stays required
   in production; the sandbox sender stays forbidden there. Do not add a fallback.
5. **The DEV Mailpit branch** and its fail-closed rules.
6. **Rate limits** in the code routes. A prettier email must not become a cheaper
   way to spam a stranger's inbox.
7. **`text` part** — every email keeps a plain-text body.

---

## Part 8 — Verification

Code level (all must pass):

```bash
npx tsc --noEmit
npx eslint lib/email app/api/auth lib/security lib/rules app/api/notifications
npm run build
```

Existing tests that touch email — run them, do not edit them to fit:

```
scripts/email-sender-policy.test.ts
scripts/email-transport.test.ts
scripts/webhook-ipn.test.ts
scripts/auth-rate-limit-route.test.ts
scripts/rule-proximity.test.ts
```

Visual level — build a preview harness, do not eyeball one email and call it done:

1. `scripts/email-preview.cjs`: import each builder, feed fixture data, write
   `.email-preview/<card>.html` for all 28.
2. Open each file at 560 px and 320 px width. Screenshot.
3. Check per card: correct icon, correct tone, title matches Part 3 exactly, CTA
   label matches, footer line uses a middle dot, no raw `{placeholder}` left, no
   `undefined`, no `NaN`.
4. Check the legal block still renders on cards 07, 12, 27.
5. Check the credentials email still shows all six access rows and all objectives.

Behaviour level:

6. Create a real `Security settings updated` event in a dev database (change a
   password), confirm the email renders and the row is written.
7. Create one price alert and let the worker evaluate it — the alert email must
   still be sent exactly once (`attempts` stays 1).

Acceptance for the task: **28 emails, one visual language, zero lost content.**

---

## Part 9 — Out of scope (do not touch)

- **Throttling and digesting.** `Order filled` + `Position closed` currently send
  two emails per round trip, and `News risk warning` sends one per open position
  per event. That is real noise and it is a known follow-up — but it is a
  product decision, not part of a redesign. Do not batch, do not add opt-outs.
- **New product emails.** Payout approved/rejected/paid and appeal decisions send
  nothing today. Adding them is a separate task with legal wording attached.
- **`Your PFT notifications`** — keep the design, but it stays a manual,
  user-triggered digest. Do not make it automatic, and do not wire it to a cron.
- **Mobile app, push notifications, in-app notification centre.**
- **Translating the copy.** English only, exactly as written in Part 3.
- **Rewriting `sendEmail`.** No retries, no queue, no provider abstraction.

---

## Part 10 — Commit and report

One commit, message shape:

```
feat(email): rebuild every transactional email on the card layout

Replaces the flat shell with the icon-medallion card used across all 28
messages, and migrates the four senders that had bypassed the shell entirely
(login codes, step-up codes, session risk alerts, risk-review notices) — two of
which were light emails with no branding at all.

Adds Security settings updated, the one message that was missing from the set.

Copy is taken verbatim from docs/email/email-card-redesign-worker-brief.md §3;
the reference PNGs were AI-generated with garbled text and were not OCR'd.
```

In the report, state explicitly:

- which of the 28 now render through the shell (should be all),
- whether `Security settings updated` is wired to real events, and to which,
- anything in Part 3 you could not honour, and why,
- screenshots of at least four cards: one `info`, one `pending`, one `success`,
  one `error`.
