import { PrismaClient } from '@prisma/client'
import { PRICE_LIST } from '@/lib/pricing/price-list'

const prisma = new PrismaClient()

async function main() {
  for (const row of PRICE_LIST) {
    await prisma.challengePricing.upsert({
      where: {
        accountSize_challengeType_dailyLossType: {
          accountSize: row.accountSize,
          challengeType: row.challengeType,
          dailyLossType: row.dailyLossType,
        },
      },
      create: row,
      // Existing database prices are the source of truth; never overwrite them.
      update: {},
    })
  }
  console.info(`Ensured ${PRICE_LIST.length} challenge prices exist (existing prices were preserved).`)
}

main()
  .catch((error) => {
    console.error('Failed to seed challenge prices', error)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
