import { SectionHeading } from '@/components/section-heading'
import { DEMO } from './demo-data'
import { WorkspaceDemo } from './workspace-demo'

function WindowBar() {
  return (
    <div className="flex items-center gap-3 border-b border-white/10 bg-black/30 px-4 py-3">
      <span className="flex gap-1.5" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-rose-500/80" />
        <span className="size-2.5 rounded-full bg-amber-400/80" />
        <span className="size-2.5 rounded-full bg-cyan-400/80" />
      </span>
      <p className="min-w-0 flex-1 truncate text-center font-mono text-[10px] text-slate-500">
        portal.professionalfundedtrader.com/m/trade?account={DEMO.accountId}
      </p>
      <span className="w-12" aria-hidden="true" />
    </div>
  )
}

export function WorkspaceSection() {
  return (
    <section id="workspace" aria-labelledby="workspace-heading" className="relative overflow-hidden border-b border-white/5 py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(85,214,232,0.10),transparent_55%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <SectionHeading
          id="workspace-heading"
          align="left"
          eyebrow="The workspace"
          title="Everything on one screen. Nothing you have to close."
          description="Chart, ticket, positions, risk and the payout clock share one layout, so a trade never costs you four tabs. This is a screenshot of the real interface."
        />

        <div className="home-card cosmic-card mt-12 overflow-hidden rounded-[1.75rem] shadow-[0_60px_160px_-70px_rgba(59,130,246,0.75)]">
          <WindowBar />
          <WorkspaceDemo />
        </div>
      </div>
    </section>
  )
}
