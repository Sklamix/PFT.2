import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Check, Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Shared building blocks for the three product presentation pages. */

export function ProductSubnav({
  label,
  meta,
  href = '/#challenges',
  cta = 'Start challenge',
}: {
  label: string
  meta: string
  href?: string
  cta?: string
}) {
  return (
    <div className="sticky top-16 z-30 border-b border-white/10 bg-background/85 backdrop-blur-2xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <p className="flex min-w-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-slate-400">
          <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span className="truncate">{label}</span>
          <span className="hidden text-slate-600 sm:inline">·</span>
          <span className="hidden truncate sm:inline">{meta}</span>
        </p>
        <Link
          href={href}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition hover:border-primary hover:bg-primary/20"
        >
          {cta}
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

export function ProductHero({
  eyebrow,
  badge,
  title,
  lead,
  image,
  imageAlt,
  children,
}: {
  eyebrow: string
  badge?: string
  title: string
  lead: string
  image: string
  imageAlt: string
  children?: ReactNode
}) {
  return (
    <section className="relative isolate overflow-hidden border-b border-white/10 bg-background">
      <link rel="preload" as="image" href={image.replace(/\.webp$/, '-640.webp')} media="(max-width: 640px)" fetchPriority="high" />
      <link rel="preload" as="image" href={image.replace(/\.webp$/, '-1200.webp')} media="(min-width: 641px) and (max-width: 1200px)" />
      <link rel="preload" as="image" href={image} media="(min-width: 1201px)" />
      {/* LCP element. The repo disables next/image globally for the static APK
          export, so serve hand-built WebP variants via <picture> instead of
          shipping the 1536px original to a phone. */}
      <picture className="pointer-events-none absolute inset-0 -z-10">
        <source media="(max-width: 640px)" srcSet={image.replace(/\.webp$/, '-640.webp')} />
        <source media="(max-width: 1200px)" srcSet={image.replace(/\.webp$/, '-1200.webp')} />
        <img
          src={image}
          alt={imageAlt}
          fetchPriority="high"
          className="h-full w-full object-cover object-right opacity-55 sm:opacity-75"
        />
      </picture>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/95 to-background/10"
      />
      <div className="mx-auto flex min-h-[600px] max-w-6xl flex-col justify-center px-4 py-24 sm:px-6 lg:px-8">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        {badge ? (
          <span className="mt-5 w-fit rounded-full border border-highlight/40 bg-highlight/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-highlight">
            {badge}
          </span>
        ) : null}
        <h1 className="mt-5 max-w-3xl text-balance text-[clamp(2.6rem,6vw,5.25rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-white">
          {title}
        </h1>
        <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-slate-300 sm:text-lg">{lead}</p>
        {children ? <div className="mt-9 flex flex-wrap items-center gap-3">{children}</div> : null}
      </div>
    </section>
  )
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-primary-foreground shadow-[0_0_36px_-12px_rgba(59,130,246,0.95)] transition hover:brightness-110"
    >
      {children}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

export function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-6 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-200 transition hover:border-primary/50 hover:bg-primary/5"
    >
      {children}
      <ArrowUpRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

export function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
  className,
}: {
  id: string
  eyebrow: string
  title: string
  lead?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} className={cn('scroll-mt-32 border-b border-white/5 py-20 sm:py-28', className)}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        <h2 className="mt-3 max-w-3xl text-balance text-[clamp(1.9rem,4vw,3.2rem)] font-semibold leading-tight tracking-[-0.035em] text-white">
          {title}
        </h2>
        {lead ? <p className="mt-5 max-w-3xl text-[16px] leading-relaxed text-slate-300">{lead}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  )
}

export function MetricGrid({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <article key={item.label} className="rounded-2xl border border-white/10 bg-card/70 p-5 backdrop-blur-sm">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">{item.label}</p>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-white">{item.value}</p>
          {item.note ? <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{item.note}</p> : null}
        </article>
      ))}
    </div>
  )
}

export function RuleTable({
  head,
  rows,
  caption,
}: {
  head: string[]
  rows: string[][]
  caption?: string
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-card/50">
      {caption ? (
        <p className="border-b border-white/5 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
          {caption}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-white/[0.04]">
              {head.map((cell) => (
                <th
                  key={cell}
                  scope="col"
                  className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.join('|')} className="border-t border-white/5">
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th
                      key={`${row[0]}-${index}`}
                      scope="row"
                      className="px-4 py-3 text-left align-top font-medium text-slate-300"
                    >
                      {cell}
                    </th>
                  ) : (
                    <td
                      key={`${row[0]}-${index}`}
                      className="px-4 py-3 align-top font-mono tabular-nums text-slate-200"
                    >
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'success'
  title: string
  children: ReactNode
}) {
  const Icon = tone === 'warning' ? TriangleAlert : tone === 'success' ? Check : Info
  return (
    <aside
      className={cn(
        'flex gap-3 rounded-2xl border px-5 py-4 text-[14px] leading-relaxed',
        tone === 'warning'
          ? 'border-amber-500/30 bg-amber-500/[0.06] text-amber-100/90'
          : tone === 'success'
            ? 'border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-100/90'
            : 'border-primary/30 bg-primary/[0.06] text-slate-200',
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold text-white">{title}</p>
        <div className="mt-1.5">{children}</div>
      </div>
    </aside>
  )
}

export function Steps({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="grid gap-3 lg:grid-cols-3">
      {items.map((item, index) => (
        <li key={item.title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
          <p className="font-mono text-[11px] font-semibold text-primary">0{index + 1}</p>
          <h3 className="mt-3 text-[15px] font-semibold text-white">{item.title}</h3>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{item.body}</p>
        </li>
      ))}
    </ol>
  )
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="mx-auto max-w-4xl divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-card/50">
      {items.map((item) => (
        <details key={item.q} className="group px-5 py-4 open:bg-white/[0.02]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-white marker:hidden">
            {item.q}
            <span
              aria-hidden="true"
              className="font-mono text-lg leading-none text-primary transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-slate-400">{item.a}</p>
        </details>
      ))}
    </div>
  )
}

export function CrossLinks({
  items,
}: {
  items: { href: string; eyebrow: string; title: string; body: string }[]
}) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="group rounded-2xl border border-white/10 bg-card/60 p-5 transition hover:border-primary/50 hover:bg-primary/[0.04]"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">{item.eyebrow}</p>
          <p className="mt-3 flex items-center justify-between gap-2 text-[16px] font-semibold text-white">
            {item.title}
            <ArrowUpRight className="size-4 shrink-0 text-slate-500 transition group-hover:text-primary" aria-hidden="true" />
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{item.body}</p>
        </Link>
      ))}
    </div>
  )
}

export function FinalCta({
  title,
  body,
  href = '/#challenges',
  label = 'Choose your account size',
}: {
  title: string
  body: string
  href?: string
  label?: string
}) {
  return (
    <section className="border-t border-white/10 bg-gradient-to-b from-primary/[0.07] to-background py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-balance text-3xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">{title}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-slate-300">{body}</p>
        <div className="mt-9 flex justify-center">
          <PrimaryLink href={href}>{label}</PrimaryLink>
        </div>
      </div>
    </section>
  )
}
