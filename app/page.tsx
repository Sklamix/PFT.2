import { SiteHeader } from '@/components/site-header'
import { Hero } from '@/components/hero'
import { HowItWorks } from '@/components/how-it-works'
import { PayoutProofs } from '@/components/payout-proofs'
import { ChallengeCalculator } from '@/components/challenge-calculator'
import { FeaturesBento } from '@/components/features-bento'
import { RulesSection } from '@/components/rules-section'
import { TerminalTeaser } from '@/components/terminal-teaser'
import { FaqSection } from '@/components/faq-section'
import { FinalCta } from '@/components/final-cta'
import { SiteFooter } from '@/components/site-footer'
import { HomeMotion } from '@/components/home-motion'
import { ScrollCraft } from '@/components/home/scroll-craft'
import { ViewTracker } from '@/components/analytics/view-tracker'
import { PlerdyScript } from '@/components/analytics/plerdy'
import { SupportLaunchWidget } from '@/components/support/launch-widget'

export default function Page() {
  return (
    <>
      <PlerdyScript />
      <SiteHeader />
      <HomeMotion>
        <div className="relative">
          <main>
            <Hero />
            <TerminalTeaser />
            <ViewTracker id="challenges" event="pricing_section_view" />
            <HowItWorks />
            <PayoutProofs />
            <ChallengeCalculator />
            <FeaturesBento />
            <RulesSection />
            <FaqSection />
            <FinalCta />
          </main>
          <ScrollCraft />
        </div>
        <SiteFooter />
      </HomeMotion>
      <SupportLaunchWidget />
    </>
  )
}
