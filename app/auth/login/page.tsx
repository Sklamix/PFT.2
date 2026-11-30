import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthPortal } from '@/components/auth/auth-portal'
import { resolveSafeNextPath } from '@/lib/auth/safe-next-path'
import { getTraderSession } from '@/lib/trader/auth'

export const metadata: Metadata = {
  title: 'Sign in — Professional Funded Trader',
  robots: { index: false, follow: false },
}

export default async function AuthLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ switch?: string; next?: string }>
}) {
  const { switch: switchAccount, next } = await searchParams
  if (switchAccount !== '1') {
    const session = await getTraderSession()
    if (session) {
      redirect(resolveSafeNextPath(next, 'http://localhost', '/dashboard/terminal'))
    }
  }
  return <AuthPortal />
}
