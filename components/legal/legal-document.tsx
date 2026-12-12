import type { ReactNode } from 'react'

export type LegalSection = {
  heading: string
  body: ReactNode
}

/**
 * Shared renderer for the public legal documents.
 *
 * Shared layout for the published legal documents. The text is owned by the
 * legal pages themselves; this component only guarantees a consistent, navigable
 * presentation across all five documents.
 */
export function LegalDocument({
  title,
  updated,
  intro,
  sections,
}: {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: {updated}</p>
      <p className="mt-6 text-base leading-relaxed text-muted-foreground">{intro}</p>

      <div className="mt-10 space-y-10">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">{section.heading}</h2>
            <div className="mt-3 space-y-4 text-sm leading-relaxed text-muted-foreground">{section.body}</div>
          </section>
        ))}
      </div>

      <div className="mt-14 border-t border-border pt-6 text-xs text-muted-foreground">
        <p>
          Professional Funded Trader Ltd · <a href="mailto:support@professionalfundedtrader.com" className="text-highlight underline-offset-2 hover:underline">support@professionalfundedtrader.com</a>
        </p>
      </div>
    </main>
  )
}
