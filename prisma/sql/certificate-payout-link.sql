-- Idempotent backfill: link legacy PAYOUT certificates to their single disbursed payout.
UPDATE "Certificate" c
SET "payoutId" = p.id
FROM "Payout" p
WHERE c.type = 'PAYOUT'
  AND c."payoutId" IS NULL
  AND p."userId" = c."userId"
  AND p.status IN ('DISBURSED', 'MANUALLY_PAID')
  AND (SELECT count(*) FROM "Payout" p2
       WHERE p2."userId" = c."userId"
         AND p2.status IN ('DISBURSED', 'MANUALLY_PAID')) = 1;
