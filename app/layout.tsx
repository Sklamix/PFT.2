import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { cookies, headers } from 'next/headers'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PFTIntroProvider } from '@/components/pft-intro/PFTIntroProvider'
import { ConsentBanner } from '@/components/consent/consent-banner'
import { isOpsHost } from '@/lib/admin/host-gate'
import { appUrl } from '@/lib/app-url'
import { CONSENT_COOKIE, hasOptionalConsent } from '@/lib/consent'
import './globals.css'

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  // Without this Next emits relative canonicals, which search tools reject.
  metadataBase: new URL(appUrl()),
  title: 'Professional Funded Trader (PFT) — Trade up to $25K in Simulated Capital',
  description:
    'Get funded with Professional Funded Trader. 1-Step and 2-Step evaluations up to $25,000 per account, 80% profit split, no time limits, and weekly payouts on the PFT terminal.',
  generator: 'v0.app',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#02040a',
}

async function readIntroShown(): Promise<boolean> {
  try {
    return (await cookies()).has('pft_intro')
  } catch {
    // Static export / prerender has no request cookies; default to not showing the intro.
    return true
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const store = await cookies()
  const consent = hasOptionalConsent(store.get(CONSENT_COOKIE)?.value)
  const onOpsHost = isOpsHost({
    host: (await headers()).get('host'),
    configuredOpsHost: process.env.OPS_HOST,
    nodeEnv: process.env.NODE_ENV,
  })
  // The brand intro writes a cookie, so it may only play after consent. The
  // operations desk gets neither banner nor marketing analytics.
  const introShown = onOpsHost || !consent || (await readIntroShown())

  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable} bg-background`}>
      <body className="antialiased">
        <TooltipProvider>
          <PFTIntroProvider initialShow={!introShown}>{children}</PFTIntroProvider>
        </TooltipProvider>
        {!onOpsHost ? <ConsentBanner /> : null}
        {consent && !onOpsHost && process.env.NODE_ENV === 'production' ? <Analytics /> : null}
      </body>
    </html>
  )
}
