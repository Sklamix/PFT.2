'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { trackEvent } from '@/lib/analytics/track'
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
]

export function SiteHeader({ actions = true, terminal = false }: { actions?: boolean; terminal?: boolean }) {
  const [open, setOpen] = useState(false)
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
      <header className="sticky top-0 z-50 border-b border-white/5 bg-background/55 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 2xl:max-w-[1600px]">
          <BrandLogo href={terminal ? '/' : anchor('#top')} terminal={terminal} />

          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-1">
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
