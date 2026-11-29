import { CHALLENGES } from '@/lib/challenges'
import { sendEmail, type EmailResult } from '@/lib/email/resend'
import { buildEmailCard, cardCopy } from '@/lib/email/cards'
import { appUrl } from '@/lib/app-url'
import type { ProvisionResult } from '@/lib/provisioning/challenge-account'

export { appUrl }

export interface CredentialsEmailDetails extends ProvisionResult {
  providerOrderId: string
  email: string
  fullName: string
  /** One-time set-password link for new traders, or the login page for traders who already have a password. */
  access: { url: string; setPassword: boolean }
  /** One-time trading passwords, or null when the email is a repeat delivery. */
  trading?: { primary: string | null; standby: string | null }
}

const TRADING_PASSWORD_NOTE = 'Use this password to sign in to the PFT Terminal app. It is not your PFT account password.'

const usd = (value: number) => `$${value.toLocaleString('en-US')}`

type Row = [string, string]

export function buildCredentialsEmail(details: CredentialsEmailDetails) {
  const rules = CHALLENGES[details.plan.challengeType]
  const plan = `${Math.round(details.plan.planSize / 1000)}k ${details.plan.challengeType === 'one-step' ? '1-Step' : '2-Step'} Challenge`
  const link = details.access.url

  const credentials: Row[] = [
    ['Login email', details.email],
    ['Account ID', details.primary.displayId],
    ['Account login', details.primary.mt5Login],
    ['Server', details.primary.mt5Server],
    ['Starting balance', usd(details.plan.planSize)],
    ['Leverage', '1:100'],
    ['Trading password', details.trading?.primary ?? 'from your previous email'],
  ]
  const objectives: Row[] = [
    ['Profit target (Phase 1)', `${rules.phase1Target}%`],
    ...(rules.phase2Target !== null ? ([['Profit target (Phase 2)', `${rules.phase2Target}%`]] as Row[]) : []),
    ['Max daily loss', `${rules.dailyDrawdown}%`],
    ['Max drawdown', `${rules.overallDrawdown}% (${details.plan.drawdownMode})`],
    ['Min trading days', String(rules.minTradingDays)],
  ]
  const standby: Row[] = details.standby
    ? [
        ['Standby account ID', details.standby.displayId],
        ['Standby login', details.standby.mt5Login],
        ['Standby trading password', details.trading?.standby ?? 'from your previous email'],
      ]
    : []

  const values = { plan, displayId: details.primary.displayId }
  const subject = cardCopy('19-account-ready', { values }).subject

  const text = [
    `Hi ${details.fullName},`,
    '',
    `Payment for order ${details.providerOrderId} is confirmed and your ${plan} account is live.`,
    '',
    details.access.setPassword
      ? 'Set your password (link valid for 7 days), then sign in with this email to open your terminal:'
      : 'Sign in with your existing password to open your terminal:',
    link,
    '',
    ...credentials.map(([label, value]) => `${label}: ${value}`),
    '',
    TRADING_PASSWORD_NOTE,
    '',
    'Objectives:',
    ...objectives.map(([label, value]) => `${label}: ${value}`),
    ...(details.standby
      ? [
          '',
          'Frozen backup account (activates automatically if your primary account breaches):',
          ...standby.map(([label, value]) => `${label}: ${value}`),
        ]
      : []),
    '',
    'Forgot your password later? Use "Forgot your password" on the login page.',
  ].join('\n')

  const rowSections: { heading?: string; rows: [string, string][] }[] = [
    { heading: 'Account access', rows: credentials },
    { heading: 'Objectives', rows: objectives },
    ...(details.standby ? [{ heading: 'Frozen backup account — activates automatically if your primary account breaches', rows: standby }] : []),
  ]

  const html = buildEmailCard('19-account-ready', {
    values,
    rowSections,
    ctaUrl: link,
    // A first-time buyer gets a set-password link, so the button must say so.
    ctaLabel: details.access.setPassword ? 'Set your password' : 'Open terminal',
    legal: `Hi ${details.fullName}, payment for order ${details.providerOrderId} is confirmed. Sign in at ${appUrl()}/login with ${details.email}.\n\n${TRADING_PASSWORD_NOTE}\n\nButton not working? Copy this link into your browser:\n${link}\n\nForgot your password later? Use "Forgot your password" on the login page.`,
  })

  return { subject, html, text }
}

export function sendCredentialsEmail(details: CredentialsEmailDetails): Promise<EmailResult> {
  const { subject, html, text } = buildCredentialsEmail(details)
  return sendEmail({ to: details.email, subject, html, text })
}
