-- Admin-managed discount codes. Applied only through the reviewed production
-- migration executor; never via `prisma db push`.

CREATE TABLE IF NOT EXISTS "PromoCode" (
  "id"             TEXT PRIMARY KEY,
  "code"           TEXT NOT NULL,
  "kind"           TEXT NOT NULL,
  "value"          DECIMAL(12,2) NOT NULL,
  "maxRedemptions" INTEGER,
  "redeemedCount"  INTEGER NOT NULL DEFAULT 0,
  "perUserLimit"   INTEGER NOT NULL DEFAULT 1,
  "accountSizes"   INTEGER[] NOT NULL DEFAULT '{}',
  "challengeTypes" TEXT[]    NOT NULL DEFAULT '{}',
  "dailyLossTypes" INTEGER[] NOT NULL DEFAULT '{}',
  "startsAt"       TIMESTAMP(3),
  "endsAt"         TIMESTAMP(3),
  "active"         BOOLEAN NOT NULL DEFAULT true,
  "archivedAt"     TIMESTAMP(3),
  "createdById"    TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Prisma's @unique expects the plain column; the second index keeps codes
-- case-insensitively unique for admin input and lookups.
CREATE UNIQUE INDEX IF NOT EXISTS "PromoCode_code_key" ON "PromoCode" ("code");
CREATE UNIQUE INDEX IF NOT EXISTS "PromoCode_code_upper_key" ON "PromoCode" (UPPER("code"));

CREATE TABLE IF NOT EXISTS "PromoRedemption" (
  "id"        TEXT PRIMARY KEY,
  "promoId"   TEXT NOT NULL REFERENCES "PromoCode"("id") ON DELETE RESTRICT,
  "orderId"   TEXT NOT NULL UNIQUE REFERENCES "Order"("id") ON DELETE CASCADE,
  "userId"    TEXT NOT NULL,
  "amountOff" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "PromoRedemption_promoId_idx" ON "PromoRedemption" ("promoId");
CREATE INDEX IF NOT EXISTS "PromoRedemption_userId_idx" ON "PromoRedemption" ("userId");

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "promoCodeId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
