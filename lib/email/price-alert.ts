import { appUrl } from './account-credentials'
import { buildEmailCard, cardCopy } from './cards'
import { sendEmail, type EmailResult } from './resend'


export async function sendPriceAlert(input: {
  to: string
  name: string
  symbol: string
  direction: 'ABOVE' | 'BELOW'
  target: string
  actual: string
  alertId: string
}): Promise<EmailResult> {
  const directionWord = input.direction === 'ABOVE' ? 'above' : 'below'
  const values = {
    symbol: input.symbol,
    direction: directionWord,
    target: input.target,
    actual: input.actual,
    alertId: input.alertId,
    time: new Date().toISOString().slice(11, 16),
  }
  const subject = cardCopy('25-price-alert', { values }).subject
  const ctaUrl = `${appUrl()}/dashboard/terminal`

  return sendEmail({
    to: input.to,
    subject,
    idempotencyKey: `price-alert-${input.alertId}`,
    text: [
      `Hi ${input.name},`,
      '',
      `${input.symbol} is now ${input.actual}, crossing the level you set. This is the only email for this alert.`,
      '',
      'Requested by ' + input.name + '. This is an automated price alert from PFT Terminal.',
      '',
      `Open terminal: ${ctaUrl}`,
      '',
      'PFT Terminal',
    ].join('\n'),
    html: buildEmailCard('25-price-alert', {
      values,
      ctaUrl,
      rows: [
        ['Symbol', input.symbol],
        ['Condition', `${input.direction} ${input.target}`],
        ['Target', input.target],
        ['Price now', input.actual],
      ],
      legal: `Requested by ${input.name}. This is an automated price alert from PFT Terminal.`,
    }),
  })
}
