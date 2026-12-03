import { writeFileSync } from 'node:fs'
import { buildEmailCard } from '@/lib/email/cards'
import { emailCodePlainText, escapeHtml } from '@/lib/email/pft-email'

const CODE = '629472'
const after = buildEmailCard('15-code-signin', { values: { email: 'trader@example.com' }, code: CODE })
const plain = `<p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#94a3b8;">${escapeHtml(emailCodePlainText(CODE))}</p>`
const before = after.replace(plain, '')
if (before === after) throw new Error('plain sentence was not found in the rendered email')

writeFileSync('docs/reports/email-code-before.html', before)
writeFileSync('docs/reports/email-code-after.html', after)
console.log('rendered before/after email previews')
