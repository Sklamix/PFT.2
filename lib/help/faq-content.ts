/**
 * Public help-centre content.
 *
 * Every answer here is a plain-language restatement of `docs/PFT-rulebook-v1.md`
 * (v1.6). `section` records the rulebook clause the answer comes from so a reader
 * can check it and so a rule change has an obvious list of copy to update.
 *
 * Prices are deliberately not frozen in prose: the live table in
 * `lib/pricing/price-list.ts` is the source of truth, and the checkout price is
 * fixed at purchase.
 */

export type HelpTopicId =
  | 'getting-started'
  | 'evaluation-rules'
  | 'payouts'
  | 'accounts'
  | 'kyc'
  | 'platform'
  | 'billing'

export type HelpIconName =
  | 'rocket'
  | 'gauge'
  | 'wallet'
  | 'layers'
  | 'shield'
  | 'terminal'
  | 'receipt'

export type HelpTopic = {
  id: HelpTopicId
  label: string
  icon: HelpIconName
  blurb: string
}

export type HelpQuestion = {
  id: string
  topic: HelpTopicId
  question: string
  answer: string
  points?: string[]
  /** Rulebook clause the answer restates. */
  section?: number
  /** Extra terms the search should match. */
  keywords?: string
}

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: 'getting-started',
    label: 'Getting started',
    icon: 'rocket',
    blurb: 'What the evaluation is, which model to pick, and what happens after you pay.',
  },
  {
    id: 'evaluation-rules',
    label: 'Evaluation rules',
    icon: 'gauge',
    blurb: 'Targets, daily loss, drawdown, trading days, news windows and breaches.',
  },
  {
    id: 'payouts',
    label: 'Payouts',
    icon: 'wallet',
    blurb: 'Profit split, payout cycle, eligibility, amounts and methods.',
  },
  {
    id: 'accounts',
    label: 'Accounts & limits',
    icon: 'layers',
    blurb: 'How many accounts you may hold, aggregate allocation, sharing and inactivity.',
  },
  {
    id: 'kyc',
    label: 'KYC & compliance',
    icon: 'shield',
    blurb: 'When verification is required, which documents, and who may participate.',
  },
  {
    id: 'platform',
    label: 'Platform & terminal',
    icon: 'terminal',
    blurb: 'Where you trade, why orders get rejected, and how execution works.',
  },
  {
    id: 'billing',
    label: 'Billing & add-ons',
    icon: 'receipt',
    blurb: 'Evaluation fee, refunds, resets, backup accounts and static drawdown.',
  },
] as const

