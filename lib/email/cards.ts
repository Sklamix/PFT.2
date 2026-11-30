/**
 * Single source of truth for all 28 transactional card layouts and their copy.
 * Copy is verbatim from docs/email/email-card-redesign-worker-brief.md §3.
 */
import { appUrl } from '@/lib/app-url'
import { escapeHtml, pftEmailShell, type PFTEmailTone } from './pft-email'

export const CARD_IDS = [
  '01-security-new-device', '02-security-new-country', '03-security-concurrent-countries',
  '04-security-multiple-countries', '05-security-vps-location', '06-account-review-opened',
  '07-rules-update', '08-security-settings-updated', '09-news-risk-warning',
  '10-news-window-violation', '11-notifications-digest', '12-account-closed',
  '13-account-closed-inactivity', '14-code-registration', '15-code-signin',
  '16-code-verification', '17-password-reset', '18-payment-pending', '19-account-ready',
  '20-order-filled', '21-take-profit-hit', '22-stop-loss-hit', '23-position-closed',
  '24-position-liquidated', '25-price-alert', '26-risk-rule-approaching',
  '27-rule-violation-warning', '28-inactivity-warning',
] as const

export type CardId = (typeof CARD_IDS)[number]

type CardDefinition = {
  tone: PFTEmailTone
  icon: string
  subject: string
  title: string
  body: string
  cta: string | null
  meta: string
  path: string
}

