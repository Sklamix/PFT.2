import type { Metadata, Viewport } from 'next'

import { MobileGuard } from '@/components/mobile/MobileGuard'
import '@/components/mobile/mobile-design.css'

export const metadata: Metadata = {
  title: 'PFT Terminal',
  appleWebApp: {
    capable: true,
    title: 'PFT Terminal',
    statusBarStyle: 'black-translucent',
  },
}

export const viewport: Viewport = {
  themeColor: '#02040a',
  width: 'device-width',
  initialScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  colorScheme: 'dark',
}

export default function MobileLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="m-app">
      <MobileGuard>
        <main className="pt-[env(safe-area-inset-top)]">{children}</main>
      </MobileGuard>
    </div>
  )
}