export const HELP_QUESTIONS: readonly HelpQuestion[] = [
  // ---------------------------------------------------------------- getting started
  {
    id: 'what-is-pft',
    topic: 'getting-started',
    question: 'What is PFT?',
    answer:
      'PFT runs simulated trading evaluations. You pay a one-time fee for an evaluation account, trade it against a published rulebook, and when you pass you receive a funded account. Performance rewards are paid from the simulated results of that funded account. PFT is not a broker: no real capital is allocated, no deposits are taken, and no investment advice is given.',
    section: 1,
    keywords: 'prop firm challenge evaluation funded broker simulation',
  },
  {
    id: 'one-step-vs-two-step',
    topic: 'getting-started',
    question: 'What is the difference between 1-Step and 2-Step?',
    answer:
      '1-Step is a single phase with a tighter drawdown and a shorter minimum: 10% target, 4% daily loss, 6% trailing drawdown, 3 trading days. 2-Step runs two phases: 8% then 5% target, a 3% or 5% daily loss you choose at purchase, 10% trailing drawdown, and 4 trading days per phase. Both have no time limit and both lead to the same funded account and 80% split.',
    section: 3,
    keywords: 'difference compare model phases',
  },
  {
    id: 'how-to-start',
    topic: 'getting-started',
    question: 'How do I start?',
    answer:
      'Pick a model and an account size, pay the evaluation fee, and your terminal credentials are issued as soon as the payment clears. From there you trade the evaluation in the PFT Web Terminal. There is no application, no interview and no deposit.',
    section: 3,
    keywords: 'sign up buy purchase begin credentials',
  },
  {
    id: 'account-sizes',
    topic: 'getting-started',
    question: 'Which account sizes are available, and what do they cost?',
    answer:
      'Evaluations run from $1,000 to $25,000 of simulated capital. Entry starts at $9. Each size is priced per model and per daily-loss option, and the price shown at checkout is the price fixed to your order — later price changes do not affect an evaluation you already bought. Larger sizes are released through a waitlist.',
    section: 3,
    keywords: 'price cost size 1000 25000 50000 cheap',
  },
  {
    id: 'how-long-to-pass',
    topic: 'getting-started',
    question: 'How long do I have to pass?',
    answer:
      'As long as you need. There is no time limit on either model, only a minimum number of trading days. Inactivity is a separate rule: 60 days without a closed trade triggers a warning, and 90 days may close the account.',
    section: 7,
    keywords: 'deadline time limit days hurry',
  },
  {
    id: 'what-can-i-trade',
    topic: 'getting-started',
    question: 'What can I trade?',
    answer:
      'Forex majors and crosses, metals (XAU/USD, XAG/USD, copper), indices (US500, US100, US30, US2000, GER40, UK100, FRA40, EU50, JPN225, HK50, AUS200, CN50) and BTC/USD. The exact live list sits in the terminal; an instrument can be restricted temporarily for volatility or liquidity.',
    section: 12,
    keywords: 'instruments symbols pairs markets available',
  },
  {
    id: 'leverage',
    topic: 'getting-started',
    question: 'What leverage do I get?',
    answer:
      'Forex 1:100, indices 1:30, metals 1:30, crypto 1:2 — the same on evaluation and funded accounts. Leverage on new positions can be reduced temporarily during extreme volatility.',
    section: 12,
    keywords: 'leverage margin ratio 1:100 1:30',
  },
  {
    id: 'review-time',
    topic: 'getting-started',
    question: 'What happens after I hit the target?',
    answer:
      'Once the target is reached on closed profit, the minimum trading days are met, no positions are open and KYC is approved, the account moves forward on the server. New orders are blocked at that point — only closing is allowed. Review usually takes 1–2 business days, and a rule violation found during review can cancel the pass.',
    section: 4,
    keywords: 'passing review approval next phase',
  },

  // ---------------------------------------------------------------- evaluation rules
  {
    id: 'profit-target',
    topic: 'evaluation-rules',
    question: 'How is the profit target calculated?',
    answer:
      'From the starting balance of the account, and only on closed profit. Floating profit does not count toward the target until the position is closed.',
    section: 4,
    keywords: 'target percentage 10 8 5 profit',
  },
  {
    id: 'daily-loss',
    topic: 'evaluation-rules',
    question: 'How is daily loss calculated?',
    answer:
      'At 00:00 CE(S)T the platform stores both your balance and your equity and uses the higher of the two as the day’s starting value. The daily limit is subtracted from that value, and equity may not touch the result for the rest of the day. Floating loss, commissions and swaps all count. Even a brief touch of the floor is a breach, and closing the day in profit afterwards does not undo it.',
    section: 5,
    keywords: 'daily loss limit reset midnight CET 4% 3% 5%',
  },
  {
    id: 'max-drawdown',
    topic: 'evaluation-rules',
    question: 'How is max drawdown calculated?',
    answer:
      'The default is trailing drawdown: the floor sits a fixed dollar amount below your highest equity, where that amount equals 6% (1-Step) or 10% (2-Step) of the starting balance. It is a fixed sum, not a percentage of the current peak, and the floor only moves up — never down. Touching it is a hard breach.',
    section: 6,
    keywords: 'drawdown trailing max loss floor high water mark',
  },
  {
    id: 'static-drawdown',
    topic: 'evaluation-rules',
    question: 'What is static drawdown?',
    answer:
      'An optional add-on that fixes the floor at 6% (1-Step) or 10% (2-Step) below the starting balance instead of trailing your peak. The floor then never moves with profit or with a payout. It costs 15% of the evaluation fee and is applied to the account, not to a single phase.',
    section: 6,
    keywords: 'static fixed drawdown add-on',
  },
  {
    id: 'trading-days',
    topic: 'evaluation-rules',
    question: 'How many trading days do I need?',
    answer:
      '1-Step needs 3. 2-Step needs 4 in Phase 1 and 4 in Phase 2. A trading day is a day on which you opened at least one position, and each day counts once. Opening on one day and closing on another counts for the day you opened.',
    section: 7,
    keywords: 'minimum days 3 4 requirement',
  },
  {
    id: 'news-trading',
    topic: 'evaluation-rules',
    question: 'Can I trade news?',
    answer:
      'On evaluation, yes — without restriction. On a funded account you may not open or increase a position from 5 minutes before to 5 minutes after a high-impact event on the PFT economic calendar. Closing or reducing is always allowed. A position opened at least 60 minutes before the event and held through it is not a breach: you simply receive an email warning naming the account.',
    section: 9,
    keywords: 'news blackout window NFP CPI FOMC high impact',
  },
  {
    id: 'news-penalty',
    topic: 'evaluation-rules',
    question: 'What happens if I break the news window?',
    answer:
      'First confirmed violation on a funded account: an email warning naming that account and the profit from that specific trade is removed. Second violation on the same account: that account is closed and its unpaid profit is annulled. Your other accounts are not affected.',
    section: 19,
    keywords: 'news penalty violation warning second',
  },
  {
    id: 'overnight-holding',
    topic: 'evaluation-rules',
    question: 'Can I hold a position overnight or over the weekend?',
    answer:
      'Yes, during the week. There is no daily cutoff and no close-only window, so a position may stay open overnight or for several days. The only automatic close is at the weekend: open positions are closed at the Friday market close (22:00 Europe/London). That close removes no profit, sends no warning and does not affect the account status.',
    section: 10,
    keywords: 'overnight weekend swing holding close allowed',
  },
  {
    id: 'overnight-penalty',
    topic: 'evaluation-rules',
    question: 'Is there a penalty for holding overnight?',
    answer:
      'No. Holding overnight during the week is allowed and carries no warning, no profit annulment and no breach. The weekend close is a neutral operational step: the platform simply closes the position so nothing is carried over a closed market.',
    section: 10,
    keywords: 'overnight penalty auto close cutoff allowed',
  },
  {
    id: 'consistency',
    topic: 'evaluation-rules',
    question: 'What is the consistency rule?',
    answer:
      'It applies to payouts only. Your best trading day may not account for more than 50% of the total closed profit in the payout cycle. It is a soft rule: it never closes an account, it only delays the payout until the cycle profit grows enough to bring that share down. Consistency is measured by trade open date, and partial closes are aggregated back to the original trade.',
    section: 11,
    keywords: 'consistency 50% best day payout delay',
  },
  {
    id: 'profitable-day',
    topic: 'evaluation-rules',
    question: 'What counts as a profitable day?',
    answer:
      'A day on which your closed net profit is at least 0.1% of the account’s starting size. The day is the one the trades close on, server time, and winners and losers on that day are summed. Payouts need 3 of them per cycle.',
    section: 17,
    keywords: 'profitable day 0.1 percent closed profit',
  },
  {
    id: 'breach',
    topic: 'evaluation-rules',
    question: 'What happens if I breach a limit?',
    answer:
      'The account closes, open positions are liquidated, any unpaid profit on that account is annulled and the evaluation fee is not returned. A reset at 20% off is offered for 2 calendar days after a daily-loss or drawdown breach, limited to one per product every 30 days. Fraud, account sharing, prohibited strategies or a second news violation are not eligible for a reset.',
    section: 19,
    keywords: 'breach fail blown account close violation',
  },

  // ---------------------------------------------------------------- payouts
  {
    id: 'profit-split',
    topic: 'payouts',
    question: 'What is the profit split?',
    answer:
      '80% to you, 20% to PFT. Promotional offers can carry a different split, and that split is fixed to the order at purchase. Unless a specific promotion is shown, 80/20 applies.',
    section: 17,
    keywords: 'split 80 20 share reward',
  },
  {
    id: 'first-payout',
    topic: 'payouts',
    question: 'When can I request my first payout?',
    answer:
      'No earlier than 7 calendar days after your first executed trade on the funded account. After that, once every 7 calendar days. There is no on-demand payout and no paid acceleration.',
    section: 17,
    keywords: 'first payout when 7 days weekly cycle',
  },
  {
    id: 'payout-conditions',
    topic: 'payouts',
    question: 'What conditions must be met for a payout?',
    answer: 'All of these at the same time:',
    points: [
      'KYC approved and still active.',
      'No open positions and no pending orders.',
      'At least 3 profitable days in the cycle, each at 0.1% of the starting balance.',
      'Consistency at or below 50%.',
      'No active hard breach and no unresolved soft breach.',
      'No other payout already pending on the account.',
      'No open compliance or news review.',
      'Payout details belong to the verified person.',
    ],
    section: 17,
    keywords: 'eligibility requirements conditions withdraw',
  },
  {
    id: 'payout-minimum',
    topic: 'payouts',
    question: 'What is the minimum payout, and is there a maximum?',
    answer:
      'The minimum is the greater of $25 or 1% of your balance — $100 on a $10,000 account, $250 on a $25,000 account. There is no maximum; the only ceiling is the profit share actually available.',
    section: 17,
    keywords: 'minimum maximum amount limit 25 1%',
  },
  {
    id: 'payout-timing',
    topic: 'payouts',
    question: 'How long does a payout take?',
    answer:
      '1–3 business days after approval. A payout can be held for review for up to 3 business days where there is a news or compliance flag, abnormal profit or a suspected execution error. Network and bank fees may be deducted.',
    section: 17,
    keywords: 'how long payout processing speed days',
  },
  {
    id: 'payout-methods',
    topic: 'payouts',
    question: 'Which payout methods do you support?',
    answer:
      'USDT and USDC, bank wire, and other methods as they become available. Payouts are never sent to a third party or to a wallet that does not belong to the verified account holder.',
    section: 17,
    keywords: 'crypto USDT bank wire method withdraw',
  },
  {
    id: 'payout-drawdown',
    topic: 'payouts',
    question: 'Does a payout reset my drawdown?',
    answer:
      'No. A payout does not lower the floor, does not reset the high-water mark and does not create a fresh risk budget. Drawdown is measured on payout-adjusted equity: current equity plus cumulative withdrawn profit.',
    section: 6,
    keywords: 'payout reset drawdown floor hwm',
  },
  {
    id: 'payout-hold',
    topic: 'payouts',
    question: 'Why was my payout delayed?',
    answer:
      'The usual reasons are a consistency share above 50%, fewer than 3 profitable days, positions open at the request, an incomplete KYC file, or a compliance flag on the account. These are soft conditions: the account stays open and the payout is released once the condition is fixed.',
    section: 20,
    keywords: 'payout held delayed pending review reason',
  },
  {
    id: 'payout-review',
    topic: 'payouts',
    question: 'What can PFT review before paying out?',
    answer:
      'Trade history and whether the style matches the account, IP and device records, KYC status, the source of funds for the fee, and related accounts. You are expected to answer a request within a reasonable time; not answering can block the payout.',
    section: 20,
    keywords: 'review audit investigation check',
  },

  // ---------------------------------------------------------------- accounts
  {
    id: 'account-count',
    topic: 'accounts',
    question: 'How many accounts can I hold?',
    answer:
      'Up to 3 active accounts at once, with up to $200,000 of aggregate simulated allocation. Active, funded, activated backup and reset accounts all count. A frozen backup does not count until it is activated.',
    section: 16,
    keywords: 'how many accounts limit 3 200k allocation',
  },
  {
    id: 'account-sharing',
    topic: 'accounts',
    question: 'Can I share or sell my account?',
    answer:
      'No. Sharing a login, managing an account for someone else, selling access, or using shared devices to hide different owners is prohibited and results in closure with the profit annulled.',
    section: 14,
    keywords: 'share sell transfer someone else login',
  },
  {
    id: 'vpn-vps',
    topic: 'accounts',
    question: 'Can I use a VPN or a VPS?',
    answer:
      'Yes, for access, as long as the region is stable and consistent with your KYC country, you do not appear in several countries at once, and access is not shared. One active trading session per account. Logins from several countries, frequent device changes or a VPN that contradicts your KYC country trigger a review.',
    section: 15,
    keywords: 'vpn vps ip location country security',
  },
  {
    id: 'copy-trading',
    topic: 'accounts',
    question: 'Is copy trading allowed?',
    answer:
      'Yes. Signals and third-party copiers are permitted and you carry full responsibility for every copied trade — they count toward daily loss, drawdown, consistency and the news windows. What is not allowed is copying that creates opposite net exposure between accounts in the same risk group, or copying to work around the 3-account / $200,000 limit.',
    section: 14,
    keywords: 'copy trading signals copier ea automation',
  },
  {
    id: 'prohibited',
    topic: 'accounts',
    question: 'Which strategies are prohibited?',
    answer:
      'Latency arbitrage, trading on stale or wrong quotes, feed or platform manipulation, “risk-free” arbitrage between accounts, exploitation of execution errors, HFT built on a technical advantage rather than market logic, and pass-your-challenge services. Martingale and grid are not banned in themselves — they simply live inside the daily and maximum drawdown.',
    section: 14,
    keywords: 'prohibited banned martingale grid hedging arb',
  },
  {
    id: 'hedging',
    topic: 'accounts',
    question: 'Is hedging allowed?',
    answer:
      'Within one account, yes — the terminal runs in hedging mode. Between accounts, no: opening opposite positions on different accounts to neutralise risk or dodge a limit is cross-account hedging and closes the accounts involved, with the profit from the offsetting trades annulled.',
    section: 14,
    keywords: 'hedge opposite positions accounts net exposure',
  },
  {
    id: 'inactivity',
    topic: 'accounts',
    question: 'What happens if I stop trading?',
    answer:
      '60 calendar days without a closed trade triggers an email warning. 90 days without trading can close the account without a refund. An open position is not activity if no trade has been closed.',
    section: 8,
    keywords: 'inactive inactivity dormant close 60 90',
  },

  // ---------------------------------------------------------------- kyc
  {
    id: 'kyc-when',
    topic: 'kyc',
    question: 'When do I need to complete KYC?',
    answer:
      'After you pass and before funded credentials are issued. KYC must also stay active for any payout. You trade the evaluation first — there is no verification step at signup.',
    section: 21,
    keywords: 'kyc verification identity when required pass',
  },
  {
    id: 'kyc-documents',
    topic: 'kyc',
    question: 'Which documents do I need?',
    answer:
      'A government-issued ID, a selfie or liveness check, and proof of address if it is requested — dated within the last 90 days. Documents are checked through our verification provider.',
    section: 21,
    keywords: 'documents passport id selfie proof of address poa',
  },
  {
    id: 'kyc-trade-without',
    topic: 'kyc',
    question: 'Can I trade without KYC?',
    answer:
      'Yes, for the whole evaluation. Verification is only required to be issued a funded account and to withdraw.',
    section: 2,
    keywords: 'without kyc trade evaluation no verification',
  },
  {
    id: 'kyc-profiles',
    topic: 'kyc',
    question: 'Can I have more than one profile?',
    answer:
      'No. One verified person means one KYC profile. Opening accounts on someone else’s documents, or using a second identity to work around an allocation limit, closes every account involved.',
    section: 2,
    keywords: 'two profiles duplicate identity second account',
  },
  {
    id: 'countries',
    topic: 'kyc',
    question: 'Which countries can join?',
    answer:
      'Most countries can. We do not serve residents of the United States or of sanctioned jurisdictions. The country you declare is checked when you complete your profile and again before a purchase is accepted, and the full list sits in section 2 of the Terms of Service and in the AML / KYC policy.',
    section: 2,
    keywords: 'countries eligible restricted sanctioned region',
  },
  {
    id: 'taxes',
    topic: 'kyc',
    question: 'Who pays tax on my rewards?',
    answer:
      'You do. Rewards are paid gross and you are responsible for declaring and paying tax in your own jurisdiction. PFT does not provide tax advice.',
    section: 2,
    keywords: 'tax taxes declaration income',
  },

  // ---------------------------------------------------------------- platform
  {
    id: 'where-trade',
    topic: 'platform',
    question: 'Where do I trade?',
    answer:
      'In the PFT Web Terminal, in the browser, with the same credentials you use for the dashboard. Your dashboard shows balance, equity, open exposure and your progress against the limits.',
    section: 13,
    keywords: 'platform terminal mt4 mt5 software download',
  },
  {
    id: 'order-rejected',
    topic: 'platform',
    question: 'Why was my order rejected?',
    answer:
      'Common causes: no fresh quote, an index market is closed, a position or volume limit is exceeded, a risk guard is active, the profit target has already been reached, or a funded news window is open. Only closing is possible in the target-lock and news windows.',
    section: 13,
    keywords: 'order rejected failed error cannot open',
  },
  {
    id: 'slippage',
    topic: 'platform',
    question: 'Do you compensate slippage or rejected orders?',
    answer:
      'No. Market orders fill at the best available price, and stops are not guaranteed — during a gap a stop can fill well past its level. Lost profit from slippage, spread widening, a gap or a rejected order is not compensated.',
    section: 22,
    keywords: 'slippage compensation spread gap stop loss',
  },
  {
    id: 'real-money',
    topic: 'platform',
    question: 'Is the money on the account real?',
    answer:
      'No. Every account, position and figure is simulated. Rewards are performance rewards for simulated results, funded by the company — not investment returns. Negative balance protection applies: your liability never exceeds the evaluation fee you paid.',
    section: 22,
    keywords: 'real money deposit simulated fake funds',
  },
  {
    id: 'multi-device',
    topic: 'platform',
    question: 'Can I trade from several devices?',
    answer:
      'One active trading session per account. Logging in from several countries at once, or switching devices constantly, triggers a security review.',
    section: 15,
    keywords: 'devices multiple phone laptop session',
  },

  // ---------------------------------------------------------------- billing
  {
    id: 'fee-refundable',
    topic: 'billing',
    question: 'Is the evaluation fee refundable?',
    answer:
      'No. The fee buys simulator access and the evaluation itself, delivered at purchase, and it is not returned with a payout. Add-ons are non-refundable on the same terms. The only exception is a refund required by law or by the payment system.',
    section: 18,
    keywords: 'refund money back fee return',
  },
  {
    id: 'fee-what',
    topic: 'billing',
    question: 'What exactly am I paying for?',
    answer:
      'A one-time fee for one evaluation account. It is not a subscription, not a deposit and not an investment. The fee is fixed at the moment of purchase, so later price or rule changes do not alter an evaluation you already own.',
    section: 18,
    keywords: 'fee subscription deposit charge',
  },
  {
    id: 'reset',
    topic: 'billing',
    question: 'What is a reset and what does it cost?',
    answer:
      'A reset gives you a brand-new account that starts again at Phase 1, even if the previous account had reached Phase 2. It is offered at 20% off for 2 calendar days after a daily-loss or drawdown breach, limited to one per product every 30 days. It does not restore the old history or balance, and it is not available for frozen accounts or abuse-related closures.',
    section: 18,
    keywords: 'reset restart retry discount 20%',
  },
  {
    id: 'backup',
    topic: 'billing',
    question: 'What is a frozen backup account?',
    answer:
      'An optional add-on at 50% of the fee. It creates one backup account that stays frozen while your main account is active. If the main account breaches before passing, the backup activates; if the main account passes, the backup expires without a refund. A frozen backup does not count toward the 3-account limit until it is activated.',
    section: 18,
    keywords: 'backup frozen add-on second account',
  },
  {
    id: 'promo',
    topic: 'billing',
    question: 'Can I get a discount?',
    answer:
      'Promo codes are applied at checkout when one is active. A code changes the price you pay, not the rules of the account, and any promotional split is fixed to that order.',
    section: 3,
    keywords: 'discount promo code coupon sale offer',
  },
] as const

