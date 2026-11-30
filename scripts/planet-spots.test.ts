import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PLANET_SPOTS } from '../components/home/planet-spots'

const angle = (a: readonly number[], b: readonly number[]) => {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI
}

test('every planet marker is a unit vector', () => {
  for (const spot of PLANET_SPOTS) {
    const length = Math.hypot(...spot.position)
    assert.ok(Math.abs(length - 1) < 1e-6, `${spot.id} is not normalised (${length})`)
  }
})

test('no two planet markers sit closer than 60 degrees', () => {
  for (let i = 0; i < PLANET_SPOTS.length; i += 1) {
    for (let j = i + 1; j < PLANET_SPOTS.length; j += 1) {
      const gap = angle(PLANET_SPOTS[i].position, PLANET_SPOTS[j].position)
      assert.ok(
        gap >= 60,
        `${PLANET_SPOTS[i].id} and ${PLANET_SPOTS[j].id} are ${gap.toFixed(1)}deg apart`,
      )
    }
  }
})

test('at least three markers face the camera at rest', () => {
  const visible = PLANET_SPOTS.filter((spot) => spot.position[2] > 0.1)
  assert.ok(visible.length >= 3, `only ${visible.length} markers are in front`)
})

test('the platforms card points at the terminal section, not a chip row', () => {
  const platforms = PLANET_SPOTS.find((spot) => spot.id === 'platforms')
  assert.equal(platforms?.href, '#terminal')
})
