const FACTS = [
  { value: '24/5', label: 'Live feed' },
  { value: '1 s', label: 'Quote refresh on /m' },
  { value: '4', label: 'Order types' },
  { value: '14', label: 'Breach rules' },
] as const

/** Facts here come from the code and the rulebook — never from old mockups. */
export function MetricsStrip() {
  return (
    <div className="border-b border-white/5">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
        <dl className="grid grid-cols-2 divide-x divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-card/40 md:grid-cols-4 md:divide-y-0">
          {FACTS.map((fact) => (
            <div key={fact.label} className="px-5 py-6 sm:px-7">
              <dt className="font-mono text-2xl font-semibold tracking-tight text-white sm:text-3xl">{fact.value}</dt>
              <dd className="mt-2 text-[10px] uppercase tracking-[0.16em] text-slate-500">{fact.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