export type HelpModel = {
  id: 'one-step' | 'two-step'
  label: string
  tagline: string
  stats: readonly { label: string; value: string }[]
  cards: readonly { title: string; body: string; href: string }[]
}

export const HELP_MODELS: readonly HelpModel[] = [
  {
    id: 'one-step',
    label: '1 Step',
    tagline: 'One phase, a tighter floor, the fastest route to a funded account.',
    stats: [
      { label: 'Profit target', value: '10%' },
      { label: 'Daily loss', value: '4%' },
      { label: 'Max drawdown', value: '6%' },
      { label: 'Min trading days', value: '3' },
    ],
    cards: [
      {
        title: 'Evaluation to funded',
        body: 'A single phase. Reach 10% on closed profit, trade 3 days, then review takes 1–2 business days.',
        href: '/challenges/one-step#passing',
      },
      {
        title: 'Limits and breaches',
        body: 'Daily loss is measured from the higher of balance or equity at 00:00 CE(S)T. The 6% floor trails your peak.',
        href: '/challenges/one-step#daily-loss',
      },
      {
        title: 'News and holding',
        body: 'News is free during evaluation. Funded accounts get a ±5 minute blackout. Positions may be held overnight.',
        href: '/rules#news',
      },
      {
        title: 'Rewards',
        body: '80% split, first payout 7 days after your first funded trade, then every 7 days.',
        href: '/rules#payouts',
      },
    ],
  },
  {
    id: 'two-step',
    label: '2 Step',
    tagline: 'Two phases and a wider 10% floor, with a 3% or 5% daily limit you choose.',
    stats: [
      { label: 'Profit target', value: '8% / 5%' },
      { label: 'Daily loss', value: '3% or 5%' },
      { label: 'Max drawdown', value: '10%' },
      { label: 'Min trading days', value: '4 + 4' },
    ],
    cards: [
      {
        title: 'Evaluation to funded',
        body: 'Phase 1 needs 8%, Phase 2 needs 5%, 4 trading days each. No time limit on either phase.',
        href: '/challenges/two-step#journey',
      },
      {
        title: 'Limits and breaches',
        body: 'The 10% floor is a fixed dollar amount below your peak equity and only ever moves up.',
        href: '/challenges/two-step#daily-loss',
      },
      {
        title: 'News and holding',
        body: 'Same policy on both models: evaluation unrestricted, funded ±5 minutes, overnight holding allowed.',
        href: '/challenges/two-step#funded-rules',
      },
      {
        title: 'Rewards',
        body: '80% split on the funded account. Consistency caps your best day at 50% of the payout cycle.',
        href: '/challenges/two-step#funded',
      },
    ],
  },
] as const

