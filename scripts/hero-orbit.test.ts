import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ATMOSPHERE_RADIUS, atmosphereProjectedRadius, minProjectedRingRadius } from '../components/home/hero-orbit-math'

test('atmosphere stays inside the tilted ring on every scene depth and zoom', () => {
  for (const centerZ of [-0.8, -0.55, -0.45]) {
    for (const scale of [0.7, 0.9, 1, 1.2, 1.4]) {
      const glow = atmosphereProjectedRadius(scale, centerZ)
      const ring = minProjectedRingRadius(scale, centerZ)
      assert.ok(glow < ring * 0.98, `glow leaks at z=${centerZ} scale=${scale}: ${glow.toFixed(4)} >= ${ring.toFixed(4)}`)
    }
  }
})

test('glow remains a rim, not a haze', () => {
  assert.ok(ATMOSPHERE_RADIUS > 2.1 && ATMOSPHERE_RADIUS < 2.25)
})
