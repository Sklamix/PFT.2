import { appUrl } from '@/lib/email/account-credentials'
import { sendEmail, type EmailResult } from '@/lib/email/resend'
import { buildEmailCard, cardCopy } from '@/lib/email/cards'

export function setPasswordUrl(token: string) {
  return `${appUrl()}/set-password?token=${encodeURIComponent(token)}`
}

export function sendPasswordResetEmail(to: { email: string; name: string }, token: string): Promise<EmailResult> {
  const link = setPasswordUrl(token)
  return sendEmail({
    to: to.email,
    subject: cardCopy('17-password-reset').subject,
    text: [
      `Hi ${to.name},`,
      '',
      'Choose a new password for your PFT trader login. The link expires in one hour:',
      link,
      '',
      'If you did not request this, ignore this email.',
    ].join('\n'),
    html: buildEmailCard('17-password-reset', {
      ctaUrl: link,
      legal: `Button not working? Copy this link into your browser:\n${link}`,
    }),
  })
}
