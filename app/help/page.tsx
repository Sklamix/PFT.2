import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { HelpHub } from '@/components/help/help-hub'
import { SupportLaunchWidget } from '@/components/support/launch-widget'
import { HELP_QUESTIONS, HELP_STATS } from '@/lib/help/faq-content'

export const metadata: Metadata = {
  title: 'Help Center — Professional Funded Trader',
  description:
    'Answers to the questions traders ask most: profit targets, daily loss and drawdown, news windows, overnight holding, payouts, KYC, account limits and add-ons — traced to the PFT evaluation rulebook.',
  alternates: { canonical: '/help' },
  openGraph: {
    title: 'PFT Help Center',
    description:
      'Every rule, every limit, every payout condition — answered from the evaluation rulebook.',
    type: 'website',
  },
}

/** FAQPage structured data, built from the same source the page renders. */
function FaqJsonLd() {
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HELP_QUESTIONS.map((question) => ({
      '@type': 'Question',
      name: question.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: [question.answer, ...(question.points ?? [])].join(' '),
      },
    })),
  }

  return (
    <script
      type="application/ld+json"
      // Static, self-authored content — no user input reaches this string.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}

export default function HelpPage() {
  return (
    <>
      <FaqJsonLd />
      <SiteHeader />
      <HelpHub />
      <p className="sr-only">
        Rules version {HELP_STATS.version}, effective {HELP_STATS.effective}. {HELP_STATS.answers} answers
        across {HELP_STATS.topics} topics.
      </p>
      <SiteFooter />
      <SupportLaunchWidget />
    </>
  )
}
