-- Staff TOTP (Google Authenticator / Authy / 1Password) for the operations desk.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpSecretCipher" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpEnabledAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpRecoveryCodeHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "totpLastUsedStep" INTEGER;
