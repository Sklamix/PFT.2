'use client'

import { useEffect, useRef } from 'react'

import { nextScrollDirection, shortestTurn } from './hero-orbit-math'

export function ScrollCraft({ dimmed }: { dimmed: boolean }) {
  const laneRef = useRef<HTMLDivElement>(null)
  const craftRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const sectionRef = useRef<HTMLElement | null>(null)
  const laneWidthRef = useRef(0)
  const offsetRef = useRef(0)
  const velocityRef = useRef(0)
  const periodRef = useRef(0)
  const pausedRef = useRef(false)
  const draggingRef = useRef(false)
  const reducedRef = useRef(false)
  const directionRef = useRef<1 | -1>(1)
  const lastFlipAtRef = useRef(0)
  const lastYRef = useRef(0)
  const headingRef = useRef(90)
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; lastX: number; lastAt: number; lastDx: number; lastElapsed: number; axis: 'x' | 'y' | null } | null>(null)


  useEffect(() => {
    const lane = laneRef.current
    if (!lane) return
    const section = lane.closest('section')
    sectionRef.current = section
    const path = pathRef.current
    if (!path) return

    const updateLaneWidth = () => {
      const width = lane.getBoundingClientRect().width
      laneWidthRef.current = width
      if (width < 72) lane.style.display = 'none'
      else lane.style.display = ''
    }
    const resizeObserver = new ResizeObserver(updateLaneWidth)
    resizeObserver.observe(lane)
    updateLaneWidth()

    const reducedMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedRef.current = reducedMedia.matches
    const onReducedChange = (event: MediaQueryListEvent) => { reducedRef.current = event.matches }
    reducedMedia.addEventListener('change', onReducedChange)

    const measure = () => {
      const first = lane.querySelector('ul')
      const second = lane.querySelectorAll('ul')[1]
      if (!first || !second) return
      const length = second.offsetLeft - first.offsetLeft
      if (length > 0) periodRef.current = length
    }
    measure()
    const resizeObserver2 = new ResizeObserver(measure)
    if (lane.querySelectorAll('ul')[0]) resizeObserver2.observe(lane.querySelectorAll('ul')[0])
    if (lane.querySelectorAll('ul')[1]) resizeObserver2.observe(lane.querySelectorAll('ul')[1])

    let intersectionVisible = true
    let pageVisible = !document.hidden
    const onScroll = () => {
      const y = window.scrollY
      const result = nextScrollDirection(lastYRef.current, y, directionRef.current, performance.now(), lastFlipAtRef.current)
      directionRef.current = result.direction
      lastFlipAtRef.current = result.lastFlipAt
      lastYRef.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    lastYRef.current = window.scrollY

    const intersectionObserver = new IntersectionObserver((entries) => {
      intersectionVisible = entries.some((entry) => entry.isIntersecting)
    }, { threshold: 0 })
    if (section) intersectionObserver.observe(section)

    const onVisibility = () => { pageVisible = !document.hidden }
    document.addEventListener('visibilitychange', onVisibility)

    const onPointerDown = (event: PointerEvent) => {
      if (!craftRef.current) return
      draggingRef.current = false
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastAt: performance.now(),
        lastDx: 0,
        lastElapsed: 0,
        axis: null,
      }
      try { (event.target as Element).setPointerCapture?.(event.pointerId) } catch { /* ignore */ }
    }
    const onPointerMove = (event: PointerEvent) => {
      const dragState = dragRef.current
      if (!dragState || dragState.pointerId !== event.pointerId) return
      const totalX = event.clientX - dragState.startX
      const totalY = event.clientY - dragState.startY
      if (dragState.axis === null) {
        if (Math.hypot(totalX, totalY) < 6) return
        dragState.axis = Math.abs(totalY) > Math.abs(totalX) ? 'y' : 'x'
      }
      if (dragState.axis === 'y') return
      draggingRef.current = true
      const now = performance.now()
      const dx = event.clientX - dragState.lastX
      const dt = Math.max((now - dragState.lastAt) / 1000, 1 / 120)
      dragState.lastX = event.clientX
      dragState.lastAt = now
      dragState.lastDx = dx
      dragState.lastElapsed = dt
      offsetRef.current -= dx
      const velocity = -dx / dt
      velocityRef.current = Math.max(-1600, Math.min(1600, velocity))
    }
    const onPointerUp = (event: PointerEvent) => {
      const dragState = dragRef.current
      if (!dragState || dragState.pointerId !== event.pointerId) return

      draggingRef.current = false
      dragRef.current = null
      try { (event.target as Element).releasePointerCapture?.(event.pointerId) } catch { /* ignore */ }
    }
    lane.addEventListener('pointerdown', onPointerDown)
    lane.addEventListener('pointermove', onPointerMove)
    lane.addEventListener('pointerup', onPointerUp)
    lane.addEventListener('pointercancel', onPointerUp)

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        velocityRef.current = 600
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        velocityRef.current = -600
      }
    }
    lane.addEventListener('keydown', onKey)

    const onEnter = () => { pausedRef.current = true }
    const onLeave = () => { pausedRef.current = false }
    lane.addEventListener('pointerenter', onEnter)
    lane.addEventListener('pointerleave', onLeave)
    lane.addEventListener('focusin', onEnter)
    lane.addEventListener('focusout', onLeave)

    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (intersectionVisible && pageVisible && laneWidthRef.current >= 72) {
        const rect = section?.getBoundingClientRect()
        const progress = rect ? Math.max(0, Math.min(1, -rect.top / Math.max(rect.height, 1))) : 0
        const length = periodRef.current
        const targetPoint = path.getPointAtLength(progress * (length || 0))
        const nextPoint = path.getPointAtLength(Math.min((progress * (length || 0)) + 2, length || 0))
        const rectSvg = path.ownerSVGElement?.getBoundingClientRect()
        const toPx = (p: DOMPoint) => ({
          x: rectSvg ? (p.x / 100) * rectSvg.width : p.x,
          y: rectSvg ? (p.y / 1000) * rectSvg.height : p.y,
        })
        const a = toPx(targetPoint)
        const b = toPx(nextPoint)
        const tangentDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
        const targetHeading = tangentDeg + 90 + (directionRef.current === -1 ? 180 : 0)
        const delta = shortestTurn(headingRef.current, targetHeading)
        const alpha = reducedRef.current ? 1 : 1 - Math.exp(-11 * dt)
        headingRef.current += delta * alpha

        const cruise = draggingRef.current ? 0 : pausedRef.current ? 5.5 : (reducedRef.current ? 0 : 22)
        offsetRef.current += (velocityRef.current + cruise) * dt
        velocityRef.current *= Math.exp(-2.4 * dt)
        if (Math.abs(velocityRef.current) < 1) velocityRef.current = 0
        if (length > 0) offsetRef.current = ((offsetRef.current % length) + length) % length

        const craft = craftRef.current
        if (craft) {
          craft.style.transform = `translate3d(${a.x}px, ${a.y}px, 0) rotate(${headingRef.current}deg) translate(-50%, -50%)`
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
      lane.removeEventListener('pointerdown', onPointerDown)
      lane.removeEventListener('pointermove', onPointerMove)
      lane.removeEventListener('pointerup', onPointerUp)
      lane.removeEventListener('pointercancel', onPointerUp)
      lane.removeEventListener('keydown', onKey)
      lane.removeEventListener('pointerenter', onEnter)
      lane.removeEventListener('pointerleave', onLeave)
      lane.removeEventListener('focusin', onEnter)
      lane.removeEventListener('focusout', onLeave)
      intersectionObserver.disconnect()
      resizeObserver.disconnect()
      resizeObserver2.disconnect()
      reducedMedia.removeEventListener('change', onReducedChange)
    }
  }, [dimmed])

  if (typeof window !== 'undefined' && window.innerWidth < 1024) return null

  return (
    <div
      ref={laneRef}
      aria-hidden="true"
      className="hero-craft-lane pointer-events-none absolute inset-y-0 left-0 z-[27] transition-opacity duration-300"
      style={{ width: 'var(--craft-lane)', opacity: dimmed ? 0 : 1 }}
    >
      <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 1000" preserveAspectRatio="none">
        <path
          ref={pathRef}
          d="M 50 30 C 18 180, 84 330, 48 500 S 18 780, 54 970"
          fill="none"
          stroke="#38bdf8"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeDasharray="3 7"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div ref={craftRef} className="absolute left-0 top-0 will-change-transform">
        <svg width="34" height="46" viewBox="0 0 34 46" className="craft-flame">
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
