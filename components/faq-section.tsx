'use client'

import { trackEvent } from '@/lib/analytics/track'
import { SectionHeading } from '@/components/section-heading'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

const FAQS = [
  {
    question: 'How fast do I get my credentials?',
    answer:
      'Instantly after payment clears. Your terminal access and account details land in your inbox, so you can place your first trade right away.',
  },
  {
    question: 'How much can I withdraw, and when?',
    answer:
      '80% of your profit, every 7 days. Each request is processed in 1–3 business days, in crypto or by bank wire.',
  },
  {
    question: 'Can I hold positions overnight and over the weekend?',
    answer:
      'Positions close at the session cut-off, so every account starts the next session flat. Forex and metals close at 22:00 London time and across the weekend; indices follow their exchange hours. A position left open past the cut-off counts as an overnight/weekend holding: the first one removes the profit from that position and places a 7-day payout hold, a second one closes the account.',
  },
  {
    question: 'What can I trade?',
    answer:
      'Forex at 1:100, indices and metals at 1:30, and crypto at 1:2 — all from the PFT Web Terminal.',
  },
  {
    question: 'What happens if I breach a limit?',
    answer:
      'You receive an email with the full details and a reset at 20% off within 2 days — a fresh start from Phase 1. The account closes at that point. The reset is limited to one per product every 30 days and is unavailable for frozen backup accounts or abuse-related breaches.',
  },
  {
    question: 'Is the fee refundable?',
    answer:
      'Your payment buys simulator access and the evaluation itself, delivered at purchase. The fee is non-refundable; optional add-ons follow the same policy.',
  },
  {
    question: 'When is KYC required?',
    answer:
      'You trade the evaluation first — KYC is requested once you pass, before funded credentials are issued. Have a government-issued ID and a proof of address dated within the last 90 days ready.',
  },
  {
    question: 'Which countries can join?',
    answer:
      'Traders from most countries are welcome. We do not serve residents of the United States or of sanctioned jurisdictions. The full list is in section 2 of the Terms of Service.',
  },
]

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      data-home-reveal
      className="relative overflow-hidden border-b border-white/5 py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_10%,rgba(37,99,235,0.14),transparent_50%)]" />
      <div className="pointer-events-none absolute -left-40 bottom-0 size-[30rem] rounded-full bg-highlight/10 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-50" />

      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:px-8 2xl:max-w-[1600px]">
        <div>
          <SectionHeading
            id="faq-heading"
            eyebrow="FAQ"
            title="Questions, answered."
            description="Can't find what you need? Contact our support desk."
            align="left"
          />
          <button
            type="button"
            onClick={() => {
              trackEvent('faq_contact_support')
              // The support widget is mounted at the page root; a DOM event keeps
              // this section free of a prop-drilled open callback.
              window.dispatchEvent(new CustomEvent('pft:support-open'))
            }}
            className="home-button mt-6 inline-flex h-11 items-center rounded-full border border-white/15 bg-white/[0.035] px-5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:border-primary/50 hover:bg-primary/10"
          >
            Contact support
          </button>
          <a
            href="/help"
            className="home-button mt-6 ml-3 inline-flex h-11 items-center rounded-full px-5 text-sm font-medium text-primary transition-colors hover:text-highlight"
          >
            All answers →
          </a>
        </div>
        <Accordion className="cosmic-card rounded-[1.75rem] px-5">
          {FAQS.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question} className="border-white/[0.07]">
              <AccordionTrigger
                onClick={() => trackEvent('faq_open', { question: faq.question })}
                className="py-5 text-base text-slate-200 hover:text-white hover:no-underline"
              >
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="pb-5 leading-relaxed text-slate-400">
                <p>{faq.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
