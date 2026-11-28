import { sendEmail, type EmailResult } from '@/lib/email/resend'
import { buildEmailCard, cardCopy } from '@/lib/email/cards'

export interface CheckoutInvoiceDetails {
  orderId: string
  email: string
  fullName: string
  invoiceUrl: string
  planSize: number
  evaluationLabel: string
  drawdownMode: 'static' | 'trailing'
  hasFrozenBackup: boolean
  basePrice: number
  frozenBackupPrice: number
  totalAmount: number
  payCurrencyLabel: string
}

const usd = (value: number) => `$${value.toFixed(2)}`

export function buildCheckoutInvoiceEmail(details: CheckoutInvoiceDetails) {
  const plan = `${details.planSize / 1000}k ${details.evaluationLabel} Challenge`
  const rows: [string, string][] = [
    ['Order ID', details.orderId],
    ['Challenge', plan],
    ['Drawdown', details.drawdownMode === 'static' ? 'Static' : 'Trailing'],
    ['Challenge fee', usd(details.basePrice)],
    ...(details.hasFrozenBackup ? ([['Frozen backup account', usd(details.frozenBackupPrice)]] as [string, string][]) : []),
    ['Total', usd(details.totalAmount)],
    ['Pay with', details.payCurrencyLabel],
  ]

  const values = { plan, orderId: details.orderId, total: usd(details.totalAmount) }
  const subject = cardCopy('18-payment-pending', { values }).subject

  const text = [
    `Hi ${details.fullName},`,
    '',
    'Your challenge order is created and waiting for payment. Finish it to activate your account.',
    'If you closed the payment window, you can finish paying here:',
    details.invoiceUrl,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    'Your PFT terminal credentials will be sent to this address once the payment is confirmed.',
    'If you have already paid, you can ignore this email.',
  ].join('\n')

  const html = buildEmailCard('18-payment-pending', {
    values,
    rows,
    ctaUrl: details.invoiceUrl,
    legal: `Hi ${details.fullName}. Your PFT terminal credentials will be sent to this address once the payment is confirmed.\n\nButton not working? Copy this link into your browser:\n${details.invoiceUrl}\n\nIf you have already paid, you can ignore this email.`,
  })

  return { subject, html, text }
}

export function sendCheckoutInvoiceEmail(details: CheckoutInvoiceDetails): Promise<EmailResult> {
  const { subject, html, text } = buildCheckoutInvoiceEmail(details)
  return sendEmail({ to: details.email, subject, html, text, idempotencyKey: `checkout-invoice/${details.orderId}` })
}
