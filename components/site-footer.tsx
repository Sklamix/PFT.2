import { BrandLogo } from '@/components/brand-logo'

// Anchors are absolute: the footer renders on /help, /rules and the legal pages too, where a
// bare "#challenges" scrolls nowhere.
const COLUMNS = [
  {
    title: 'Programs',
    links: [
      { label: '1-Step Challenge', href: '/#challenges' },
      { label: '2-Step Evaluation', href: '/#challenges' },
      { label: 'Compare models', href: '/compare' },
      { label: 'Scaling Plan', href: '/#challenges' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Evaluation Rules', href: '/rules' },
      { label: 'Payouts', href: '/rules#payouts' },
      { label: 'Help Center', href: '/help' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Terminal', href: '/terminal' },
      { label: 'Trader Portal', href: '/dashboard' },
      { label: 'Risk disclaimer', href: '/#disclaimer' },
      { label: 'Contact', href: 'mailto:support@professionalfundedtrader.com' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of Service', href: '/legal/terms' },
      { label: 'Privacy Policy', href: '/legal/privacy' },
      { label: 'Risk Disclosure', href: '/legal/risk-disclosure' },
      { label: 'AML / KYC Policy', href: '/legal/aml-kyc' },
      { label: 'Refund Policy', href: '/legal/refund-policy' },
    ],
  },
]

export function SiteFooter({ terminal = false }: { terminal?: boolean }) {
  return (
    <footer data-home-reveal className="relative overflow-hidden border-t border-white/5 bg-[#02040a]">
      <span className="pointer-events-none absolute inset-x-[12%] top-0 h-px bg-linear-to-r from-transparent via-primary/60 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(37,99,235,0.16),transparent_55%)]" />
      <div className="pointer-events-none absolute -bottom-40 left-1/2 size-[42rem] -translate-x-1/2 rounded-full border border-primary/10" />
      <div className="pointer-events-none absolute inset-0 cosmic-stars opacity-40" />

      <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-10 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div className="flex flex-col gap-5">
            <BrandLogo href={terminal ? '/' : '#top'} />
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              Professional Funded Trader provides simulated trading evaluations and performance-based rewards for skilled
              traders worldwide.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">{column.title}</h3>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a href={link.href} className="text-sm text-slate-400 transition-colors hover:text-white">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div id="disclaimer" className="mt-14 rounded-2xl border border-white/10 bg-white/[0.025] p-5 backdrop-blur-md">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-300">Risk disclaimer</h3>
          <div className="mt-3 flex flex-col gap-3 text-xs leading-relaxed text-slate-500">
            <p>
              All accounts provided by Professional Funded Trader are demo accounts with simulated funds, and all trading
              activity takes place in a simulated environment. PFT is not a broker, does not accept deposits, and does not
              provide investment advice, custody, or brokerage services. Payouts are performance rewards based on simulated
              trading results and are funded by the company.
            </p>
            <p>
              Trading leveraged products such as Forex, CFDs, indices and cryptocurrencies involves substantial risk and may
              not be suitable for all individuals. Past simulated performance is not indicative of future results. Services
              are not available in jurisdictions where they would be contrary to local law or regulation.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 Professional Funded Trader Ltd. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
