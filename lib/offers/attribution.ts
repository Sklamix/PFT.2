import type { Prisma, PrismaClient } from '@prisma/client'

/**
 * Promo-offer purchase attribution.
 *
 * Attribution is analytics, never fulfilment: it runs inside the paid-webhook
 * path, so it must not be able to fail a confirmed payment. The offer id comes
 * from a browser cookie (`pft_offer`), which the buyer controls, so it is
 * re-validated against the database before it is written — an unknown id is
 * ignored instead of tripping the foreign key. Every failure is logged and
 * swallowed.
 */
export async function recordOfferPurchase(
  prisma: PrismaClient | Prisma.TransactionClient,
  input: { offerId: string; orderId: string; userId: string; amount: Prisma.Decimal | number | string },
): Promise<boolean> {
  try {
    const offer = await prisma.promoOffer.findUnique({
      where: { id: input.offerId },
      select: { id: true },
    })
    if (!offer) return false

    await prisma.promoOfferEvent.create({
      data: {
        offerId: offer.id,
        kind: 'PURCHASE',
        userId: input.userId,
        orderId: input.orderId,
        amount: input.amount,
      },
    })
    return true
  } catch (error) {
    // P2002: the (orderId, kind) unique index already has this purchase, which
    // is the expected outcome for a retried IPN. Anything else is logged only.
    const code = (error as { code?: string } | null)?.code
    if (code !== 'P2002') {
      console.error('[pft offers] purchase attribution failed', input.orderId, error)
    }
    return false
  }
}
