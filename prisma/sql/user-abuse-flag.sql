-- Manual fraud/abuse status on the trader. Deliberately separate from
-- `riskFlaggedAt`: a risk review clears itself after 30 clean days, an abuse
-- finding must never expire on its own. Idempotent: safe to re-run.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "abuseFlaggedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "abuseReason" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "abuseFlaggedById" TEXT;
