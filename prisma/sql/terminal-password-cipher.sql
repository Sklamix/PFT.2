-- Reversible copy of the terminal password, sealed with TERMINAL_SECRET_KEY.
-- Existing rows keep passwordCipher NULL and use the rotate-and-email flow.
ALTER TABLE "TerminalCredential" ADD COLUMN IF NOT EXISTS "passwordCipher" TEXT;
ALTER TABLE "TerminalCredential" ADD COLUMN IF NOT EXISTS "passwordKeyVersion" INTEGER NOT NULL DEFAULT 1;
