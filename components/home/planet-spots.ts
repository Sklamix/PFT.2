export type PlanetSpotId = 'challenges' | 'rules' | 'payouts' | 'platforms' | 'faq'
export type PlanetMode = 'hero' | 'focus' | 'detail'

/** An in-page target a marker card can scroll to. `#terminal` is not a marker. */
export type PlanetTarget = `#${PlanetSpotId}` | '#terminal'

export type PlanetSpot = {
  id: PlanetSpotId
  label: string
  heading: string
  body: string
  ctaLabel: string
  href: PlanetTarget
  position: readonly [number, number, number]
}

/**
 * Latitude/longitude in degrees → a unit vector in the planet's local frame.
 * lat +90 is north, lon 0 faces the camera, lon +90 is the right limb.
 *
 * Hand-picked x/y/z triples used to drift into the same quadrant: challenges and
 * payouts ended up 44° apart, both on the right half, which reads as a cluster.
 * Lat/lon makes the spacing something you can actually reason about.
 */
function latLon(lat: number, lon: number): readonly [number, number, number] {
  const phi = (lat * Math.PI) / 180
  const theta = (lon * Math.PI) / 180
  return [Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta)]
}

/**
 * Every pair is at least 60° apart (the current minimum is 67.2°), and three
 * markers face the camera at rest. `scripts/planet-spots.test.ts` enforces both.
 */
export const PLANET_SPOTS: readonly PlanetSpot[] = [
  {
    id: 'challenges',
    label: 'Challenges',
    heading: 'Two-step evaluation, up to $25,000',
    body: 'Pass the evaluation, get the account. Up to $25,000 simulated capital and an 80% profit split on everything you earn.',
    ctaLabel: 'See the challenge',
    href: '#challenges',
    position: latLon(38, 10),
  },
  {
    id: 'rules',
    label: 'Evaluation Rules',
    heading: 'No time limit. Clear limits.',
    body: 'Zero time limits and no calendar pressure. Daily loss resets at 00:00 server time; overall drawdown is static or trailing. On funded accounts no single day may exceed 20% of total profit in a payout cycle.',
    ctaLabel: 'Read the rules',
    href: '#rules',
    position: latLon(-20, -55),
  },
  {
    id: 'payouts',
    label: 'Payout Proofs',
    heading: 'Payouts you can verify',
    body: 'Weekly payout cycle, 1–3 day payout review, and published proof of every disbursement — not promises.',
    ctaLabel: 'See payout proof',
    href: '#payouts',
    position: latLon(-30, 62),
  },
  {
    id: 'platforms',
    label: 'Trading Platforms',
    heading: 'Trade on PFT Web Terminal',
    body: 'Same charts, same execution, the same account. Instant credentials the moment your evaluation is passed.',
    ctaLabel: 'See the platform',
    // #platforms is the chip row inside the hero, not a section — the terminal
    // teaser is the thing this card is describing.
    href: '#terminal',
    position: latLon(5, 170),
  },
  {
    id: 'faq',
    label: 'FAQ',
    heading: 'The short answers',
    body: 'Trading days, scaling, payouts and the rules of the challenge — the short answers to what traders ask most.',
    ctaLabel: 'Open the FAQ',
    href: '#faq',
    position: latLon(50, -130),
  },
]
