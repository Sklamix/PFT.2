import { SectionHeading } from '@/components/section-heading'

const QUESTIONS = [
  {
    q: 'Is it the same account as my challenge?',
    a: 'Yes. The terminal opens on the same evaluation or Funded account — same balance, same positions, same rules.',
  },
  {
    q: 'Do I need to install anything?',
    a: 'No. It opens in the browser. On a phone you can add it to the Home Screen to open it full-screen without the browser bar.',
  },
  {
    q: 'Does it work on a tablet?',
    a: 'Yes. iPhone, iPad and Android tablets use the same mobile terminal, and the layout adapts to the larger screen.',
  },
  {
    q: 'Are the quotes live?',
    a: 'They come from the market feed with the provider timestamp attached. The mobile quotes list refreshes about once a second.',
  },
  {
    q: 'Can I trade from my phone and watch from desktop?',
    a: 'Yes. Both open the same account, so positions and risk figures stay in sync when you switch devices.',
  },
] as const

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="relative border-b border-white/5 py-24 sm:py-32">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeading id="faq-heading" eyebrow="Questions" title="Before you open it." />
        <div className="mt-12 flex flex-col gap-3">
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="group rounded-2xl border border-white/[0.08] bg-card/40 px-5 py-4">
              <summary className="cursor-pointer list-none text-sm font-medium text-white marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight">
                {q}
                <span className="float-right text-slate-500 transition-transform group-open:rotate-45 motion-reduce:transition-none motion-reduce:transform-none" aria-hidden="true">＋</span>
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
