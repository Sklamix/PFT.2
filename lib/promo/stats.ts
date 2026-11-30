/** Only settled purchases count toward "how many bought" in promo statistics. */
export const PAID_ORDER_STATUS = 'PAID' as const

export function isPaidOrderStatus(status: string): boolean {
  return status === PAID_ORDER_STATUS
}
