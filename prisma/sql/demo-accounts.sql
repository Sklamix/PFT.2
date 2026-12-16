-- Marks a TradingAccount as a free demo challenge: same evaluation/funding
-- rules on server-side simulated funds, never eligible for payouts.
-- Idempotent: safe to re-run.
ALTER TABLE "TradingAccount" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;
