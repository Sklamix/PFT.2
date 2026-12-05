# Worker prompt — persistent global navigation panel with product dropdown

**Status:** ready to hand to a worker agent
**Written:** 2026-12-05
**Repo:** `C:\Users\User\Documents\Типовий проєкт` (PFT, Next.js 16 App Router + Prisma 6 + Neon Postgres)
**Scope:** front-end only. No schema changes, no migration, no checkout/payment/provisioning changes.
**Screenshots:** the worker is expected to open both images before designing:

- `C:\Users\User\.workbuddy-ai\clipboard-images\clipboard-2026-12-05T15-10-49-763Z-73963716.jpg` — the highlighted (green) strip: a full-width bar pinned to the top with logo on the left, a row of links with a `Products ▾` trigger, and `Sign in` / `Buy Challenge` actions on the right.
- `C:\Users\User\.workbuddy-ai\clipboard-images\clipboard-2026-12-05T15-10-49-765Z-4a7f7bb7.png` — the `Products` dropdown open: a dark, generously rounded panel that overlays the hero, each row = line icon + bold title + muted one-line description; sections are separated by thin rules.

---

## 0. Ground rules

1. Read `CLAUDE.md` (especially §6) and `AGENTS.md` before touching a file. Next.js here has breaking changes; read the relevant guide under `node_modules/next/dist/docs/` before relying on training-data APIs.
2. Read this whole document first. It is self-contained — you do not have the conversation that produced it.
3. `@/` aliases, no `any`, no `as unknown as`. Comments explain **why**, not what. `'use client'` only where interactivity requires it.
4. **No database, no migration, no schema edit, no env changes.**
5. **Do not change checkout, payment, promo, rule or provisioning logic.**
6. **Do not deploy.** Commit and push to `main` is allowed. Running `vercel`, `wrangler`, any `db:migrate:*`, or changing `vercel.json` is **not** — the owner deploys.
7. If `tsx` / `esbuild` dies with `Error: The service was stopped: write EPIPE`, that is a sandbox fault, not your code. Fall back to `npx tsc <file> --outDir .tmp --module commonjs` plus plain-Node assertions and say in the report which tests you could not execute.
8. Reproduce the **PFT** visual language, not FundingPips' white bar: dark translucent surface, `border-white/10`, `bg-card/95`, `backdrop-blur-xl`, `rounded-2xl` on the dropdown, `rounded-full` on pills/buttons, `text-highlight` for NEW badges, uppercase `tracking-[0.16em]` micro-labels where appropriate.

---

## 1. Mission

Turn the existing sticky `SiteHeader` into a **single persistent navigation panel** that:

- stays pinned while the user scrolls on every public page (no layout shift, no jump);
- exposes a `Products` dropdown that overlays content, with grouped, icon-led entries and honest subtitles;
- reaches every major section of the site from one place — effectively a hyperlink hub;
- feels native to PFT's rounded, dark-glass design;
- works with keyboard, touch and screen readers.

This is an **extension of the current header**, not a second floating toolbar. Do not add another `position: fixed` element competing with the existing one.

---

## 2. Current state — exact files and lines

| File | What matters |
| --- | --- |
| `components/site-header.tsx:16-23` | `NAV_LINKS` — current six items (`Challenges`, `Evaluation Rules`, `Payouts`, `How it works`, `Terminal`, `Help`), `wide` flag for xl-only links. |
| `components/site-header.tsx:34` | `anchor(href)` — rewrites `#foo` to `/#foo` off the landing page. **Reuse this for every in-page link.** |
| `components/site-header.tsx:37-39` | `Payouts` hidden when no public proofs/certificates. Keep this gate. |
| `components/site-header.tsx:77-78` | Already `sticky top-0 z-50 ... bg-background/55 backdrop-blur-2xl`, `h-16 max-w-7xl`. Preserve the sticky behaviour. |
| `components/site-header.tsx:81-94` | Desktop `<nav aria-label="Primary">` — flat `<ul>` of anchors. This is where the `Products` trigger goes. |
| `components/site-header.tsx:96-129` | Actions: staggered `Start challenge` CTA, `Log in`, mobile burger. |
| `components/site-header.tsx:132-152` | Mobile nav sheet — must also expose the product list (see §5). |
| `components/site-header.tsx:154-168` | Floating mobile `$10k · $43 — Start` CTA. Keep it; do not let the new dropdown cover it. |
| `components/ui/dropdown-menu.tsx:251-268` | Existing Radix-based `DropdownMenu*` exports with portal support. **Use these**, do not hand-roll a popover. |
| `components/brand-logo.tsx` | Logo; not to be redesigned. |
| `lib/analytics/track.ts` | `trackEvent(name, props?)` — add events per §7. |
| `lib/stats/use-public-stats.ts` | Supplies `proofs` / `certificates` used by the existing Payouts gate. |
| `app/globals.css:587, 642` | `.home-button`, `.home-floating-cta` motion styles. Do not break them. |

