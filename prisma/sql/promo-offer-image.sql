-- Promo offer sidebar banner. Idempotent; safe to re-run.
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageBytes" BYTEA;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageMimeType" TEXT;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageWidth" INTEGER;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageHeight" INTEGER;
ALTER TABLE "PromoOffer" ADD COLUMN IF NOT EXISTS "imageUpdatedAt" TIMESTAMP(3);
