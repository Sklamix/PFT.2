import { redirect } from 'next/navigation'

import { SupportDesk } from '@/components/admin/support-desk'
import { StaffPushToggle } from '@/components/support/staff-push-toggle'
import { getAdminSession } from '@/lib/admin/auth'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Support Desk — Professional Funded Trader',
  robots: { index: false, follow: false },
}

export default async function StaffPage() {
  const session = await getAdminSession()
  if (!session) redirect('/admin/login?next=/staff')

  return (
    <main className="min-h-dvh bg-background px-3 pt-3 pb-6 text-foreground">
      <div className="mx-auto flex max-w-[1800px] justify-end">
        <StaffPushToggle />
      </div>
      <div className="mx-auto mt-2 max-w-[1800px]">
        <SupportDesk role={session.role} userId={session.sub} />
      </div>
    </main>
  )
}
