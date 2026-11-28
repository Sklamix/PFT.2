import { appUrl } from './account-credentials'
import { sendEmail, type EmailResult } from './resend'
import { buildEmailCard, cardCopy } from './cards'
import { NO_ACQUIRED_RIGHT } from '@/lib/rules/version'

function rulesUrl() {
  return `${appUrl()}/rules`
}

function list(items: string[]) {
  return items.map((item) => `• ${item}`).join('\n')
}

export type BreachNotice = {
  to: string
  name: string
  displayId: string
  label: string
  reason: string
  consequences: string[]
  appealWindowDays: number
  accountId: string
  resetDiscountPct: number
  resetDiscountUntil: Date | null
  /** Breach timestamp shown in the card footer; defaults to now. */
  occurredAt?: Date
  /** Reference used for the Resend idempotency key so a retry cannot double-send. */
  reference: string
}

export function buildBreachNotice(input: BreachNotice): {
  subject: string
  text: string
  html: string
  cta?: { url: string; label: string }
} {
  const appeal =
    input.appealWindowDays > 0
      ? `You can appeal this decision from your terminal within ${input.appealWindowDays} days. An admin who did not close the account reviews every appeal.`
      : 'This breach type is not appealable.'
  const consequences = input.consequences.length > 0 ? input.consequences : ['Trading on this account is closed.']
  const hasReset = input.resetDiscountPct > 0 && input.resetDiscountUntil != null
  const until = hasReset
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(input.resetDiscountUntil!)
    : ''
  const resetText = hasReset
    ? `You can reset this account and start a fresh Phase 1 with the same size and program. A ${input.resetDiscountPct}% breach discount applies until ${until}; after that the standard price applies. One reset per product every 30 days.`
    : ''
  const cta = hasReset
    ? { url: `${appUrl()}/dashboard/accounts?reset=${input.accountId}`, label: `Reset account · ${input.resetDiscountPct}% off` }
    : undefined

  // The footer date is the breach date, never a slice of the idempotency
  // reference (that reference starts with the account id).
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    input.occurredAt ?? new Date(),
  )
  const values = { displayId: input.displayId, label: input.label, reason: input.reason, date }
  const legal = [
    'What happens now:',
    ...consequences.map((item) => `• ${item}`),
    appeal,
    ...(hasReset ? [resetText, `Reset link: ${cta?.url ?? ''}`] : []),
    NO_ACQUIRED_RIGHT,
    `Full rules: ${rulesUrl()}`,
  ].join('\n\n')

  return {
    subject: cardCopy('12-account-closed', { values }).subject,
    ...(cta ? { cta } : {}),
    text: [
      `Hi ${input.name},`,
      '',
      `Account ${input.displayId} has been closed for ${input.label}.`,
      '',
      `Reason: ${input.reason}`,
      '',
      'What happens now:',
      list(consequences),
      '',
      appeal,
      '',
      ...(hasReset ? [resetText, ''] : []),
      NO_ACQUIRED_RIGHT,
      '',
      `Full rules: ${rulesUrl()}`,
      '',
      'PFT Risk',
    ].join('\n'),
    html: buildEmailCard('12-account-closed', {
      values,
      legal,
      ...(cta ? { ctaUrl: cta.url, ctaLabel: cta.label } : {}),
    }),
  }
}

export async function sendBreachNotice(input: BreachNotice): Promise<EmailResult> {
  const built = buildBreachNotice(input)
  return sendEmail({
    to: input.to,
    subject: built.subject,
    idempotencyKey: `breach-${input.reference}`,
    text: built.text,
    html: built.html,
  })
}

type SoftBreachNotice = {
  to: string
  name: string
  displayId: string
  label: string
  reason: string
  consequences: string[]
  /** Set when a further violation closes the account. */
  nextViolation: string
  /** Violation timestamp shown in the card footer; defaults to now. */
  occurredAt?: Date
  reference: string
}

export async function sendSoftBreachNotice(input: SoftBreachNotice): Promise<EmailResult> {
  const values = {
    displayId: input.displayId,
    label: input.label,
    // The footer date is the violation date, never a slice of the reference.
    date: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
      input.occurredAt ?? new Date(),
    ),
  }
  const consequences = input.consequences.length > 0 ? input.consequences : ['A formal warning was added to your account record.']
  const legal = [
    `Details: ${input.reason}`,
    'Applied now:',
    ...consequences.map((item) => `• ${item}`),
    input.nextViolation,
    NO_ACQUIRED_RIGHT,
    `Full rules: ${rulesUrl()}`,
  ].join('\n\n')

  return sendEmail({
    to: input.to,
    subject: cardCopy('27-rule-violation-warning', { values }).subject,
    idempotencyKey: `soft-breach-${input.reference}`,
    text: [
      `Hi ${input.name},`,
      '',
      `Account ${input.displayId} recorded a ${input.label}.`,
      '',
      `Details: ${input.reason}`,
      '',
      'Applied now:',
      list(input.consequences.length > 0 ? input.consequences : ['A formal warning was added to your account record.']),
      '',
      input.nextViolation,
      '',
      NO_ACQUIRED_RIGHT,
      '',
      'Full rules: ' + rulesUrl(),
      '',
      'PFT Risk',
    ].join('\n'),
    html: buildEmailCard('27-rule-violation-warning', { values, legal }),
  })
}