export const HELP_STEPS = [
  {
    n: '01',
    title: 'Explore',
    heading: 'Pick a model and a size',
    body: 'Compare 1-Step and 2-Step, choose a daily-loss option and an account size from $1,000 to $25,000.',
    href: '#models',
    cta: 'Compare models',
  },
  {
    n: '02',
    title: 'Purchase',
    heading: 'Buy the evaluation',
    body: 'One-time fee, no subscription. Your price is fixed to the order and your terminal credentials are issued when payment clears.',
    href: '/#challenges',
    cta: 'See pricing',
  },
  {
    n: '03',
    title: 'Start trading',
    heading: 'Trade the rules',
    body: 'Trade in the PFT Web Terminal. Hit the target on closed profit, meet the trading days, pass review, verify, get funded.',
    href: '/terminal',
    cta: 'Open the terminal',
  },
] as const

export const HELP_KNOWLEDGE = [
  {
    tag: 'Evaluation',
    title: 'How targets and limits are measured',
    body: 'Where the target starts, why floating profit does not count, and how the daily snapshot sets your floor.',
    href: '#q-daily-loss',
  },
  {
    tag: 'Policy',
    title: 'News windows and overnight holding',
    body: 'What is allowed on evaluation versus funded, the 60-minute rule, and what the platform closes for you.',
    href: '#q-news-trading',
  },
  {
    tag: 'Compliance',
    title: 'Conduct, copy trading and security',
    body: 'Forbidden strategies, cross-account hedging, VPN rules and what happens when an account is shared.',
    href: '#q-prohibited',
  },
] as const

