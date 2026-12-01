import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextScrollDirection, shortestTurn } from '../components/home/hero-orbit-math'

test('ignores trackpad jitter', () => {
  const r = nextScrollDirection(100, 101, 1, 1000, 0)
  assert.equal(r.direction, 1)
  assert.equal(r.lastFlipAt, 0)
})

test('flips on a real direction change', () => {
  const r = nextScrollDirection(500, 480, 1, 1000, 0)
  assert.equal(r.direction, -1)
  assert.equal(r.lastFlipAt, 1000)
})

test('does not flip twice within the hold window', () => {
  const r = nextScrollDirection(480, 500, -1, 1100, 1000)
  assert.equal(r.direction, -1)
})

test('turns the short way round', () => {
  assert.ok(Math.abs(shortestTurn(179, -179) - 2) < 1e-9)
  assert.ok(Math.abs(shortestTurn(-90, 90) - 180) < 1e-9)
})
