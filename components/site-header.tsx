'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  BookOpen,
  ChevronDown,
  HelpCircle,
  Layers,
  Menu,
  Monitor,
  Snowflake,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { trackEvent } from '@/lib/analytics/track'
import { CHALLENGES, FROZEN_BACKUP_RATE } from '@/lib/challenges'
import { usePublicStats } from '@/lib/stats/use-public-stats'
import { cn } from '@/lib/utils'

/**
 * `wide` marks links that only fit once the header has room for them: six items
 * plus two buttons wrap onto a second line between 1024 and 1279px. Such links
 * stay in the mobile menu and appear in the desktop bar from xl up.
 */
const NAV_LINKS: ReadonlyArray<{ label: string; href: string; wide?: boolean }> = [
  { label: 'Challenges', href: '#challenges' },
  { label: 'Evaluation Rules', href: '#rules' },
  { label: 'Payouts', href: '#payouts' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Terminal', href: '/terminal', wide: true },
  { label: 'Help', href: '/help' },
  { label: 'FAQs', href: '#faq' },
]

type ProductEntry = {
  label: string
  subtitle: string
  href: string
  icon: LucideIcon
}

type ProductGroup = { label: string; entries: ReadonlyArray<ProductEntry> }

/** Single source of truth for both the desktop dropdown and the mobile sheet. */
const PRODUCT_GROUPS: ReadonlyArray<ProductGroup> = [
  {
    label: 'Evaluations',
    entries: [
      {
        label: CHALLENGES['one-step'].label,
        subtitle: '10% target · 4% daily loss · one phase',
        href: '/challenges/one-step',
        icon: Zap,
      },
      {
        label: CHALLENGES['two-step'].label,
        subtitle: '8% / 5% targets · 3% or 5% daily · 4 min days',
        href: '/challenges/two-step',
        icon: Layers,
      },
    ],
  },
  {
    label: 'Add-ons',
    entries: [
      {
        label: 'Frozen Backup',
        subtitle: `+${Math.round(FROZEN_BACKUP_RATE * 100)}% reserve · activates if the primary breaches`,
        href: '/challenges/frozen-backup',
        icon: Snowflake,
      },
    ],
  },
  {
    label: 'Explore',
    entries: [
      { label: 'Terminal', subtitle: 'Preview the chart before buying', href: '/terminal', icon: Monitor },
      { label: 'Evaluation Rules', subtitle: 'Drawdowns, consistency and payouts', href: '/rules', icon: BookOpen },
      { label: 'FAQs', subtitle: 'Answers before purchase', href: '#faq', icon: HelpCircle },
    ],
  },
]

export function SiteHeader({ actions = true, terminal = false }: { actions?: boolean; terminal?: boolean }) {
  const [open, setOpen] = useState(false)
  const [productsOpen, setProductsOpen] = useState(false)
  const [showStickyCta, setShowStickyCta] = useState(false)
  // One observer drives both CTAs: the desktop header button mirrors the hero
  // button's visibility, while the floating mobile button keeps its scroll gate.
  const [heroCtaVisible, setHeroCtaVisible] = useState(true)
  const { proofs, certificates } = usePublicStats()
  // In-page anchors only resolve on the landing page; elsewhere they point home.
  const pathname = usePathname()
  const anchor = (href: string) => (href.startsWith('#') && pathname !== '/' ? `/${href}` : href)

  // The Payouts entry only exists while there is something public to verify.
  const navLinks = NAV_LINKS.filter(
    (link) => link.href !== '#payouts' || proofs.count > 0 || certificates.length > 0,
  )

  useEffect(() => {
    const heroCta = document.querySelector('[data-hero-cta]')
    const rect = heroCta?.getBoundingClientRect()
    let ctaVisible = Boolean(rect && rect.top < window.innerHeight && rect.bottom > 0)

    const update = () => {
      setHeroCtaVisible(ctaVisible)
      setShowStickyCta(window.scrollY > 120 && !ctaVisible)
    }

    if (!heroCta) {
      setHeroCtaVisible(false)
      setShowStickyCta(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        ctaVisible = entries[0]?.isIntersecting ?? false
        update()
      },
      { threshold: 0.01 },
    )

    observer.observe(heroCta)
    window.addEventListener('scroll', update, { passive: true })
    update()

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update)
    }
  }, [])

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-card/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
          <BrandLogo href={terminal ? '/' : anchor('#top')} terminal={terminal} />

          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              <li>
                <DropdownMenu
                  onOpenChange={(isOpen) => {
                    setProductsOpen(isOpen)
                    if (isOpen) trackEvent('nav_products_open')
                  }}
                >
                  <DropdownMenuTrigger
                    openOnHover={false}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500 transition-colors hover:bg-white/5 hover:text-white motion-reduce:transition-none"
                  >
                    Products
                    <ChevronDown
                      className={cn(
                        'size-3 transition-transform duration-200 motion-reduce:transition-none',
                        productsOpen && 'rotate-180',
                      )}
                      aria-hidden="true"
                    />
                  </DropdownMenuTrigger>
                  {/* DropdownMenuContent portals to the body (components/ui/dropdown-menu.tsx),
                      so it overlays the hero above the sticky header; the z-[60] mobile
                      floating CTA deliberately stays above the portal's z-50 layer. */}
                  <DropdownMenuContent
                    align="start"
                    sideOffset={10}
                    className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-card/95 p-2 text-foreground shadow-2xl backdrop-blur-xl"
                  >
                    {PRODUCT_GROUPS.map((group, groupIndex) => (
                      <DropdownMenuGroup key={group.label}>
                        {groupIndex > 0 ? <DropdownMenuSeparator className="my-1 bg-white/10" /> : null}
                        <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                          {group.label}
                        </DropdownMenuLabel>
                        {group.entries.map((entry) => (
                          <DropdownMenuItem
                            key={entry.label}
                            render={
                              <a
                                href={anchor(entry.href)}
                                onClick={() =>
                                  trackEvent('nav_product_click', { label: entry.label, href: anchor(entry.href) })
                                }
                              />
                            }
                            className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-foreground hover:bg-white/5"
                          >
                            <entry.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                            <span className="flex min-w-0 flex-col">
                              <span className="text-[13px] font-semibold">{entry.label}</span>
                              <span className="text-[11px] leading-snug text-muted-foreground">{entry.subtitle}</span>
                            </span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
              {navLinks.map((link) => (
                <li key={link.href} className={link.wide ? 'hidden xl:block' : undefined}>
                  <a
                    href={anchor(link.href)}
                    className="whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500 transition-colors hover:bg-white/5 hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {actions ? (
            <div className="flex items-center gap-3">
              <a
                href={anchor('#challenges')}
                onClick={() => trackEvent('sticky_cta_click')}
                aria-hidden={heroCtaVisible}
                tabIndex={heroCtaVisible ? -1 : 0}
                className={cn(
                  'home-button hidden h-10 items-center justify-center rounded-full bg-primary px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground shadow-[0_0_28px_-12px_rgba(59,130,246,0.9)] transition-all duration-300 hover:brightness-110 motion-reduce:transition-none lg:inline-flex',
                  heroCtaVisible
                    ? 'pointer-events-none translate-y-1 opacity-0'
                    : 'translate-y-0 opacity-100',
                )}
              >
                Start challenge
              </a>
              <a
                href="/auth/login"
                className="home-button hidden h-10 items-center px-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-white lg:inline-flex"
              >
                Log in
              </a>
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-controls="mobile-nav"
                className="inline-flex size-9 items-center justify-center rounded-md border border-border text-foreground lg:hidden"
              >
                {open ? <X className="size-4" /> : <Menu className="size-4" />}
                <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
              </button>
            </div>
          ) : null}
        </div>

        {actions ? (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className={cn('border-t border-border bg-background lg:hidden', open ? 'block' : 'hidden')}
          >
            <ul className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6 2xl:max-w-[1600px]">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={anchor(link.href)}
                    onClick={() => setOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              {PRODUCT_GROUPS.map((group) => (
                <li key={group.label} className="mt-2 border-t border-white/10 pt-2">
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {group.label}
                  </p>
                  <ul>
                    {group.entries.map((entry) => (
                      <li key={entry.label}>
                        <a
                          href={anchor(entry.href)}
                          onClick={() => {
                            trackEvent('nav_product_click', { label: entry.label, href: anchor(entry.href) })
                            setOpen(false)
                          }}
                          className="flex min-h-10 items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-white/5"
                        >
                          <entry.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm font-semibold text-foreground">{entry.label}</span>
                            <span className="text-[11px] leading-snug text-muted-foreground">{entry.subtitle}</span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>
      {actions ? (
        <a
          href={anchor('#challenges')}
          onClick={() => trackEvent('sticky_cta_click')}
          aria-hidden={!showStickyCta}
          tabIndex={showStickyCta ? 0 : -1}
          className={cn(
            // Price from ChallengePricing: 2-STEP / 10,000 / 3% = $43 (the default matrix selection).
            'home-floating-cta group fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] inline-flex h-12 items-center gap-2 rounded-full border border-primary/40 bg-card/90 px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_8px_32px_-10px_rgba(59,130,246,0.9)] backdrop-blur-xl transition-all duration-300 hover:border-primary hover:bg-primary/15 lg:hidden',
            showStickyCta ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
          )}
        >
          $10k · $43 — Start <span className="transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span>
        </a>
      ) : null}
    </>
  )
}