export const HELP_CONDUCT = [
  {
    icon: 'shield',
    tag: 'Compliance',
    title: 'Prohibited practices',
    body: 'Latency arbitrage, stale quotes, feed manipulation, risk-free arbitrage between accounts and pass-your-challenge services. Martingale and grid are allowed inside the drawdown.',
    href: '#q-prohibited',
  },
  {
    icon: 'layers',
    tag: 'Accounts',
    title: 'Copy trading and hedging',
    body: 'Signals and copiers are allowed and fully your responsibility. Opposite positions across your own accounts are cross-account hedging and close the accounts involved.',
    href: '#q-copy-trading',
  },
  {
    icon: 'lock',
    tag: 'Security',
    title: 'One person, one profile',
    body: 'No shared logins, no managing an account for someone else, no second identity to work around an allocation limit. VPN is fine if the region matches your KYC.',
    href: '#q-vpn-vps',
  },
] as const

export const HELP_CHANNELS = [
  {
    id: 'chat',
    label: 'Live chat',
    meta: 'Support desk · in-app',
    body: 'Talk to the support desk without leaving the site. Fastest route for account-specific questions.',
    cta: 'Start a chat',
    href: null,
  },
  {
    id: 'email',
    label: 'Email',
    meta: 'support@professionalfundedtrader.com',
    body: 'Best for KYC documents, payout reviews and anything that needs a written record.',
    cta: 'Send an email',
    href: 'mailto:support@professionalfundedtrader.com',
  },
  {
    id: 'portal',
    label: 'Trader portal',
    meta: 'Account · payouts · KYC',
    body: 'Check your accounts, request a payout and see exactly which condition is still open.',
    cta: 'Open the portal',
    href: '/dashboard',
  },
] as const

export const HELP_STATS = {
  version: 'v1.6',
  effective: '27 October 2026',
  answers: HELP_QUESTIONS.length,
  topics: HELP_TOPICS.length,
}
