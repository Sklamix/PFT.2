-- Support tickets become claimable "orders".
--
-- declinedByIds records which staff members already declined a ticket, so it
-- is never offered or pushed to them again. claimedAt records the moment an
-- agent accepted it; from then on only the assignee may communicate with the
-- trader. Idempotent, safe to re-run.

ALTER TABLE "SupportTicket"
  ADD COLUMN IF NOT EXISTS "declinedByIds" TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE "SupportTicket"
  ADD COLUMN IF NOT EXISTS "claimedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "SupportTicket_declinedByIds_idx"
  ON "SupportTicket" USING GIN ("declinedByIds");
