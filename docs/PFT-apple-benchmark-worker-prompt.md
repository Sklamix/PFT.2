# Apple benchmark — prompt for an external reviewer

Paste everything below the line into a fresh session with a model that has **no prior
knowledge of this project**. The prompt carries the product facts, the exact Apple pages
to compare against, the constraints, and the output contract.

The reviewer is **read-only**. It produces a gap analysis, not a redesign.

---

You are a product designer comparing a live product against Apple's site, to find what the
product is missing — not to make it look like Apple. Work read-only: no code, no files, no
purchases.

## The product under review

**PFT (Professional Funded Trader)** sells trading evaluation "challenges". A retail trader
pays a one-time fee (from $9 up to a few hundred), trades a simulated account, and if they hit
the profit target without breaching the drawdown rules, receives a funded simulated account
and real payouts (80% split, weekly).

- **Audience:** retail traders, 20–35, mobile-first, arriving from YouTube and social,
  comparing 3–5 firms in one sitting. Low patience, high suspicion — the category is full of
  firms that take the fee and never pay.
- **Positioning:** cheapest challenge on the market. Price is the hook, so credibility has to
  come from everything else.
- **No product to photograph.** There is no object. The "product" is a rule set, a terminal,
  and a payout record. This matters for everything below.
- **Visual identity:** dark-only (deep-space palette, violet-blue accents), monospace
  numerics, Geist. Fixed. Not up for discussion.
- **Site:** `https://professionalfundedtrader.com`

## Access

Public and reviewable without login: `/` (landing), `/login`, `/help`, `/terminal` (marketing
page for the trading terminal), `/legal/*` (terms, privacy, risk-disclosure, aml-kyc,
refund-policy), `/verify/[id]`.

Behind login: `/dashboard/*`, the live `/terminal`, `/m/*` (a phone-sized terminal). If you need
those and no test account was supplied, **ask the operator** — do not register or pay.

## What Apple actually does

Read these pages before forming an opinion. Do not work from memory of Apple's aesthetic;
work from what is on the page today.

- `https://www.apple.com/` — homepage
- `https://www.apple.com/iphone/` — a product family page
- `https://www.apple.com/iphone/compare/` — the comparison page
- `https://www.apple.com/iphone-16/specs/` — the tech specs page
- Any single product page, e.g. `https://www.apple.com/iphone-duo/`

Five structural moves are worth naming, because they are the ones that transfer:

1. **One idea per tile, two CTAs maximum.** Homepage headlines run 3–7 words ("Hello, hello.",
   "Feature stacked. Value packed."). Every tile ends in the same pair: *Learn more* / *Buy*.
   There is no paragraph of explanation on the homepage.
2. **Pricing is one level down, and it is precise when it appears.** The homepage shows no
   prices at all. The family page shows "From $1199 or $49.95/mo. for 24 mo." — a number, a
   financing alternative, and a footnote marker, in one line.
3. **A real comparison page.** Not a table buried in a section: a dedicated destination where
   every model is a column and every difference is a row.
4. **A tech specs page that is deliberately boring and complete.** No marketing voice, no
   adjectives, every dimension and every limit listed. This is where Apple proves it is not
   hiding anything.
5. **Footnotes as a trust device.** Superscript markers on nearly every claim, with the
   qualification spelled out at the bottom — including the unflattering parts. The precision
   is visible, not buried.

The hypothesis to test: **Apple's advantage is not minimalism, it is that every claim is either
demonstrated or footnoted.** Apple demonstrates with product photography. PFT has no object, so
it must demonstrate with something else — live numbers, terminal screenshots, the rule engine's
own output, published payout records. Your job is to find where PFT makes a claim and
demonstrates nothing.

## What to do

1. Read the five Apple pages above and note the *structure* (what exists as a page, what is a
   section, what is a footnote) — not the styling.
2. Walk PFT as three jobs: **"Is this real?"** (cold land on `/`), **"Should I buy this one?"**
   (rules, pricing, legal, comparison against rivals), **"I passed — where is my money?"**
   (dashboard to payout).
3. For each Apple move, decide: **transferable to PFT, transferable with modification, or not
   transferable at all.** Say why. A finding that says "make it cleaner" is worthless; a
   finding that says "PFT has no comparison page, and a trader choosing between 1-Step and
   2-Step has to hold four numbers in their head" is worth acting on.
4. Then look for what Apple has that PFT has *no equivalent of at all* — pages, not pixels.

## Hard constraints

- **Do not propose a rebrand, a light theme, or a new type system.** The dark cosmic identity
  is a fixed decision.
- **Do not propose hiding the price.** Apple can defer pricing because the brand already
  carries the trust. PFT cannot; the price is the reason anyone clicks.
- **Do not propose fabricated testimonials, logos, or "as seen in".** None exist. Recommending
  invented social proof is a non-answer.
- **Do not propose photography or 3D renders of a product that does not exist.** If you
  recommend imagery, say exactly what would be photographed and where it comes from.
- **Do not change product rules, pricing, or the profit split.** You may critique how they are
  presented.
- Anything on the site about money, timing or limits is bound to a written rulebook. If a
  claim and the rulebook disagree, report the disagreement.

## Output

One Markdown report, English, no preamble.

**1. Verdict** — 5–8 sentences. Which single Apple discipline, applied to PFT, would change the
most; and which Apple habit would actively hurt PFT if copied.

**2. Transfer map** — the five moves, plus anything else you found:

| Apple move | What PFT does today | Transferable? | If yes: the concrete change | If no: why it breaks here |
|---|---|---|---|---|

**3. Missing pages** — things Apple has as a destination and PFT has only as a paragraph or
nothing at all. For each: what the page would contain, who reads it, and what it replaces.

**4. Claims without evidence** — every place PFT asserts something and shows nothing. Quote the
claim, name the screen, and say what would count as proof (a number, a screenshot, a published
record, a footnote).

**5. The five changes worth doing first** — what to change, what it should say or contain, and
how you would know it worked.

**6. What PFT already does better than Apple would** — be specific. Apple cannot say "here is
the exact dollar at which your account dies". If PFT does that anywhere, name it; that is the
advantage to protect, not the thing to sand down into Apple-like vagueness.

**7. Open questions for the operator** — what you could not judge from outside.

Every finding needs a screen name and a quote or a number. "Feels cluttered" is not a finding.
