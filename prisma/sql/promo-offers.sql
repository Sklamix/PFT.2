-- Promo offers shown in the trader sidebar. Idempotent; safe to re-run.
DO $$
BEGIN
  CREATE TYPE "PromoOfferEventKind" AS ENUM ('CLICK', 'PURCHASE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "PromoOffer" (
  "id"          TEXT NOT NULL DEFAULT gen_random_uuid(),
  "title"       TEXT NOT NULL,
  "body"        TEXT,
  "ctaLabel"    TEXT NOT NULL DEFAULT 'Learn more',
  "targetUrl"   TEXT NOT NULL,
  "tone"        TEXT NOT NULL DEFAULT 'blue',
  "startsAt"    TIMESTAMP(3),
  "endsAt"      TIMESTAMP(3),
  "active"      BOOLEAN NOT NULL DEFAULT false,
  "sortOrder"   INTEGER NOT NULL DEFAULT 0,
  "archivedAt"  TIMESTAMP(3),
  "createdById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PromoOffer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PromoOfferEvent" (
  "id"        TEXT NOT NULL DEFAULT gen_random_uuid(),
  "offerId"   TEXT NOT NULL,
  "kind"      "PromoOfferEventKind" NOT NULL,
  "userId"    TEXT,
  "orderId"   TEXT,
  "amount"    DECIMAL(18,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PromoOfferEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PromoOfferEvent_offerId_fkey"
    FOREIGN KEY ("offerId") REFERENCES "PromoOffer"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "PromoOfferEvent_offerId_kind_idx" ON "PromoOfferEvent"("offerId", "kind");
CREATE INDEX IF NOT EXISTS "PromoOfferEvent_userId_createdAt_idx" ON "PromoOfferEvent"("userId", "createdAt");
-- One PURCHASE per order; CLICK rows carry a NULL orderId and stay unconstrained.
CREATE UNIQUE INDEX IF NOT EXISTS "PromoOfferEvent_orderId_kind_key" ON "PromoOfferEvent"("orderId", "kind");