export const CARDS: Record<CardId, CardDefinition> = {
  '01-security-new-device': {
    tone: 'info', icon: '01-security-new-device',
    subject: 'Security alert · Sign-in from a new device', title: 'Security alert · Sign-in from a new device',
    body: 'A new device signed in to your PFT account. If this was you, no action is needed.',
    cta: 'Review activity', meta: '{country} · {ip} · {time} UTC', path: '/dashboard/settings',
  },
  '02-security-new-country': {
    tone: 'info', icon: '02-security-new-country',
    subject: 'Security alert · Sign-in from a new country', title: 'Security alert · Sign-in from a new country',
    body: 'Your account was accessed from a country we have not seen before. If this was you, no action is needed.',
    cta: 'Review activity', meta: '{country} · {ip} · {time} UTC', path: '/dashboard/settings',
  },
  '03-security-concurrent-countries': {
    tone: 'info', icon: '03-security-concurrent-countries',
    subject: 'Security alert · Concurrent sign-ins from different countries',
    title: 'Security alert · Concurrent sign-ins from different countries',
    body: 'Two or more sign-ins from different countries were detected at the same time.',
    cta: 'Review activity', meta: '{country} · {ip} · {time} UTC', path: '/dashboard/settings',
  },
  '04-security-multiple-countries': {
    tone: 'info', icon: '04-security-multiple-countries',
    subject: 'Security alert · Sign-ins from three or more countries',
    title: 'Security alert · Sign-ins from three or more countries',
    body: 'Your account was signed in from three or more countries within 24 hours.',
    cta: 'Review activity', meta: '{country} · {ip} · {time} UTC', path: '/dashboard/settings',
  },
  '05-security-vps-location': {
    tone: 'pending', icon: '05-security-vps-location',
    subject: 'Security alert · Sign-in outside the declared VPS location',
    title: 'Security alert · Sign-in outside the declared VPS location',
    body: 'A sign-in was detected outside the VPS location you declared. Declare a new location before you trade from it.',
    cta: 'Review activity', meta: 'Declared {declaredVpsCountry} · seen {country}', path: '/dashboard/settings',
  },
  '06-account-review-opened': {
    tone: 'success', icon: '06-account-review-opened', subject: 'Account review opened', title: 'Account review opened',
    body: 'We opened a risk review on your trading activity. New purchases and payout requests are paused while it runs. Trading is unaffected.',
    cta: 'View review', meta: '{violations} violation(s) · {accounts} account(s) · {date}', path: '/dashboard/accounts',
  },
  '07-rules-update': {
    tone: 'info', icon: '07-rules-update', subject: 'Rules update · version {version}', title: 'Rules update · version {version}',
    body: 'Our trading rules were updated. Review the changes before your next trade.',
    cta: 'View changes', meta: 'Effective {effectiveDate} · {n} change(s)', path: '/rules',
  },
  '08-security-settings-updated': {
    tone: 'pending', icon: '08-security-settings-updated', subject: 'Security settings updated', title: 'Security settings updated',
    body: '{what} was changed on your PFT account. If you did not make this change, reset your password immediately.',
    cta: 'View settings', meta: '{email} · {time} UTC', path: '/dashboard/settings',
  },
  '09-news-risk-warning': {
    tone: 'pending', icon: '09-news-risk-warning', subject: 'News risk warning · {displayId}', title: 'News risk warning · {displayId}',
    body: '{eventTitle} is due at {time} UTC and you hold an open position on {symbol}. New positions are blocked during the ±5 minute window.',
    cta: 'View position', meta: 'Account {displayId} · {symbol}', path: '/dashboard/terminal',
  },
  '10-news-window-violation': {
    tone: 'error', icon: '10-news-window-violation', subject: 'News-window violation · {displayId}', title: 'News-window violation · {displayId}',
    body: 'A position on {symbol} was opened inside the news window for {eventTitle}. Profit from that trade was annulled.',
    cta: 'View details', meta: 'Account {displayId} · violation {n}', path: '/dashboard/terminal',
  },
  '11-notifications-digest': {
    tone: 'success', icon: '11-notifications-digest', subject: 'Your PFT notifications', title: 'Your PFT notifications',
    body: 'You have {n} new notification(s) in your terminal.',
    cta: 'Open notifications', meta: '{n} item(s) · {date}', path: '/dashboard/terminal',
  },
  '12-account-closed': {
    tone: 'error', icon: '12-account-closed', subject: 'Account closed · {displayId} · {label}', title: 'Account closed · {displayId}',
    body: 'Your account was closed: {reason}',
    cta: 'View details', meta: 'Account {displayId} · {date}', path: '/dashboard/accounts',
  },
  '13-account-closed-inactivity': {
    tone: 'muted', icon: '13-account-closed-inactivity', subject: 'Account closed for inactivity · {displayId}',
    title: 'Account closed for inactivity',
    body: 'Your account was closed after {days} days without a closed trade.',
    cta: 'View details', meta: 'Account {displayId} · {date}', path: '/dashboard/accounts',
  },
  '14-code-registration': {
    tone: 'info', icon: '14-code-registration', subject: 'Your PFT account registration code',
    title: 'Your PFT account registration code',
    body: 'Use this code to finish creating your PFT account. It expires in 10 minutes.',
    cta: null, meta: 'Requested for {email} · expires in 10 minutes', path: '/login',
  },
  '15-code-signin': {
    tone: 'info', icon: '15-code-signin', subject: 'Your PFT sign-in code', title: 'Your PFT sign-in code',
    body: 'Use this code to sign in to your PFT account. It expires in 10 minutes.',
    cta: null, meta: 'Requested for {email} · expires in 10 minutes', path: '/login',
  },
  '16-code-verification': {
    tone: 'info', icon: '16-code-verification', subject: 'Your PFT verification code', title: 'Your PFT verification code',
    body: 'Use this code to confirm this request. It expires in 10 minutes.',
    cta: null, meta: 'Requested for {email} · expires in 10 minutes', path: '/login',
  },
  '17-password-reset': {
    tone: 'info', icon: '17-password-reset', subject: 'Reset your PFT trader password', title: 'Reset your PFT trader password',
    body: 'Choose a new password for your PFT trader login. The link expires in one hour.',
    cta: 'Reset password', meta: 'If you did not request this, ignore this email.', path: '/set-password',
  },
  '18-payment-pending': {
    tone: 'pending', icon: '18-payment-pending', subject: 'Complete your payment — {plan} ({orderId})',
    title: 'Complete your payment',
    body: 'Your challenge order is created and waiting for payment. Finish it to activate your account.',
    cta: 'Pay {total} now', meta: 'Order {orderId} · {plan}', path: '/dashboard/payouts',
  },
  '19-account-ready': {
    tone: 'success', icon: '19-account-ready', subject: 'Your {plan} account is ready — {displayId}',
    title: 'Your {plan} account is ready',
    body: 'Payment confirmed. Your account is live — login details and objectives are below.',
    cta: 'Open terminal', meta: 'Account {displayId} · {plan}', path: '/dashboard/terminal',
  },
  '20-order-filled': {
    tone: 'info', icon: '20-order-filled', subject: 'Order filled · {displayId}', title: 'Order filled',
    body: '{orderMessage}', cta: 'View position', meta: 'Account {displayId} · {time} UTC', path: '/dashboard/terminal',
  },
  '21-take-profit-hit': {
    tone: 'success', icon: '21-take-profit-hit', subject: 'Take profit hit · {symbol}', title: 'Take profit hit · {symbol}',
    body: 'Your position closed at take profit. {pnl} on {lots} lots.',
    cta: 'View details', meta: 'Account {displayId} · {time} UTC', path: '/dashboard/terminal',
  },
  '22-stop-loss-hit': {
    tone: 'error', icon: '22-stop-loss-hit', subject: 'Stop loss hit · {symbol}', title: 'Stop loss hit · {symbol}',
    body: 'Your position closed at stop loss. {pnl} on {lots} lots.',
    cta: 'View details', meta: 'Account {displayId} · {time} UTC', path: '/dashboard/terminal',
  },
  '23-position-closed': {
    tone: 'info', icon: '23-position-closed', subject: 'Position closed · {symbol}', title: 'Position closed · {symbol}',
    body: 'Your position was closed. {pnl} on {lots} lots.',
    cta: 'View details', meta: 'Account {displayId} · {time} UTC', path: '/dashboard/terminal',
  },
  '24-position-liquidated': {
    tone: 'pending', icon: '24-position-liquidated', subject: 'Position liquidated · {symbol}', title: 'Position liquidated · {symbol}',
    body: 'Your position was liquidated because equity reached the account limit.',
    cta: 'View details', meta: 'Account {displayId} · {time} UTC', path: '/dashboard/terminal',
  },
  '25-price-alert': {
    tone: 'info', icon: '25-price-alert', subject: 'Price alert · {symbol} {direction} {target}',
    title: 'Price alert · {symbol} {direction} {target}',
    body: '{symbol} is now {actual}, crossing the level you set. This is the only email for this alert.',
    cta: 'Open terminal', meta: 'Alert {alertId} · {time} UTC', path: '/dashboard/terminal',
  },
  '26-risk-rule-approaching': {
    tone: 'success', icon: '26-risk-rule-approaching', subject: 'Risk rule approaching limit · {displayId}',
    title: 'Risk rule approaching limit · {displayId}',
    body: 'Your {rule} rule is at {pct}% of its limit. {buffer} left.',
    cta: 'Open terminal', meta: 'Account {displayId} · {date}', path: '/dashboard/terminal',
  },
  '27-rule-violation-warning': {
    tone: 'info', icon: '27-rule-violation-warning', subject: 'Rule violation warning · {displayId} · {label}',
    title: 'Rule violation warning · {displayId}',
    body: 'A {label} was recorded on this account. A further violation closes the account.',
    cta: 'Review rules', meta: 'Account {displayId} · {date}', path: '/rules',
  },
  '28-inactivity-warning': {
    tone: 'pending', icon: '28-inactivity-warning', subject: 'Inactivity warning · {displayId}',
    title: 'Inactivity warning · {displayId}',
    body: 'No closed trades for {days} days. Accounts inactive for 90 days may be closed without a refund.',
    cta: 'Open terminal', meta: 'Account {displayId} · {date}', path: '/dashboard/terminal',
  },
}