`SiteHeader` is rendered in exactly four places — `app/page.tsx:22`, `app/help/page.tsx:49`, `app/rules/page.tsx:94`, `app/terminal/page.tsx:30` (the last with `actions={false} terminal`).

**Do not touch** `components/admin/admin-desk-frame.tsx` or `components/dashboard/top-bar.tsx` — they have their own navigation chrome.

---

## 3. Destinations that actually exist

Use only these. Do not invent routes and do not link to pages that 404.

| Screenshot label | Real destination | Notes |
| --- | --- | --- |
| `Products ▾` | dropdown, no href | Item links below. |
| `Labs`, `TV` | **omit** | No page exists. Do not create dead links or placeholder pages. |
| `Rewards` | `#payouts` | Closest real section: payout proofs, `components/payout-proofs.tsx:406,463`. Label it `Payouts` in our header. |
| `Trading Objectives` | `#rules` / `/rules` | `components/rules-section.tsx:47`, `app/rules/page.tsx`. Keep our label `Evaluation Rules`. |
| `FAQs` | `#faq` | `components/faq-section.tsx:53`. Add an explicit `FAQs` nav item; it does not exist in the header today. |
| `Sign in` | `/auth/login` | Keep the existing `Log in` label unless the owner asks otherwise. |
| `Buy Challenge` | `#challenges` | Reuse `sticky_cta_click` event and the existing staggered visibility logic. |
| `Terminal` | `/terminal` | Existing `wide: true` behaviour. |

Existing anchors: `#top` (`components/hero.tsx:194`), `#challenges` (`components/challenge-calculator.tsx:198`), `#how-it-works` (`components/how-it-works.tsx:35`), `#payouts`, `#rules`, `#faq`, `#terminal` (`components/terminal-teaser.tsx:17`).

---

## 4. Product dropdown — content rule

The screenshot lists FundingPips products (2 Step Flex/Pro/Standard/Lite, 1 Step Flex/Lite, Labs001, Zero, Free Trial). **Use its visual structure, not its catalogue.** PFT does not sell all of those and the panel must not claim features we do not have.

Populate the dropdown from `lib/challenges.ts` and current pricing (`lib/challenges.ts`, `ChallengePricing` seed):

| Group | Entry | Honest subtitle | Link |
| --- | --- | --- | --- |
| Evaluations | `1-Step Challenge` | from `lib/challenges.ts:40` label / rules | `#challenges` |
| Evaluations | `2-Step Evaluation` | from `lib/challenges.ts:48` label / rules | `#challenges` |
| Add-ons | `Frozen Backup` | only if currently offered; describe from `lib/challenges.ts` `FROZEN_BACKUP_POLICY` | `#challenges` |
| Explore | `Terminal` | preview before buying | `/terminal` |
| Explore | `Evaluation Rules` | drawdowns, consistency, payouts | `/rules` |
| Explore | `FAQs` | answers before purchase | `#faq` |

If a real product is missing from this table, read `lib/challenges.ts` and add it with its exact label. Do **not** copy the screenshot's `NEW` badges or claims like "Unlimited daily rewards" — those are another firm's offers.

Every dropdown item must be a real `<a>`/Next `Link` with a working `href` through `anchor()`. No `href="#"`, no `onClick={() => {}}` placeholders. Preselecting calculator options via query parameters is **out of scope** — all product entries land on `#challenges`.

---

## 5. Layout and interaction spec

### Desktop (≥ lg)

- One row, `h-16`, logo left, nav centre-right, actions right. Keep `max-w-7xl 2xl:max-w-[1600px]`.
- `Products` trigger is a `DropdownMenuTrigger` styled like the existing nav pills: `rounded-full px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em]`, with a chevron that rotates on open.
- `DropdownMenuContent`: `rounded-2xl border border-white/10 bg-card/95 p-2 text-foreground shadow-2xl backdrop-blur-xl`, `align="start"`, `sideOffset={10}`, `className="w-[min(22rem,calc(100vw-2rem))]"`. It must overlay the hero, never push content down.
- Each item: `flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-white/5`, a 16px line icon in `text-primary`, bold 13px title, muted 11px subtitle. Groups separated by `DropdownMenuSeparator` with a small uppercase group label (`EVALUATIONS`, `EXPLORE`).
- `Log in` and `Buy Challenge` keep their existing order and motion; the staggered CTA must still hide while the hero CTA is visible.

