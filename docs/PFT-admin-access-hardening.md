# Operations desk access hardening

What now protects `/admin`, and what the owner still has to switch on outside the
repository.

## Current state (2026-12-04)

| Layer | State |
| --- | --- |
| Password + TOTP | **live** — `ops2@pft.local` enrolled, 10 recovery codes |
| `__Host-` cookies | live |
| Basic Auth gate | **live** — `ADMIN_BASIC_AUTH_USER` / `ADMIN_BASIC_AUTH_PASS` set in Vercel Production |
| Retired accounts | `ops@pft.local`, `uatranslationformods@gmail.com` archived (cannot authenticate, sessions killed) |
| Cloudflare Access | **not yet** — the DNS record is DNS-only (grey cloud), so Access is not in the path |

Verified on production: `/admin/login` returns `401 + WWW-Authenticate` without
credentials and `200` with them; `/api/admin/*` returns the Basic challenge
first and then our JSON `401` when the session is missing; the public site is
unaffected.

## What the code enforces (already deployed)

| Layer | Behaviour | Where |
| --- | --- | --- |
| Password | scrypt, per-account + per-IP rate limit, constant-time compare | `app/api/admin/auth/login/route.ts` |
| Second factor | RFC 6238 TOTP (SHA-1, 6 digits, 30s), Google Authenticator compatible | `lib/admin/totp.ts` |
| Half-auth state | a password alone issues only a 10-minute pending cookie; no screen or API accepts it | `lib/admin/auth.ts` |
| Replay | a code that already opened a session is refused inside its own window | `lib/admin/totp-store.ts` |
| Recovery | 10 single-use codes, HMAC-only at rest, returned once | `lib/admin/totp-store.ts` |
| Cookies | `__Host-` prefixed in production, httpOnly, Secure, Path=/ | `lib/admin/constants.ts` |
| Indexing | `robots.txt` disallow + `X-Robots-Tag: noindex` + `no-store` | `app/robots.ts`, `next.config.mjs` |

Staff accounts that have not enrolled are walked through enrollment on their next
password login. Nothing can skip it while `ADMIN_REQUIRE_TOTP` is unset.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_SESSION_SECRET` | already set | signs session cookies; also the fallback TOTP encryption key |
| `ADMIN_TOTP_KEY` | optional, recommended | dedicated AES-256-GCM key for stored TOTP secrets |
| `ADMIN_REQUIRE_TOTP` | optional | `0` turns the second factor off (break-glass only) |
| `ADMIN_BASIC_AUTH_USER` | optional | switches the edge Basic Auth gate on |
| `ADMIN_BASIC_AUTH_PASS` | optional | password for that gate |

Rotating the TOTP encryption key does **not** lock anybody out: an unreadable
secret is wiped and the account is sent back through enrollment
(`readLoginTotpState`).

## Cloudflare Access (the outermost layer)

The domain's nameservers are already Cloudflare (`moura` / `indie.ns.cloudflare.com`),
but the `A` records resolve straight to Vercel (`64.29.17.65`), which means the
record is **DNS-only**. Access is enforced at Cloudflare's edge, so it does
nothing until the record is proxied.

1. **First** SSL/TLS → Overview → **Full (strict)**. Flipping the proxy before
   this gives `ERR_TOO_MANY_REDIRECTS`.
2. DNS → the `professionalfundedtrader.com` record → **Proxied** (orange cloud).
   Confirm the site still loads.
3. Zero Trust → Access → Applications → *Add an application* → **Self-hosted**:
   domain `professionalfundedtrader.com`, path `admin` (a second app for
   `api/admin` if the API should be gated at the edge too).
4. Policy 1: **Allow**, include **Emails** → the owner's address only.
   Policy 2: **Block**, include **Everyone**.
5. Session duration 8 hours. Enable **Require MFA** on the policy.
6. Open `/admin` in a private window: Cloudflare should ask for the emailed PIN
   before our own login form is even served.

Once Access is live the Basic Auth gate can be removed (delete both env vars and
redeploy) — it is only there to cover the gap.

## Break-glass (locked out of the authenticator)

In order of preference:

1. Use one of the recovery codes on the code screen (each works once).
2. **Locked out of Basic Auth?** Delete `ADMIN_BASIC_AUTH_USER` and
   `ADMIN_BASIC_AUTH_PASS` in Vercel → Settings → Environment Variables, then
   redeploy. The gate is a no-op when either is unset.
3. Set `ADMIN_REQUIRE_TOTP=0` in Vercel, redeploy, sign in with the password, open
   **Security** in the desk header, enroll a new authenticator, then remove the
   variable and redeploy.
4. Last resort: clear the columns directly —
   `UPDATE "User" SET "totpSecretCipher"=NULL, "totpEnabledAt"=NULL, "totpRecoveryCodeHashes"=ARRAY[]::TEXT[], "totpLastUsedStep"=NULL WHERE email='…';`
   The next login then forces enrollment again.

## Verifying a deployment

```bash
curl -s https://professionalfundedtrader.com/robots.txt            # Disallow: /admin
curl -sI https://professionalfundedtrader.com/admin/login | grep -i x-robots-tag
curl -s -o /dev/null -w '%{http_code}\n' https://professionalfundedtrader.com/api/admin/auth/totp/status   # 401
```

The unit guard is `npm run test:admin-totp`; it includes the RFC 6238 Appendix B
vectors, so a change to the TOTP core fails loudly.

## Migration

`prisma/sql/admin-totp.sql` adds four nullable columns to `User`. Registered in
`scripts/production-migration-executor.ts` and `scripts/bootstrap-production.cjs`;
applied to production as history position 29.
