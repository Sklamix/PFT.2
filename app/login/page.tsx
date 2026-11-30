import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { resolveSafeNextPath } from '@/lib/auth/safe-next-path'
import { getTraderSession } from '@/lib/trader/auth'
import { LoginForm } from './login-form'

export const metadata: Metadata = {
  title: 'Trader login — Professional Funded Trader',
  robots: { index: false, follow: false },
}

export default async function TraderLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ switch?: string; next?: string }>
}) {
  const { switch: switchAccount, next } = await searchParams
  if (switchAccount !== '1') {
    const session = await getTraderSession()
    if (session) redirect(resolveSafeNextPath(next, 'http://localhost', '/dashboard/terminal'))
  }
  return <LoginForm />
}
