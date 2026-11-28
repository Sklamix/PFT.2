import { sendEmail, type EmailResult } from './resend'
import { buildEmailCard, cardCopy } from './cards'

const today = () => new Date().toISOString().slice(0, 10)

type InactivityInput = {
  to: string
  name: string
  displayId: string
  days: number
}

export async function sendInactivityWarning(input: InactivityInput): Promise<EmailResult> {
  const values = { displayId: input.displayId, days: String(input.days), date: today() }
  const subject = cardCopy('28-inactivity-warning', { values }).subject
  const text = [
    `Hi ${input.name},`,
    '',
    `No closed trades for ${input.days} days. Accounts inactive for 90 days may be closed without a refund.`,
    '',
    `Account ${input.displayId} · ${values.date}`,
  ].join('\n')

  return sendEmail({
    to: input.to,
    subject,
    idempotencyKey: `inactivity-warning-${input.displayId}-${input.days}`,
    text,
    html: buildEmailCard('28-inactivity-warning', { values, legal: `Hi ${input.name}, this concerns account ${input.displayId}.` }),
  })
}

export async function sendInactivityClosed(input: InactivityInput): Promise<EmailResult> {
  const values = { displayId: input.displayId, days: String(input.days), date: today() }
  const subject = cardCopy('13-account-closed-inactivity', { values }).subject
  const text = [
    `Hi ${input.name},`,
    '',
    `Your account was closed after ${input.days} days without a closed trade.`,
    '',
    'The evaluation fee is non-refundable. You can purchase a new evaluation if you want to continue.',
    '',
    `Account ${input.displayId} · ${values.date}`,
  ].join('\n')

  return sendEmail({
    to: input.to,
    subject,
    idempotencyKey: `inactivity-closed-${input.displayId}`,
    text,
    html: buildEmailCard('13-account-closed-inactivity', {
      values,
      legal: 'The evaluation fee is non-refundable. You can purchase a new evaluation if you want to continue.',
    }),
  })
}
