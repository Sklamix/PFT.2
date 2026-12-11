/**
 * The public rulebook.
 *
 * Source of truth: `docs/PFT-rulebook-v1.md` (v1.10, effective 11 December 2026). This module is
 * the English rendering the site publishes, because Terms §4 promises the Evaluation Rules are
 * "shown in full before purchase and also available on this website" — and until this page
 * existed, they were in neither place.
 *
 * Numbers here must match `lib/challenges.ts` and the rulebook. Prices are deliberately absent:
 * they come from the pricing table and change without a rulebook version bump. Where the
 * rulebook carries internal notes about how a rule is implemented, those are dropped — a public
 * rule states the rule, not how it is built.
 */

import { RULES_EFFECTIVE_DATE, RULES_VERSION } from '@/lib/rules/version'

export const RULEBOOK_VERSION = `v${RULES_VERSION}`
export const RULEBOOK_EFFECTIVE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${RULES_EFFECTIVE_DATE}T00:00:00Z`))

export type RuleBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'note'; text: string }

export type RuleSection = {
  id: string
  number: number
  title: string
  blocks: RuleBlock[]
}

export const RULEBOOK: RuleSection[] = [
  {
    id: 'terms',
    number: 1,
    title: 'Terms used in these rules',
    blocks: [
      {
        kind: 'table',
        head: ['Term', 'Meaning'],
        rows: [
          ['Evaluation', 'The paid simulated assessment you pass to receive a funded account.'],
          ['Phase 1 / Phase 2', 'The two stages of the 2-Step evaluation.'],
          ['Funded account', 'A simulated account issued after a passed evaluation, from which performance rewards can be requested.'],
          ['Balance', 'Closed profit and loss on the account.'],
          ['Equity', 'Balance plus the floating profit or loss of open positions, including commissions and swaps.'],
          ['Trading day', '00:00:00–23:59:59 platform time (CET/CEST).'],
          ['Profitable day', 'A day on which trades were opened whose net realised profit is at least 0.1% of the account’s starting balance. Partial closes count on the day the original trade was opened.'],
          ['Daily loss', 'Loss measured from the higher of balance or equity at 00:00 CET/CEST.'],
          ['Max drawdown', 'The maximum total loss allowed from the starting balance or from the high-water mark.'],
          ['High-water mark', 'The highest equity reached; trailing drawdown is measured from it.'],
          ['Payout cycle', 'The period after which a reward can be requested.'],
          ['Hard breach', 'A violation that closes the account.'],
          ['Soft breach', 'A violation that does not close the account but delays or reduces a payout.'],
          ['Aggregate allocation', 'The combined size of every active simulated account held by one trader.'],
        ],
      },
    ],
  },
  {
    id: 'eligibility',
    number: 2,
    title: 'Who can participate',
    blocks: [
      { kind: 'list', items: ['You must be 18 or older.', 'One verified person holds one KYC profile.'] },
      { kind: 'p', text: 'The following are prohibited: transferring an account to another person, selling or buying accounts, opening accounts on someone else’s documents, and using one identity to work around the allocation limit.' },
      { kind: 'p', text: 'KYC is required after you pass and before funded credentials are issued. KYC must also be active at the time of a payout.' },
      { kind: 'p', text: 'The service is not available to residents of sanctioned jurisdictions or of countries prohibited under our Terms and AML policy. You are responsible for your own taxes.' },
    ],
  },
  {
    id: 'products',
    number: 3,
    title: 'Products and targets',
    blocks: [
      {
        kind: 'table',
        head: ['1-Step Challenge', 'Value'],
        rows: [
          ['Profit target', '10%'],
          ['Max daily loss', '4%'],
          ['Max overall drawdown', '6%'],
          ['Drawdown mode', 'Trailing (static available as a paid add-on)'],
          ['Minimum trading days', '3'],
          ['Time limit', 'None'],
          ['Minimum account', '$1,000'],
          ['Maximum account available now', '$25,000'],
          ['Profit split', '80%'],
        ],
      },
      {
        kind: 'table',
        head: ['2-Step Evaluation', 'Phase 1', 'Phase 2', 'Funded'],
        rows: [
          ['Profit target', '8%', '5%', 'None'],
          ['Daily loss', '3% or 5%', '3% or 5%', '3% or 5%'],
          ['Max overall drawdown', '10%', '10%', '10%'],
          ['Minimum trading days', '4', '4', 'Not applicable'],
          ['Time limit', 'None', 'None', 'None'],
        ],
      },
      { kind: 'p', text: 'One step, a faster route to funded. The lower max drawdown is the trade-off for the lower entry point.' },
      { kind: 'p', text: 'The classic two-stage model. You choose a 3% or 5% daily loss limit at purchase: 3% is the conservative option, 5% is the standard one. The profit split on a funded account is 80/20.' },
    ],
  },
  {
    id: 'passing',
    number: 4,
    title: 'Profit target and passing',
    blocks: [
      { kind: 'list', items: [
        'The target is measured from the account’s starting balance.',
        'The target must be reached with positions closed. Floating profit does not count until the position is closed.',
        'Once the target and the minimum trading days are met, the account moves to the next phase or to review.',
        'Review usually takes one to two business days. If a rule violation is found during review, the pass can be withdrawn.',
        'A passed target is not a guarantee of a payout: separate payout conditions apply on a funded account.',
      ] },
      { kind: 'p', text: 'Passing is a server-side state change, not a manual action. The account moves on only when the target was reached on closed profit and loss, the minimum trading days are met, no position is open, KYC is approved before funded credentials are issued, and no compliance or news review is active.' },
      { kind: 'p', text: 'After the target is reached, new orders are blocked and only closing is allowed. If the account breaches drawdown during that close-only period, the normal breach rules apply.' },
      { kind: 'note', text: 'A manual admin override cannot set an account to funded without the same checks. Every override requires a reason, a second administrator’s approval and an audit record.' },
    ],
  },
  {
    id: 'daily-loss',
    number: 5,
    title: 'Daily loss',
    blocks: [
      { kind: 'p', text: 'The daily loss limit is set at 00:00 CET/CEST. At the start of the day the platform stores both your balance and your equity, and the higher of the two is used. That stored value is used for the whole day and is never recalculated backwards. The daily limit is subtracted from it, and equity may not touch or fall below the result.' },
      { kind: 'list', items: [
        'Floating loss, commissions and swaps all count.',
        'The first day is measured from the starting balance.',
        'At 00:00 CET/CEST the account must be flat. Any position still open is closed by the system, and the daily limit is still measured from the stored higher-of value.',
      ] },
      {
        kind: 'table',
        head: ['Example — 2-Step, $100,000, 5% daily limit', 'Value'],
        rows: [
          ['Day start', '$100,000'],
          ['Daily limit', '$5,000'],
          ['Floor', '$95,000'],
          ['Breach', 'Equity touching $95,000'],
        ],
      },
      { kind: 'p', text: 'Even a brief touch of equity below the floor is a breach. Closing the day in profit afterwards does not undo it. The limit does not carry over to the next day. Weekend and holiday gaps can move equity, and that is your risk.' },
      { kind: 'note', text: 'Negative balance protection: if equity reaches zero or below, the account is closed at the first available price and your liability is limited to the evaluation fee you paid.' },
    ],
  },
  {
    id: 'drawdown',
    number: 6,
    title: 'Max overall drawdown',
    blocks: [
      { kind: 'p', text: 'Trailing drawdown is the default for both products: 6% on 1-Step, 10% on 2-Step.' },
      { kind: 'p', text: 'The floor is the highest equity high-water mark minus a fixed dollar amount equal to 6% (1-Step) or 10% (2-Step) of your starting balance. It is a fixed dollar figure, not a percentage of the current peak equity. The floor only moves up, never down. Floating equity counts, and the high-water mark is updated on every equity refresh. Touching the floor is a hard breach.' },
      { kind: 'p', text: 'A payout does not lower the floor and does not create new risk budget. Drawdown is measured on payout-adjusted equity — current equity plus cumulative withdrawn profit — and the high-water mark is not reduced by a payout. A payout can never push the floor below the level it had immediately before the request.' },
      {
        kind: 'table',
        head: ['Example — 1-Step, $10,000, 6%', 'Value'],
        rows: [
          ['Start', '$10,000'],
          ['Initial floor', '$9,400'],
          ['Equity reaches $10,500', 'Floor moves to $9,900'],
          ['Equity falls to $9,900', 'Breach, even intraday'],
        ],
      },
      { kind: 'p', text: 'Static drawdown is a paid add-on. The floor is fixed at 6% (1-Step) or 10% (2-Step) below the starting balance and never moves with profit or with a payout. Trailing and static are calculated separately: trailing from the high-water mark, static from the starting balance.' },
    ],
  },
  {
    id: 'trading-days',
    number: 7,
    title: 'Minimum trading days',
    blocks: [
      {
        kind: 'table',
        head: ['Product', 'Minimum'],
        rows: [
          ['1-Step', '3 trading days'],
          ['2-Step, Phase 1', '4 trading days'],
          ['2-Step, Phase 2', '4 trading days'],
        ],
      },
      { kind: 'list', items: [
        'A trading day is a day on which at least one position was opened.',
        'A day can only be counted once.',
        'If a position is opened on one day and closed on another, the day it was opened counts.',
        'Minimum days do not set a maximum: there is no time limit.',
      ] },
    ],
  },
  {
    id: 'inactivity',
    number: 8,
    title: 'Inactivity',
    blocks: [
      { kind: 'list', items: [
        '60 calendar days without a single closed trade: an email warning.',
        '90 calendar days without trading: the account may be closed without a refund.',
        'An open position is not activity if no trade has been closed.',
        'At least one reminder is sent before any closure.',
      ] },
      { kind: 'note', text: '“No time limit” means there is no deadline for passing an evaluation. Inactivity closure is a separate rule and is not a time limit.' },
    ],
  },
  {
    id: 'news',
    number: 9,
    title: 'News trading and blackout windows',
    blocks: [
      { kind: 'p', text: 'The reference is the official PFT economic calendar. The window applies to high-impact events: five minutes before and five minutes after the scheduled time.' },
      { kind: 'p', text: 'During an evaluation, trading through news is allowed without restriction. On a funded account, opening a new position or increasing an existing one inside the window is prohibited. Closing or reducing a position is always allowed — that is risk management, not a violation.' },
      { kind: 'p', text: 'On a funded account a position counts as opened well before the news only if it was opened at least 60 minutes before the event. Such a position may stay open through the news: it is not a breach, and you receive an email warning naming the account. No penalty, no profit removed, no payout blocked for the position itself.' },
      { kind: 'p', text: 'A position opened less than 60 minutes before the event but outside the five-minute window, and held through it, is treated as news-window exposure.' },
      { kind: 'list', items: [
        'Pending orders are not blocked, but one filling inside the window counts as opening a position.',
        'Stop-loss and take-profit orders that close a position inside the window are not a violation.',
        'Medium-impact news does not block trading but appears as a risk warning in the terminal and by email.',
        'If the calendar feed is unavailable or an event time changes, funded accounts move to close-only for high-impact events until the feed recovers.',
      ] },
      {
        kind: 'table',
        head: ['Consequence on a funded account', 'What happens'],
        rows: [
          ['First confirmed violation', 'Email warning naming the account. Profit from that specific trade is removed. The rest of the account’s profit is untouched. The account is not closed.'],
          ['Second confirmed violation on the same funded account', 'That funded account only is closed. Unpaid profit on it may be removed. The fee is not refunded. Your other funded and evaluation accounts are unaffected.'],
          ['Open violation under review', 'Payout from that account is blocked until the review closes.'],
        ],
      },
    ],
  },
  {
    id: 'overnight',
    number: 10,
    title: 'Overnight and weekend holding',
    blocks: [
      { kind: 'p', text: 'Every position must be closed before the trading day closes. Holding through the night or the weekend is not allowed.' },
      { kind: 'list', items: [
        'On Friday, all positions must be closed before the market closes.',
        'On weekdays, before the evening rollover or platform close.',
        'In the close-only window new orders are blocked; closing or reducing is allowed.',
        'Positions still open after the cutoff are closed automatically by the system.',
        'Crypto and indices follow the schedule published in the terminal. Where no schedule is published, positions must be closed by Friday 21:00 UTC.',
        'Holidays and early closes follow the platform calendar.',
      ] },
      {
        kind: 'table',
        head: ['Consequence', 'What happens'],
        rows: [
          ['First violation', 'Email warning, and profit from positions held through the cutoff is removed.'],
          ['Second violation', 'Account breach.'],
        ],
      },
      { kind: 'p', text: 'The automatic close runs between 20:45 and 21:00 UTC in summer time, and between 21:45 and 22:00 UTC in winter time.' },
    ],
  },
  {
    id: 'consistency',
    number: 11,
    title: 'Consistency rule',
    blocks: [
      { kind: 'p', text: 'This is a check on how evenly your profit is spread. It is not a cap on how much you may earn in one day. It asks one question: did almost all of the cycle profit come from a single lucky day?' },
      { kind: 'p', text: 'The calculation is one ratio: best day ÷ total cycle profit × 100%. Above 50% delays the payout. Exactly 50% passes — the limit is inclusive.' },
      {
        kind: 'list',
        items: [
          'A day is the day a trade was OPENED, in platform time (CET/CEST). A trade opened at 23:50 and closed at 00:10 belongs to the first day.',
          'Partial closes are aggregated back to the original trade, so one profit cannot be spread across several days by closing it in pieces.',
          'The denominator is the net profit of the whole cycle, losing days included and commissions already deducted. Losses shrink it, which raises your percentage.',
          'Only trades opened after funding (or after the previous payout) are counted. Evaluation trades never enter this calculation.',
        ],
      },
      {
        kind: 'table',
        head: ['Situation', 'Best day', 'Cycle profit', 'Share', 'Result'],
        rows: [
          ['Profit spread evenly', '$250', '$1,000', '25%', 'Payout allowed'],
          ['One strong day', '$600', '$1,000', '60%', 'Delayed'],
          ['$200 more earned on other days', '$600', '$1,200', '50%', 'Payout allowed'],
          ['A loss shrank the denominator', '$400', '$600', '66.7%', 'Delayed'],
        ],
      },
      { kind: 'p', text: 'If the rule fails, splitting the large trade into partial closes will not help — those exits still belong to its entry day. Earn more profit on other days: the best day stays the same while the denominator grows.' },
      { kind: 'note', text: 'Applied to funded payouts only, never during evaluation. This is a soft rule: the account is not closed, only the payout is delayed. Both counters — profitable days and this percentage — reset at 00:00 CET/CEST on the 7th calendar day, even if no payout was made. Each window counts only its own trades; one payout is allowed per window.' },
    ],
  },
  {
    id: 'instruments',
    number: 12,
    title: 'Instruments, spreads, commissions and leverage',
    blocks: [
      { kind: 'p', text: 'Forex majors and crosses; metals (XAU/USD, XAG/USD, copper); indices (US500, US100, US30, US2000, GER40, UK100, FRA40, EU50, JPN225, HK50, AUS200, CN50); crypto (BTC/USD). The exact list is in the terminal. An instrument can be temporarily restricted because of volatility or liquidity.' },
      {
        kind: 'table',
        head: ['Market', 'Evaluation leverage', 'Funded leverage'],
        rows: [
          ['Forex', '1:100', '1:100'],
          ['Indices', '1:30', '1:30'],
          ['Metals', '1:30', '1:30'],
          ['Crypto', '1:2', '1:2'],
        ],
      },
      {
        kind: 'table',
        head: ['Instrument', 'Commission'],
        rows: [
          ['Forex', '$3 per lot'],
          ['Metals', '$3 per lot'],
          ['Indices', '$0'],
          ['Crypto', 'Per the terminal’s schedule'],
        ],
      },
      { kind: 'p', text: 'Commission is charged to the balance and counts in equity and drawdown. Spreads are not fixed: they widen around news, at the open and in thin liquidity. A quoted “0.0 pips” describes the best conditions observed, not a guarantee for every second. Orders fill at the available price, and slippage is possible. Leverage can be temporarily reduced for new positions during extreme volatility.' },
    ],
  },
  {
    id: 'execution',
    number: 13,
    title: 'Order execution',
    blocks: [
      { kind: 'list', items: [
        'Market orders fill at the best available price.',
        'The fill price can differ from the displayed price because of market speed, spread, slippage or technical delay.',
        'Stop-loss and take-profit orders do not guarantee an exact price.',
        'In a gap, a stop can fill well past its level.',
      ] },
      { kind: 'p', text: 'An order can be rejected when there is no fresh quote, the market is closed, a limit is exceeded, or a risk guard has fired. We do not compensate lost profit caused by slippage or a rejected order.' },
    ],
  },
  {
    id: 'prohibited',
    number: 14,
    title: 'Prohibited practices',
    blocks: [
      { kind: 'p', text: 'Hedging inside one account is allowed, because the terminal runs in hedging mode. Opening opposite positions across different accounts — yours or anyone else’s — to neutralise risk or work around a limit is prohibited. The platform measures net exposure by symbol across every account in a risk group, whether the positions were opened by hand or by a copier. The consequence is closure of the accounts involved and removal of profit from the offsetting trades.' },
      { kind: 'p', text: 'Prohibited: latency arbitrage; trading on stale or erroneous quotes; manipulating the feed or the platform; risk-free arbitrage between accounts; exploiting execution errors; high-frequency strategies built on a technical edge rather than market logic.' },
      { kind: 'p', text: 'Copy trading, signals and third-party trade copiers are allowed, and you are fully responsible for every copied trade — they count toward daily loss, max drawdown, consistency and the news windows. Copying is allowed only if it does not create opposite net exposure between accounts in the same risk group. Copying between your own PFT accounts is allowed but cannot be used to work around the three-account or $200,000 limit, to hedge across accounts, or to inflate results. “Pass your challenge” services, managing someone else’s account and handing over access are prohibited.' },
      { kind: 'p', text: 'Martingale and grid are not prohibited as such. They are fully subject to the daily loss limit and the maximum drawdown, and using them to deliberately evade those limits is prohibited.' },
      { kind: 'p', text: 'Account sharing is prohibited: sharing a login or password, trading on someone’s behalf, selling access, or using shared devices to conceal different owners.' },
    ],
  },
  {
    id: 'devices',
    number: 15,
    title: 'IP, VPN, VPS and devices',
    blocks: [
      { kind: 'p', text: 'An account belongs to one verified person. VPN and VPS are allowed for access, provided your login region stays stable and consistent with your KYC country, you do not sign in from several countries at once, and you do not hand access to anyone else.' },
      { kind: 'list', items: [
        'One active trading session per account at a time.',
        'Simultaneous logins from different countries, frequent device changes, or a VPN that contradicts your KYC country trigger a review automatically.',
        'A VPS is allowed only from a declared, stable location.',
        'On suspicion we may ask for travel documents, video verification or proof of location. Refusing can lead to a blocked payout or account.',
      ] },
    ],
  },
  {
    id: 'accounts',
    number: 16,
    title: 'Number of accounts and maximum allocation',
    blocks: [
      { kind: 'list', items: [
        'Up to three active accounts at the same time.',
        'Up to $200,000 of simulated capital in aggregate.',
        'Every account under one KYC profile is one risk group.',
        'Active, funded, activated frozen-backup and reset accounts all count toward the limit. A frozen backup that has not been activated does not.',
        'Opening accounts to work around the allocation limit, the account count, or a block is prohibited.',
        'Related accounts found through KYC, device, IP, payment method or copy relationship are aggregated for risk purposes.',
      ] },
      { kind: 'p', text: 'The limit is checked before checkout and before activation, not only in the interface. We may temporarily lower the limit for new clients.' },
    ],
  },
  {
    id: 'payouts',
    number: 17,
    title: 'Funded account and payouts',
    blocks: [
      { kind: 'p', text: 'The base split is 80% to you and 20% to PFT. A promotion or partner offer can change it, and the split is fixed at the moment you buy. If no separate offer is shown on the site, 80/20 applies.' },
      { kind: 'p', text: 'The first payout window opens at 00:00 CET/CEST on the 7th calendar day after the day of your first executed trade on the funded account. Later windows open at 00:00 CET/CEST on the 7th calendar day after the day the previous payout was completed. Days are counted on the platform calendar, so a daylight-saving change does not move the date. There is no on-demand payout and no way to speed one up. Only one payout may be pending on an account at a time. If you skip the first available day you can request later; the next window still starts from the completed payout. The profitable-day and consistency counters reset at each window boundary and count only trades opened inside that window.' },
      { kind: 'p', text: 'Every condition must be met at the same time:' },
      { kind: 'list', items: [
        'KYC approved.',
        'No open positions and no pending orders at the time of the request.',
        'At least three profitable days in the cycle, each at least 0.1% of the starting balance.',
        'Consistency at or below 50%.',
        'No active hard breach and no unresolved soft breach.',
        'No other pending payout on the account.',
        'No active compliance or news review, and no news flag.',
        'The amount is at least the minimum: the greater of $25 or 1% of the balance. There is no maximum.',
        'The amount does not exceed your available profit share.',
        'The payout details belong to the verified person.',
      ] },
      {
        kind: 'table',
        head: ['Balance', 'Minimum payout'],
        rows: [
          ['$1,000', '$25 (1% would be $10)'],
          ['$10,000', '$100'],
          ['$25,000', '$250'],
        ],
      },
      { kind: 'p', text: 'Standard processing is one to three business days. A payout can be held for review for up to three business days where there is a news or compliance flag, abnormal profit or a suspected execution error. Methods are USDT, USDC and bank wire; network or bank fees may be deducted. We do not pay third parties. A chargeback or fraud leads to the account being blocked and the right to refuse a payout. A payout above the published review threshold (default $10,000), or one with abnormal risk or profit, needs manual confirmation.' },
      { kind: 'note', text: 'A payout does not reset drawdown: it does not lower the floor, the high-water mark or the daily starting equity.' },
      { kind: 'p', text: 'Trades made on a manifest error, an off-market price, a stale quote or a platform fault are cancelled, and profit from them is not payable. If a payout has already been made and a violation is found afterwards, the amount can be offset against a future payout or withheld from the balance until the account closes.' },
    ],
  },
  {
    id: 'fees',
    number: 18,
    title: 'Fees, resets and add-ons',
    blocks: [
      { kind: 'p', text: 'The evaluation fee is a one-time payment, not a subscription, and it is not a deposit or an investment. It is fixed at the moment you buy and is not refundable. Optional add-ons are not refundable either unless stated separately. The only exception is a refund required by law or by the payment system.' },
      { kind: 'p', text: 'After a breach you can buy a reset at a 20% discount within two calendar days. A reset creates a new, fresh account and starts again at Phase 1, even if the previous account had reached Phase 2 — it does not restore the old history, balance or progress. It is not offered for frozen accounts, and it is available for an active main account or for a backup after that backup has been activated.' },
      { kind: 'list', items: [
        'At most one reset per product in 30 calendar days.',
        'No reset for accounts closed for fraud, account sharing, prohibited strategies, a second news violation or other abuse.',
        'The reset fee is not refundable and does not change the aggregate allocation limit.',
        'Several resets in a short period trigger a manual review.',
      ] },
      { kind: 'p', text: 'The frozen backup add-on costs an additional 50% of the fee, which is not refundable. It creates one frozen backup account that is not traded while the main account is active. If the main account breaches before passing, the backup activates. If the main account passes, the backup expires without a refund. A frozen backup does not count toward the three-account limit until it is activated.' },
      { kind: 'p', text: 'Static drawdown costs an additional 15% of the fee and fixes the floor at 6% or 10% below your starting balance instead of trailing the high-water mark.' },
    ],
  },
  {
    id: 'breaches',
    number: 19,
    title: 'Hard breach and soft breach',
    blocks: [
      { kind: 'p', text: 'A hard breach closes the account. It covers: a daily loss breach; a max drawdown breach; exceeding the allocation or account limit; account sharing or selling access; fraud, chargeback or forged KYC; prohibited strategies or arbitrage; a second confirmed news violation on the same funded account; a repeated overnight or weekend violation after a warning; 90 days of inactivity; refusal to complete KYC or AML.' },
      {
        kind: 'table',
        head: ['Hard breach', 'Consequence'],
        rows: [
          ['Daily loss or max drawdown', 'Account closed, open positions liquidated, unpaid profit on that account removed, fee not refunded.'],
          ['Allocation, account sharing, fraud, chargeback, forged KYC', 'Account closed, profit removed, fee not refunded, future purchases restricted.'],
          ['Prohibited strategies or arbitrage', 'Account closed, profit from the offending trades removed, fee not refunded; a repeat restricts future purchases.'],
          ['Second news violation', 'Only that funded account is closed and its unpaid profit removed; other accounts are unaffected.'],
          ['90 days of inactivity', 'Account closed without a refund; unpaid profit goes through the normal payout review if there are no other flags.'],
          ['Refusal of KYC or AML', 'Account closed, payout blocked, fee not refunded.'],
        ],
      },
      { kind: 'p', text: 'A soft breach does not close the account but delays or adjusts a payout: consistency above 50%, too few profitable days, positions open at the time of the request, incomplete KYC, technical or documentation questions, a first news violation (warning naming the account, profit removed only from that trade) or a first overnight violation (warning, profit removed from positions held through the cutoff). The payout is delayed until the issue is resolved, and a repeat goes to manual review.' },
    ],
  },
  {
    id: 'review',
    number: 20,
    title: 'Payout review and the right to check',
    blocks: [
      { kind: 'p', text: 'We may review trade history, whether the trading style matches the rules, IP and device data, KYC, the source of funds used for the fee, and related accounts. You must provide the requested information within a reasonable time. Not providing it can lead to the payout being blocked.' },
    ],
  },
  {
    id: 'kyc',
    number: 21,
    title: 'KYC and AML',
    blocks: [
      { kind: 'p', text: 'KYC happens after you pass and before funded credentials are issued. Documents required: government ID, a selfie or liveness check, and proof of address where needed (not older than 90 days). One person holds one KYC profile. Sanctioned and restricted jurisdictions are not served. Suspicious transactions can be referred to compliance review. A payout is only made to verified details.' },
    ],
  },
  {
    id: 'risk',
    number: 22,
    title: 'Platform and market risk',
    blocks: [
      { kind: 'list', items: [
        'Every account is simulated.',
        'PFT is not a broker, does not accept deposits and does not give investment advice.',
        'Data can be delayed or incomplete.',
        'Trading can be suspended during a technical fault.',
        'We do not compensate lost profit caused by downtime, slippage, a rejected order, spread widening or a gap.',
        'Trades made on a manifest error, an off-market price or a stale quote can be cancelled, and profit from them is not payable.',
        'Negative balance protection applies: equity cannot go below zero, the account closes at the first available price, and liability is limited to the evaluation fee.',
        'You manage your own risk.',
      ] },
    ],
  },
  {
    id: 'changes',
    number: 23,
    title: 'Changes to these rules',
    blocks: [
      { kind: 'p', text: 'The rules carry a version and a date. Risk, security and compliance rules can be updated with immediate effect on all accounts after notice by email or on the site. Commercial terms — fee, split, payout schedule — apply to an account as they stood when it was bought. You have no acquired right to use a gap in the rules or a platform fault. Material changes are announced by email or on the site. Leverage, spreads and limits can be temporarily changed for new positions during extreme market conditions. Changes are not retroactive for payouts already made, unless compliance or the correction of an error requires it.' },
    ],
  },
  {
    id: 'disclaimer',
    number: 24,
    title: 'Legal disclaimer',
    blocks: [
      { kind: 'p', text: 'PFT provides access to simulated evaluation accounts. Funds on those accounts are not real deposits. Performance rewards are a reward for simulated results, not investment profit. Trading leveraged and CFD products carries high risk, and past results do not guarantee future ones. The service is not available in jurisdictions where it would be unlawful. The full conditions are in the Terms of Service, the Risk Disclosure, the AML/KYC Policy and the Privacy Policy.' },
    ],
  },
]
