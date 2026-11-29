/** Offers with attribution history must be archived, never deleted. */
export function deletionBlocked(clicks: number, purchases: number): boolean {
  return clicks + purchases > 0
}

export const DELETION_HINT = 'Archive this offer instead — deleting it would drop its attribution history.'
