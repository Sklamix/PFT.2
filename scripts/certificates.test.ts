import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Prisma } from '@prisma/client'
import { renderCertificateSvg, type CertificateRenderInput } from '../lib/certificates/render'
import { certificateAmountValue, payoutAmountValue, resolveAchievementDate } from '../lib/certificates/service'
import { TYPE_BODY, TYPE_TITLES } from '../lib/certificates/types'
import { isManualCertificate, manualDisplayMode, manualEventKey } from '../lib/certificates/admin-issue'

const base: CertificateRenderInput = {
  publicId: 'PFT-TEST1234',
  type: 'PHASE_1',
  displayName: 'Oleksandr Kovalenko',
  accountLabel: '$100,000 · 2-Step',
  amountLabel: null,
  achievedAt: '24 Nov 2028',
  status: 'VERIFIED',
}

test('all five types render their title and body copy', async () => {
  for (const type of ['PHASE_1', 'PHASE_2', 'FUNDED', 'PAYOUT', 'VERIFICATION'] as const) {
    const svg = await renderCertificateSvg({ ...base, type })
    assert.match(svg, /^<svg/)
    assert.match(svg, new RegExp(TYPE_TITLES[type]))
    for (const line of TYPE_BODY[type].split(' ').slice(0, 3)) assert.ok(svg.includes(line), `${type}: ${line}`)
  }
})

test('PAYOUT shows the amount instead of the fallback body text', async () => {
  const withAmount = await renderCertificateSvg({ ...base, type: 'PAYOUT', amountLabel: '$12,480.00' })
  assert.match(withAmount, /\$12,480\.00/)
  assert.doesNotMatch(withAmount, /for receiving a payout/)

  const withoutAmount = await renderCertificateSvg({ ...base, type: 'PAYOUT', amountLabel: null })
  assert.match(withoutAmount, /for receiving a payout/)
})

test('dynamic text is escaped and long names are clamped', async () => {
  const escaped = await renderCertificateSvg({ ...base, displayName: 'Dmytro & <Co>' })
  assert.match(escaped, /Dmytro &amp; &lt;Co&gt;/)
  assert.doesNotMatch(escaped, /&<Co>/)

  const long = await renderCertificateSvg({ ...base, displayName: 'Oleksandr Mykhailovych Kovalenko-Shevchenko' })
  assert.match(long, /textLength="760"/)
})

test('signature asset is cropped to a 601x412 banner', () => {
  const png = readFileSync('assets/certificates/signature.png')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  assert.ok(Math.abs(width - 601) <= 2)
  assert.ok(Math.abs(height - 412) <= 2)
  assert.ok(Math.abs(width / height - 1.45) <= 0.05)
})

test('signature sits on the line without crossing it', async () => {
  const svg = await renderCertificateSvg(base)
  const match = /<image href="data:image\/png;base64,[^"]+" x="470" y="(\d+)" width="240" height="(\d+)"/.exec(svg)
  assert.ok(match)
  const y = Number(match![1])
  const height = Number(match![2])
  assert.ok(y + height <= 880)
})

test('REVOKED adds the badge without moving the name', async () => {
  const verified = await renderCertificateSvg(base)
  const revoked = await renderCertificateSvg({ ...base, status: 'REVOKED' })
  assert.doesNotMatch(verified, /REVOKED/)
  assert.match(revoked, /REVOKED/)
  for (const svg of [verified, revoked]) assert.match(svg, /y="584"/)
})

test('SVG embeds the Inter font and the signed image', async () => {
  const svg = await renderCertificateSvg(base)
  assert.match(svg, /font-family:'PFT Cert'/)
  assert.match(svg, /data:font\/woff2;base64,/)
  assert.match(svg, /data:image\/png;base64,/)
  assert.match(svg, /width="1500" height="1000"/)
})

test('payout amount uses the paid amount when present', () => {
  assert.equal(payoutAmountValue({ amount: new Prisma.Decimal(12480), paidAmount: null }), '$12,480.00')
  assert.equal(payoutAmountValue({ amount: new Prisma.Decimal(100), paidAmount: new Prisma.Decimal(250.5) }), '$250.50')
})

test('a payout certificate falls back to the amount captured at issuance', () => {
  // Linked payout wins — it is the financial record.
  assert.equal(
    certificateAmountValue({
      amount: new Prisma.Decimal(999),
      payout: { amount: new Prisma.Decimal(100), paidAmount: null },
    }),
    '$100.00',
  )
  // Manual certificate: no payout row, so the stored amount is used.
  assert.equal(certificateAmountValue({ amount: new Prisma.Decimal(3000), payout: null }), '$3,000.00')
  // Nothing known — never print $0.00.
  assert.equal(certificateAmountValue({ amount: null, payout: null }), null)
  assert.equal(certificateAmountValue({ amount: new Prisma.Decimal(0), payout: null }), null)
})

test('manual issuance produces unique keys and safe display modes', () => {
  const first = manualEventKey('FUNDED', '1111')
  const second = manualEventKey('FUNDED', '2222')
  assert.notEqual(first, second)
  assert.ok(isManualCertificate(first))
  assert.equal(isManualCertificate('account-id'), false)
  assert.equal(manualDisplayMode({ legalName: 'Маркіян Руденко', certificateNameConsentAt: new Date() }), 'KYC')
  assert.equal(manualDisplayMode({ legalName: 'Маркіян Руденко', certificateNameConsentAt: null }), 'PROFILE')
})

test('payout achievement date prefers paidAt over requestedAt', async () => {
  const requestedAt = new Date('2026-01-01T00:00:00.000Z')
  const paidAt = new Date('2026-02-15T00:00:00.000Z')
  const date = await resolveAchievementDate({
    type: 'PAYOUT',
    issuedAt: new Date('2026-03-01T00:00:00.000Z'),
    accountId: null,
    payout: { amount: new Prisma.Decimal(1), paidAmount: null, network: 'USDT_TRC20', paidAt, approvedAt: null, requestedAt },
    user: { name: 'Test', legalName: null, certificateNameConsentAt: null, kycVerifiedAt: null },
  })
  assert.equal(date.toISOString(), paidAt.toISOString())
})
