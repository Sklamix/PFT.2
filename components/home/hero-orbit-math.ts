/** Camera of the hero scene, components/home/hero-space-scene.tsx:404. */
export const HERO_CAMERA_Z = 8.4
export const RING_RADIUS = 2.62
export const RING_TILT_X = 0.18
export const RING_TILT_Z = -0.08
/** Atmosphere sphere radius that keeps the glow inside the tilted ring. */
export const ATMOSPHERE_RADIUS = 2.18

export function minProjectedRingRadius(scale: number, centerZ: number): number {
  const distance = HERO_CAMERA_Z - centerZ
  let minimum = Infinity
  for (let i = 0; i < 720; i += 1) {
    const angle = (i * Math.PI) / 360
    const x = RING_RADIUS * Math.cos(angle) * scale
    const y = RING_RADIUS * Math.sin(angle) * scale
    // Z tilt first, then X tilt — matches <group rotation={[x, 0, z]}.
    const x1 = x * Math.cos(RING_TILT_Z) - y * Math.sin(RING_TILT_Z)
    const y1 = x * Math.sin(RING_TILT_Z) + y * Math.cos(RING_TILT_Z)
    const y2 = y1 * Math.cos(RING_TILT_X)
    const z2 = y1 * Math.sin(RING_TILT_X)
    minimum = Math.min(minimum, Math.hypot(x1, y2) / (distance - z2))
  }
  return minimum
}

export function atmosphereProjectedRadius(scale: number, centerZ: number): number {
  const distance = HERO_CAMERA_Z - centerZ
  const radius = ATMOSPHERE_RADIUS * scale
  return Math.tan(Math.asin(radius / distance))
}

export type PlanetMode = 'hero' | 'focus' | 'detail'

export function nextScrollDirection(
  previousY: number,
  currentY: number,
  current: 1 | -1,
  now: number,
  lastFlipAt: number,
): { direction: 1 | -1; lastFlipAt: number } {
  const dy = currentY - previousY
  if (Math.abs(dy) < 2 || now - lastFlipAt < 140) return { direction: current, lastFlipAt }
  const next: 1 | -1 = dy > 0 ? 1 : -1
  return next === current
    ? { direction: current, lastFlipAt }
    : { direction: next, lastFlipAt: now }
}

export function shortestTurn(from: number, to: number): number {
  const delta = ((to - from) % 360 + 360) % 360
  return delta > 180 ? delta - 360 : delta
}