### Mobile (< lg)

- Keep the burger. Reuse `DropdownMenu` inside the existing mobile `<nav id="mobile-nav">`, or render a nested `<ul>` of the same groups — whichever keeps a single source of truth for the item list.
- The mobile panel must contain **every** product entry with the same subtitle. No horizontal scroll trap.
- Closing the menu on item click is mandatory (`setOpen(false)`).

### One source of truth

Define the item list as a typed constant (e.g. `PRODUCT_GROUPS`) beside `NAV_LINKS` and render desktop + mobile from it. Duplicating labels in two arrays is a rejection criterion.

---

## 6. Persistence and z-index

- The header stays `sticky top-0 z-50`. Scrolling must not move it and must not cause a 1px jitter at the top edge.
- The dropdown is portalled by Radix; verify it is **not** clipped by `HomeMotion` or `ScrollCraft` transforms. If it is, use `DropdownMenuPortal` from `components/ui/dropdown-menu.tsx`.
- `DropdownMenuContent` must sit above the header (`z-[60]` if needed) but **below** the mobile floating CTA (`z-[60]` today — resolve the tie deliberately and document the choice).
- No `position: fixed` second bar. The existing floating mobile CTA is the only exception.
- On `/terminal` (`actions={false}`), the nav still renders; verify the dropdown works there and does not collide with terminal chrome.

---

## 7. Analytics

Add exactly two new events through `trackEvent`, keeping existing `sticky_cta_click` untouched:

- `nav_products_open` — no props.
- `nav_product_click` — `{ label, href }` from the clicked entry.

Do not add page-view or scroll events; the analytics budget is already tight.

---

## 8. Accessibility

- Trigger: `aria-haspopup="menu"`, `aria-expanded` from Radix state.
- Keyboard: Tab to trigger, Enter/Space opens, arrow keys move, Escape closes, focus returns to trigger. Radix handles most of this — do not override it.
- Icons are `aria-hidden="true"`; each row has visible text.
- Touch targets ≥ 40px tall on mobile.
- `prefers-reduced-motion`: no chevron rotation or slide transitions.
- The `Payouts` conditional gate from `components/site-header.tsx:37-39` still applies on both desktop and mobile.

---

## 9. Tests and verification

Create `scripts/site-header-nav.test.ts` following the house style of `scripts/homepage-certificates.test.ts` (source assertions) and register it in `package.json` `test:unit`. It must assert:

1. `PRODUCT_GROUPS` is the only label list; desktop and mobile both iterate it.
2. Every `href` in the group table is one of the real destinations in §3; no `href="#"`.
3. `DropdownMenuPortal` is used (or a comment explains why it is not needed).
4. Header still has `sticky top-0 z-50`.
5. `nav_products_open` and `nav_product_click` are emitted.
6. `Payouts` gate still references `proofs.count` / `certificates.length`.

Then run:

- `npx tsc --noEmit` — must be clean.
- `npx eslint` on every touched file — zero new warnings.
- `npm run test:unit` — all suites still pass.

Do not run a browser/screenshot tool more than once; a single render check is enough if available.

---

## 10. Acceptance criteria

- [ ] Header remains pinned at all scroll positions on `/`, `/rules`, `/help`, `/terminal`.
- [ ] `Products` dropdown opens on click and hover-free (click only — no accidental open on pointer pass); closes on outside click and Escape.
- [ ] Dropdown overlays content without shifting layout.
- [ ] All entries lead to real destinations; no dead links, no invented products.
- [ ] Mobile menu exposes the same entries with subtitles and closes on selection.
- [ ] Visual language matches PFT: dark glass, rounded-2xl panel, rounded-full pills, primary accents.
- [ ] Existing `sticky_cta_click` stagger and floating mobile CTA still work.
- [ ] Keyboard and reduced-motion behaviour verified.
- [ ] Tests, typecheck and lint pass; commit pushed to `main`.

---

## 11. Out of scope

- Replacing admin/dashboard navigation.
- Adding new pages, routes, products or pricing.
- Query-param preselection of calculator options.
- Changes to checkout, payments, promo codes, analytics truthfulness rules or the funnel classifier.
- Deploying to Vercel — the owner deploys after review.

---

## 12. Report back

Return a concise report with: files changed, the exact `PRODUCT_GROUPS` you shipped, where the dropdown is portalled, how you verified the sticky/scroll behaviour, test results, any decision you made where this prompt was ambiguous, and the commit hash. If you could not run a check, say which one and why — do not claim it passed.
