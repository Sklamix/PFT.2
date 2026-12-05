-- Manual PAYOUT certificates carry no payout row, so the confirmed amount had
-- nowhere to live and the artwork fell back to the generic "for receiving a
-- payout" body. Store it here; certificates linked to a real payout keep reading
-- the authoritative Payout row instead. Idempotent: safe to re-run.
ALTER TABLE "Certificate" ADD COLUMN IF NOT EXISTS "amount" DECIMAL(14, 2);
