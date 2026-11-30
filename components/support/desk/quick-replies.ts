/**
 * Canned replies for the support desk.
 *
 * Every line restates a rule that already exists in the public rulebook, FAQ or
 * checkout copy. Nothing here promises a decision the desk cannot make: if a
 * case needs money, state or a deadline moved, the reply escalates instead of
 * guessing.
 *
 * `{{name}}` is replaced with the trader's first name when one is known.
 */

export type QuickReply = {
  id: string
  label: string
  body: string
}

export const QUICK_REPLIES: readonly QuickReply[] = [
  {
    id: 'greeting',
    label: 'Greeting',
    body: 'Hi {{name}}, thanks for reaching out. I am looking into this now and will come back with a concrete answer in this ticket.',
  },
  {
    id: 'credentials',
    label: 'Where are my credentials?',
    body: 'Terminal credentials are emailed to this address as soon as the payment clears. If the payment is confirmed and nothing arrived, check the spam folder, then reply here with the approximate payment time and I will re-send them.',
  },
  {
    id: 'payout-timing',
    label: 'Payout timing',
    body: 'The first payout can be requested 7 days after your first trade on a funded account, then once every 7 days. Processing takes 1–3 business days. Payouts are not available on demand and there is no early-payout surcharge.',
  },
  {
    id: 'kyc',
    label: 'KYC requirements',
    body: 'KYC is required once, after you pass the evaluation and before funded credentials are issued. You will need a government-issued ID and a proof of address dated within the last 90 days.',
  },
  {
    id: 'drawdown',
    label: 'How drawdown is measured',
    body: 'Daily drawdown resets at 00:00 server time and is measured from the higher of your balance or equity at that moment; floating losses count. Overall drawdown is either static (fixed below your initial balance) or trailing (a fixed buffer below your equity high-water mark that only moves up).',
  },
  {
    id: 'reset',
    label: 'Reset after a breach',
    body: 'After a breach the account is closed and a reset can be purchased at a 20% discount within 2 days. A reset starts a new account from Phase 1 — it does not restore the phase you were in. Resets are limited to one per product every 30 days.',
  },
  {
    id: 'refund',
    label: 'Refund policy',
    body: 'The evaluation fee is non-refundable and is not returned with the first payout. Optional add-ons such as backup or reset are non-refundable as well. The full terms are in the Refund Policy linked in the footer.',
  },
  {
    id: 'account-id',
    label: 'Ask for account ID',
    body: 'Could you share the account ID (it looks like PFT-XXXXXX) and, if this is about a specific trade, the instrument and approximate time? That lets me check the exact account instead of guessing.',
  },
  {
    id: 'escalate',
    label: 'Escalate to a human',
    body: 'I have escalated this to a human reviewer with the details from this ticket. You will get an answer here — no need to open a second request.',
  },
]

/** Replace `{{name}}` with the first word of the trader's name, when known. */
export function fillQuickReply(body: string, traderName: string | null | undefined): string {
  const first = (traderName ?? '').trim().split(/\s+/)[0]
  return body.replace(/\{\{name\}\}/g, first || 'there')
}
