'use client'

import { useEffect, useRef } from 'react'

import { nextScrollDirection, shortestTurn } from './hero-orbit-math'

/**
 * Five full waves in a 0 0 100 1000 viewBox. Each segment starts and ends on
 * x=50, so the tangent is continuous at the joints.
 */
const CRAFT_PATH =
  'M 50 90 ' +
  'C 24 150, 76 210, 50 270 ' +
  'C 24 330, 76 390, 50 450 ' +
  'C 24 500, 76 535, 50 560 ' +
  // U-turn: left arc down, back up on the right
  'C 30 572, 22 596, 40 604 ' +
  'C 58 612, 66 588, 50 574'

export function ScrollCraft({ dimmed }: { dimmed: boolean }) {
  const laneRef = useRef<HTMLDivElement>(null)
  const clipRef = useRef<HTMLDivElement>(null)
  const craftRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const headingRef = useRef(180)
  const directionRef = useRef<1 | -1>(1)
  const lastFlipAtRef = useRef(0)
  const lastYRef = useRef(0)
  const reducedRef = useRef(false)

  useEffect(() => {
    const lane = laneRef.current
    const path = pathRef.current
    if (!lane || !path) return

    const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncReduced = () => { reducedRef.current = reducedMedia.matches }
    syncReduced()
    reducedMedia.addEventListener('change', syncReduced)

    lastYRef.current = window.scrollY

    // Not display:none. A display-hidden lane has width 0, and ResizeObserver
    // would never see its real width again after a resize back to desktop.
    let laneWidth = 0
    const measure = () => {
      laneWidth = lane.getBoundingClientRect().width
      lane.style.visibility = laneWidth < 72 ? 'hidden' : ''
    }
    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(lane)

    let pageVisible = !document.hidden
    const onVisibilityChange = () => { pageVisible = !document.hidden }
    document.addEventListener('visibilitychange', onVisibilityChange)

    // Flight ends when the top of the final card reaches 65% of the viewport.
    const endEl = document.getElementById('final-cta')
    let endScroll = 1
    const measureEnd = () => {
      if (!endEl) return
      const top = endEl.getBoundingClientRect().top + window.scrollY
      endScroll = Math.max(1, top - window.innerHeight * 0.65)
    }
    measureEnd()
    window.addEventListener('resize', measureEnd, { passive: true })
    void document.fonts.ready.then(measureEnd)

    const onScroll = () => {
      const y = window.scrollY
      const result = nextScrollDirection(
        lastYRef.current,
        y,
        directionRef.current,
        performance.now(),
        lastFlipAtRef.current,
      )
      directionRef.current = result.direction
      lastFlipAtRef.current = result.lastFlipAt
      lastYRef.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    const svg = path.ownerSVGElement
    const total = path.getTotalLength()
    let frame = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      // Progress comes from page scroll, not the hero; the road runs to the
      // final card, then fades out gently instead of clipping.
      const progress = Math.max(0, Math.min(1, window.scrollY / endScroll))
      const afterEnd = Math.max(0, window.scrollY - endScroll)
      const fade = 1 - Math.min(1, afterEnd / (window.innerHeight * 0.45))
      if (clipRef.current) clipRef.current.style.opacity = String(pageVisible ? fade : 0)

      if (pageVisible && laneWidth >= 72 && svg) {
        const distance = progress * total

        const point = path.getPointAtLength(distance)
        const ahead = path.getPointAtLength(Math.min(distance + 2, total))
        const svgRect = svg.getBoundingClientRect()
        const scaleX = svgRect.width / 100
        const scaleY = svgRect.height / 1000

        // Tangent in pixels: the viewBox is stretched on Y, so angles cannot
        // be read straight from viewBox coordinates.
        const tangent = Math.atan2(
          (ahead.y - point.y) * scaleY,
          (ahead.x - point.x) * scaleX,
        )
        const flip = directionRef.current === -1 && progress > 0.02
        const target = (tangent * 180) / Math.PI + 90 + (flip ? 180 : 0)
        const alpha = reducedRef.current ? 1 : 1 - Math.exp(-11 * dt)
        headingRef.current += shortestTurn(headingRef.current, target) * alpha

        if (craftRef.current) {
          craftRef.current.style.transform =
            `translate3d(${point.x * scaleX}px, ${point.y * scaleY}px, 0) ` +
            `rotate(${headingRef.current}deg) translate(-50%, -50%)`
        }
      }

      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measureEnd)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reducedMedia.removeEventListener('change', syncReduced)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <div
      ref={laneRef}
      aria-hidden="true"
      className="hero-craft-lane pointer-events-none fixed inset-y-0 left-0 z-[27] hidden transition-opacity duration-300 lg:block"
      style={{ width: 'var(--craft-lane)', opacity: dimmed ? 0 : 1 }}
    >
      <div ref={clipRef} className="absolute inset-0">
        <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 1000" preserveAspectRatio="none">
          <path
            d={CRAFT_PATH}
            fill="none"
            stroke="#38bdf8"
            strokeOpacity="0.1"
            strokeWidth="7"
            vectorEffect="non-scaling-stroke"
          />
          <path
            ref={pathRef}
            d={CRAFT_PATH}
            fill="none"
            stroke="#7dd3fc"
            strokeOpacity="0.3"
            strokeWidth="1"
            strokeDasharray="2 8"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div ref={craftRef} className="absolute left-0 top-0 origin-top-left will-change-transform">
          <svg width="30" height="40" viewBox="0 0 34 46" className="craft-flame">
            <path d="M17 16 L2 27 L2 31 L17 25 L32 31 L32 27 Z" fill="#93c5fd" />
            <path d="M17 3 C20 9 21 20 21 29 L13 29 C13 20 14 9 17 3 Z" fill="#e0f2fe" />
            <ellipse cx="17" cy="12" rx="2.2" ry="4" fill="#38bdf8" />
            <path d="M17 29 C12.5 36 14 42 17 46 C20 42 21.5 36 17 29 Z" fill="#38bdf8" opacity="0.45" />
            <path d="M17 30 C15.4 34 16 38 17 42 C18 38 18.6 34 17 30 Z" fill="#bae6fd" />
          </svg>
        </div>
      </div>
    </div>
  )
}
