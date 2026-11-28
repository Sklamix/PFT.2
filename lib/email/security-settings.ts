import { buildEmailCard, cardCopy } from './cards'
import { sendEmail, type EmailResult } from './resend'

/** Extend this union only when the corresponding setting change becomes real. */
export type SecuritySettingsChange = 'Password changed'

export async function sendSecuritySettingsUpdated(input: {
  to: string
  name: string
  userId: string
  change: SecuritySettingsChange
  at: Date
}): Promise<EmailResult> {
  const values = {
    what: input.change,
    email: input.to,
    time: input.at.toISOString().slice(11, 16),
  }

  return sendEmail({
    to: input.to,
    subject: cardCopy('08-security-settings-updated', { values }).subject,
    text: [
      `Hi ${input.name},`,
      '',
      `${input.change} was changed on your PFT account. If you did not make this change, reset your password immediately.`,
      '',
      `${input.to} · ${values.time} UTC`,
    ].join('\n'),
    html: buildEmailCard('08-security-settings-updated', {
      values,
      legal: `Hi ${input.name}, this notification concerns your PFT account settings.`,
    }),
    // userId, not email: the email is exactly the value that can change.
    idempotencyKey: `security-settings-${input.userId}-${input.change}-${input.at.toISOString()}`,
  })
}
