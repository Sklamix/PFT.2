import { createHmac, randomInt } from 'crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendEmail, isDevMailpitActive } from '@/lib/email/resend'
import { isRateLimited } from '@/lib/trader/rate-limit'
import { buildEmailCard, cardCopy, type CardId } from '@/lib/email/cards'
import { clientIp } from '@/lib/security/client-ip'

const CODE_TTL_MS = 10 * 60_000
const RESEND_INTERVAL_MS = 60_000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const GENERIC_MESSAGE = 'If this email can use PFT sign-in, a code has been sent to it.'
type EmailCodePurpose = 'REGISTER' | 'LOGIN'

function codeHash(email: string, code: string, purpose: EmailCodePurpose) {
  const secret = process.env.TRADER_SESSION_SECRET
  if (!secret || secret.length < 16) throw new Error('TRADER_SESSION_SECRET is required to issue email login codes')
  return createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex')
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null)
    const email = body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : ''
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    }
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'Email sign-in requires a configured database.' }, { status: 503 })
    }
    if (!process.env.RESEND_API_KEY && !isDevMailpitActive()) {
      return NextResponse.json({ error: 'Email sign-in is temporarily unavailable.' }, { status: 503 })
    }
    // Per-IP cap on top of the per-email resend throttle: prevents using the
    // endpoint to email-bomb many addresses or burn the provider quota.
    if (await isRateLimited(`email-code-ip:${clientIp(request)}`, 30, 15 * 60_000)) {
      return NextResponse.json(
        { error: 'Too many code requests. Try again later.' },
        { status: 429, headers: { 'Retry-After': '900' } },
      )
    }

    const existingUser = await prisma.user.findUnique({ where: { email }, select: { role: true } })
    const isStaff = Boolean(existingUser && existingUser.role !== 'TRADER')
    const purpose: EmailCodePurpose = existingUser ? 'LOGIN' : 'REGISTER'

    const now = new Date()
    const existingCode = await prisma.emailLoginCode.findUnique({ where: { email } })
    if (existingCode && now.getTime() - existingCode.sentAt.getTime() < RESEND_INTERVAL_MS) {
      return NextResponse.json(
        { error: 'Please wait before requesting another code.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((RESEND_INTERVAL_MS - (now.getTime() - existingCode.sentAt.getTime())) / 1000)) } },
      )
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const hashedCode = codeHash(email, code, purpose)
    await prisma.emailLoginCode.upsert({
      where: { email },
      create: { email, codeHash: hashedCode, expiresAt: new Date(now.getTime() + CODE_TTL_MS), sentAt: now, attempts: 0 },
      update: { codeHash: hashedCode, expiresAt: new Date(now.getTime() + CODE_TTL_MS), sentAt: now, attempts: 0 },
    })

    // Staff emails never receive a trader code, but the row is still written so the
    // resend throttle and the response stay identical and a staff address cannot be
    // distinguished from a non-existent one.
    if (isStaff) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE })
    }

    const isRegistration = purpose === 'REGISTER'
    const card: CardId = isRegistration ? '14-code-registration' : '15-code-signin'
    const values = { email }
    const result = await sendEmail({
      to: email,
      subject: cardCopy(card, { values }).subject,
      text: `${cardCopy(card, { values }).title}: ${code}. Use this code to ${isRegistration ? 'finish creating your PFT account' : 'sign in to your PFT account'}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
      html: buildEmailCard(card, { values, code }),
      idempotencyKey: `pft-${purpose.toLowerCase()}-code-${hashedCode}`,
    })
    if (result.status !== 'SENT') {
      await prisma.emailLoginCode.deleteMany({ where: { email, codeHash: hashedCode } })
      console.error('Email login code was not sent', result.error)
      return NextResponse.json({ error: 'Unable to send an email code right now.' }, { status: 503 })
    }

    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE })
  } catch (error) {
    console.error('Email login code request failed', error)
    return NextResponse.json({ error: 'Unable to request a sign-in code right now.' }, { status: 500 })
  }
}
