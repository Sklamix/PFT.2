'use client'

import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function PhoneStage({ children }: { children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const base = useRef({ x: -4, y: -16 })
  const current = useRef({ x: -4, y: -16 })
  const drag = useRef<{ id: number; x: number; y: number; bx: number; by: number } | null>(null)
  const reduced = useRef(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { reduced.current = media.matches }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const sway = reduced.current ? 0 : Math.sin(now * 0.00035) * 5
      const tx = clamp(base.current.x, -12, 12)
      const ty = clamp(base.current.y + sway, -34, 34)
      current.current.x += (tx - current.current.x) * (1 - Math.exp(-8 * dt))
      current.current.y += (ty - current.current.y) * (1 - Math.exp(-8 * dt))
      if (body.current) {
        body.current.style.transform =
          `rotateX(${current.current.x}deg) rotateY(${current.current.y}deg)`
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      bx: base.current.x,
      by: base.current.y,
    }
  }
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    base.current.y = clamp(d.by + (event.clientX - d.x) * 0.16, -32, 32)
    if (event.pointerType === 'mouse') {
      base.current.x = clamp(d.bx - (event.clientY - d.y) * 0.1, -12, 12)
    }
  }
  const onUp = () => { drag.current = null }

  return (
    <div
      role="img"
      aria-label="PFT terminal preview on an iPhone 18 Pro Max — drag to rotate"
      className="phone-stage relative mx-auto w-full max-w-[340px] select-none"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div ref={body} className="phone-stage__body [transform-style:preserve-3d] will-change-transform" aria-hidden="true">
        {children}
      </div>
    </div>
  )
}
