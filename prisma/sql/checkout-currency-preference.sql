-- Remember the pay currency chosen at checkout for the next challenge purchase.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferredPayCurrency" TEXT;
