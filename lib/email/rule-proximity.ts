import { sendEmail, type EmailResult } from './resend'
import { buildEmailCard, cardCopy } from './cards'
import { appUrl } from '@/lib/app-url'

type RuleProximityWarning = {
  to: string
  name: string
  displayId: string
  accountId?: string
  rule: 'daily' | 'trailing'
  used: number
  limit: number
  buffer: number
  ratio: number
}

const usd = (n: number) => `$${Math.abs(n).toFixed(2)}`

function ruleLabel(rule: 'daily' | 'trailing') {
  return rule === 'daily' ? 'Daily loss' : 'Trailing drawdown'
}

export async function sendRuleProximityWarning(input: RuleProximityWarning): Promise<EmailResult> {
  const date = new Date().toISOString().slice(0, 10)
  const url = `${appUrl()}/dashboard/terminal${input.accountId ? `?account=${encodeURIComponent(input.accountId)}` : ''}`

  const rows: [string, string][] = [
    ['Account', input.displayId],
    ['Rule', ruleLabel(input.rule)],
    ['Used', usd(input.used)],
    ['Limit', usd(input.limit)],
    ['Buffer left', usd(input.buffer)],
    ['Used %', `${Math.round(input.ratio * 100)}%`],
  ]

  const values = {
    displayId: input.displayId,
    rule: ruleLabel(input.rule).toLowerCase(),
    pct: String(Math.round(input.ratio * 100)),
    buffer: usd(input.buffer),
    date,
  }

  return sendEmail({
    to: input.to,
    subject: cardCopy('26-risk-rule-approaching', { values }).subject,
    idempotencyKey: `rule-proximity-${input.displayId}-${input.rule}-${date}`,
    text: [
      `Hi ${input.name},`,
      '',
      `Your ${values.rule} rule is at ${values.pct}% of its limit. ${values.buffer} left.`,
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      `Open terminal: ${url}`,
    ].join('\n'),
    html: buildEmailCard('26-risk-rule-approaching', {
      values,
      rows,
      ctaUrl: url,
      legal: `Hi ${input.name}, this warning concerns account ${input.displayId}.`,
    }),
  })
}
