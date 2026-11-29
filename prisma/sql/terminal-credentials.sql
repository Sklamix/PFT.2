-- Per-challenge trading passwords. Never stores the plaintext password.
CREATE TABLE IF NOT EXISTS "TerminalCredential" (
  "id"             TEXT PRIMARY KEY,
  "accountId"      TEXT NOT NULL UNIQUE,
  "passwordHash"   TEXT NOT NULL,
  "passwordVersion" INTEGER NOT NULL DEFAULT 1,
  "issuedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issuedById"     TEXT,
  "lastUsedAt"     TIMESTAMP(3),
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil"    TIMESTAMP(3),
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TerminalCredential_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "TradingAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
