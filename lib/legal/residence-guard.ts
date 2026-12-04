/**
 * Residence gate for authenticated purchase paths.
 *
 * The country a trader declares is checked when the profile is saved and again
 * before a challenge invoice is created, but an invoice is not the only thing a
 * trader can buy: a paid reset and the "pay" action on a pending order both reach
 * NOWPayments too. Every route that can produce an invoice calls this helper so a
 * restricted resident cannot buy through a side door.
 *
 * It reads the *stored* country, not a request field, so the caller cannot pass a
 * permissive value. An account with no country on file is allowed through: the
 * profile guard blocks saving a restricted one, and pre-purchase profiles are
 * completed before checkout can succeed.
 */
import { prisma } from '@/lib/prisma'
import { residenceRestrictionError } from '@/lib/countries'

export async function residenceBlockForUser(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { country: true },
  })
  return residenceRestrictionError(user?.country)
}