export type CardValues = Record<string, string>

export type CardOptions = {
  values?: CardValues
  rows?: [string, string][]
  rowSections?: { heading?: string; rows: [string, string][] }[]
  legal?: string
  code?: string
  /** Labels whose values get a COPY chip (identifier fields only, never passwords). */
  copyable?: string[]
  /** Absolute URL override (invoice, reset link, set-password link, account-scoped terminal). */
  ctaUrl?: string
  /** Label override when the destination changes the action (breach reset button). */
  ctaLabel?: string
}

function fill(template: string, values: CardValues, encode: boolean): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key] ?? ''
    return encode ? escapeHtml(value) : value
  })
}

export function cardCopy(id: CardId, options: CardOptions = {}) {
  const card = CARDS[id]
  const values = options.values ?? {}
  const ctaLabel = options.ctaLabel ?? (card.cta ? fill(card.cta, values, false) : null)
  const ctaUrl = options.ctaUrl ?? `${appUrl()}${card.path}`
  return {
    id,
    tone: card.tone,
    subject: fill(card.subject, values, false),
    title: fill(card.title, values, false),
    body: fill(card.body, values, true),
    cta: ctaLabel ? { label: ctaLabel, url: ctaUrl } : undefined,
    meta: fill(card.meta, values, false),
  }
}

export function buildEmailCard(id: CardId, options: CardOptions = {}): string {
  const copy = cardCopy(id, options)
  return pftEmailShell({
    tone: copy.tone,
    icon: CARDS[id].icon,
    title: copy.title,
    body: `<p style="margin:0;">${copy.body}</p>`,
    ...(copy.cta ? { cta: copy.cta } : {}),
    ...(options.rows ? { rows: options.rows } : {}),
    ...(options.rowSections ? { rowSections: options.rowSections } : {}),
    ...(options.legal ? { legal: options.legal } : {}),
    ...(options.code ? { code: options.code } : {}),
    ...(options.copyable ? { copyable: options.copyable } : {}),
    meta: copy.meta,
  })
}
