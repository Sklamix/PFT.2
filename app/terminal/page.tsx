import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PlerdyScript } from '@/components/analytics/plerdy'
import { ViewTracker } from '@/components/analytics/view-tracker'
import { TerminalHero } from '@/components/terminal-page/hero'
import { MetricsStrip } from '@/components/terminal-page/metrics-strip'
import { WorkspaceSection } from '@/components/terminal-page/workspace'
import { MobileSection } from '@/components/terminal-page/mobile-section'
import { FeaturesSection } from '@/components/terminal-page/features'
import { FaqSection } from '@/components/terminal-page/faq'
import { TerminalFinalCta } from '@/components/terminal-page/final-cta'

export const metadata: Metadata = {
  title: 'PFT Terminal — the desk you actually trade on',
  description:
    'Explore the PFT terminal: chart, order ticket, live risk guards and payout clock in one workspace, in the browser and on your phone.',
  openGraph: {
    title: 'PFT Terminal — the desk you actually trade on',
    description:
      'Chart, order ticket, live risk guards and payout clock in one workspace, in the browser and on your phone.',
    url: '/terminal',
    type: 'website',
  },
  alternates: { canonical: '/terminal' },
}

export default function TerminalPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <TerminalHero />
        <MetricsStrip />
        <WorkspaceSection />
        <ViewTracker id="workspace" event="terminal_page_view" />
        <MobileSection />
        <FeaturesSection />
        <FaqSection />
        <TerminalFinalCta />
      </main>
      <SiteFooter />
      <PlerdyScript />
    </>
  )
}
