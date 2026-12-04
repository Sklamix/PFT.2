'use client'

import { useEffect, useRef } from 'react'

import { nextScrollDirection, shortestTurn } from './hero-orbit-math'

/**
 * A long wavy road down the page. The lane is absolutely positioned inside the
 * home-page wrapper and is exactly as tall as the distance to #final-cta, so
 * the path is drawn in document coordinates — it scrolls with the sections
 * instead of being a one-screen rail.
 */
const WAVES = 30
const START = 8
const END = 980
const STEP = (END - START) / WAVES

const CRAFT_PATH = (() => {
  let d = `M 50 ${START}`
  for (let index = 0; index < WAVES; index += 1) {
    const y = START + index * STEP
    d += ` C 28 ${(y + STEP * 0.25).toFixed(1)}, 72 ${(y + STEP * 0.75).toFixed(1)}, 50 ${(y + STEP).toFixed(1)}`
  }
  // U-turn just above #final-cta: down-left, around, back up. The end tangent
  // points up-left, so the ship finishes facing the way it came from.
  d += ' C 30 984, 22 996, 40 1000 C 58 1004, 64 1000, 50 992'
  return d
})()

export function ScrollCraft() {
  const laneRef = useRef<HTMLDivElement>(null)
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
    const wrapper = lane.parentElement
    if (!wrapper) return

    const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncReduced = () => { reducedRef.current = reducedMedia.matches }
    syncReduced()
    reducedMedia.addEventListener('change', syncReduced)

    lastYRef.current = window.scrollY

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

    const endEl = document.getElementById('final-cta')
    let endScroll = 1

    const measureEnd = () => {
      if (!endEl) return
      const wrapperTop = wrapper.getBoundingClientRect().top + window.scrollY
      const endTop = endEl.getBoundingClientRect().top + window.scrollY
      // The lane ends where the final card starts; the path's y=1000 is that
      // point, so the U-turn sits just above "Ready to start?".
      lane.style.height = `${Math.max(0, endTop - wrapperTop)}px`
      endScroll = Math.max(1, endTop - window.innerHeight * 0.65)
    }
    measureEnd()
    window.addEventListener('resize', measureEnd, { passive: true })
    window.addEventListener('load', measureEnd)
    void document.fonts.ready.then(measureEnd)
    // Sections settle after fonts/images; the lane must grow with the page,
    // otherwise the ship runs past the end of the road and disappears.
    const bodyObserver = new ResizeObserver(measureEnd)
    bodyObserver.observe(document.body)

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

      if (pageVisible && laneWidth >= 72 && svg) {
        const progress = Math.max(0, Math.min(1, window.scrollY / endScroll))
        const distance = progress * total

        const point = path.getPointAtLength(distance)
        const atEnd = distance >= total - 0.5
        const sample = path.getPointAtLength(atEnd ? total - 2 : Math.min(distance + 2, total))
        const svgRect = svg.getBoundingClientRect()
        const scaleX = svgRect.width / 100
        const scaleY = svgRect.height / 1000

        // At the very end the forward sample would be the same point (zero
        // vector) and the ship would snap to a default angle. Look backwards
        // there so the U-turn tangent is preserved.
        const tangent = atEnd
          ? Math.atan2((point.y - sample.y) * scaleY, (point.x - sample.x) * scaleX)
          : Math.atan2((sample.y - point.y) * scaleY, (sample.x - point.x) * scaleX)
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
      window.removeEventListener('load', measureEnd)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reducedMedia.removeEventListener('change', syncReduced)
      resizeObserver.disconnect()
      bodyObserver.disconnect()
    }
  }, [])

  return (
    <div
      ref={laneRef}
      aria-hidden="true"
      className="hero-craft-lane pointer-events-none absolute top-0 left-0 z-[27] hidden transition-opacity duration-300 lg:block"
      style={{ width: 'var(--craft-lane)' }}
    >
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

      <div ref={craftRef} className="absolute top-0 left-0 origin-top-left will-change-transform">
        <svg width="36" height="48" viewBox="0 0 34 46" className="craft-flame">
          <path d="M17 16 L2 27 L2 31 L17 25 L32 31 L32 27 Z" fill="#93c5fd" />
          <path d="M17 3 C20 9 21 20 21 29 L13 29 C13 20 14 9 17 3 Z" fill="#e0f2fe" />
          <ellipse cx="17" cy="12" rx="2.2" ry="4" fill="#38bdf8" />
          <path d="M17 29 C12.5 36 14 42 17 46 C20 42 21.5 36 17 29 Z" fill="#38bdf8" opacity="0.45" />
          <path d="M17 30 C15.4 34 16 38 17 42 C18 38 18.6 34 17 30 Z" fill="#bae6fd" />
        </svg>
      </div>
    </div>
  )
}
