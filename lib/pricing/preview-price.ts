/**
 * Discount previews must mirror the price checkout will actually charge.
 * The canonical list is a reset fallback only — never a preview source.
 */
export function priceFromPricingRow(rowPrice: number | null): number | null {
  if (rowPrice == null || !Number.isFinite(rowPrice)) return null
  return rowPrice
}
