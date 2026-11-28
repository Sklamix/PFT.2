import { sendEmail, type EmailResult } from './resend'
import { buildEmailCard, cardCopy } from './cards'

type NewsRiskWarning = {
  to: string
  name: string
  displayId: string
  eventTitle: string
  eventTime: Date
  symbol?: string
}

export async function sendNewsRiskWarning(input: NewsRiskWarning): Promise<EmailResult> {
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  }).format(input.eventTime)
  const values = {
    displayId: input.displayId,
    eventTitle: input.eventTitle,
    time,
    symbol: input.symbol ?? 'your open position',
  }

  return sendEmail({
    to: input.to,
    subject: cardCopy('09-news-risk-warning', { values }).subject,
    idempotencyKey: `news-risk-${input.displayId}-${input.eventTime.toISOString()}`,
    text: [
      `Hi ${input.name},`,
      '',
      `${input.eventTitle} is due at ${time} UTC and you hold an open position on ${values.symbol}. New positions are blocked during the ±5 minute window.`,
      '',
      `Account ${input.displayId} · ${values.symbol}`,
    ].join('\n'),
    html: buildEmailCard('09-news-risk-warning', {
      values,
      legal: `Hi ${input.name}, this warning concerns account ${input.displayId}.`,
    }),
  })
}
