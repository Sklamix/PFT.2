-- Remember the buyer's checkout choices on the trader account so they do not
-- have to re-enter the country, add-on preference and terms acceptance on every
-- challenge purchase. Country already exists on User.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferFrozenBackup" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "checkoutTermsAcceptedAt" TIMESTAMP(3);
