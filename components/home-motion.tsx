'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export function HomeMotion({ children }: { children: ReactNode }) {
  const scopeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scope = scopeRef.current
    if (!scope) return

    const addVisible = (target: HTMLElement) => target.classList.add('is-visible')
    const targets = scope.querySelectorAll<HTMLElement>('[data-home-reveal]')
    if (!('IntersectionObserver' in window)) {
      targets.forEach(addVisible)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          addVisible(entry.target as HTMLElement)
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )

    function register(target: HTMLElement) {
      if (target.dataset.revealBound === '1' || target.classList.contains('is-visible')) return
      target.dataset.revealBound = '1'
      observer.observe(target)
    }
    function registerAll(root: ParentNode) {
      root.querySelectorAll<HTMLElement>('[data-home-reveal]:not(.is-visible)').forEach(register)
    }

    scope.classList.add('home-motion-ready')
    registerAll(scope)

    // Sections that mount after /api/stats resolves were never observed, leaving
    // them at opacity:0 while still occupying their full height.
    const mutation = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return
          if (node.matches('[data-home-reveal]')) register(node)
          else registerAll(node)
        })
      }
    })
    mutation.observe(scope, { childList: true, subtree: true })

    // Reveal is decoration, never a visibility condition: anything still hidden
    // after 1.5s becomes visible regardless of observer timing.
    const safety = window.setTimeout(() => {
      scope.querySelectorAll<HTMLElement>('[data-home-reveal]').forEach((target) => {
        if (!target.classList.contains('is-visible')) {
          addVisible(target)
          observer.unobserve(target)
        }
      })
    }, 1500)

    return () => {
      observer.disconnect()
      mutation.disconnect()
      window.clearTimeout(safety)
    }
  }, [])

  return (
    <div ref={scopeRef} className="home-motion-scope">
      {children}
    </div>
  )
}
