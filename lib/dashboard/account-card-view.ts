/** Card density follows the number of visible accounts — never hide accounts to keep a layout. */
export type AccountCardDensity = 'hero' | 'standard' | 'compact'

export function densityFor(count: number): AccountCardDensity {
  if (count <= 1) return 'hero'
  if (count <= 4) return 'standard'
  return 'compact'
}
