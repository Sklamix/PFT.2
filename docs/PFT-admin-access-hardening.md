# Operations desk access hardening

What now protects `/admin`, and what the owner still has to switch on outside the
repository.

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

Only worth doing if the domain's DNS is on Cloudflare. If it is not, the code
layers above still apply — skip to "Break-glass".

1. Cloudflare dashboard → Zero Trust → Access → Applications → *Add an application*
   → **Self-hosted**.
2. Application domain: `professionalfundedtrader.com`, path `admin` (and a second
   app for path `api/admin` if API access should be gated too).
3. Policy: action **Allow**, include rule **Emails** → the owner's address only.
   Add a second policy with action **Block** and include **Everyone** as the
   fallback.
4. Session duration: 8 hours. Enable **Require MFA** on the policy if the
   Cloudflare account has TOTP enrolled.
5. Save, then open `/admin` in a private window: Cloudflare should ask for the
   emailed PIN before our own login form is even served.

Optional extra: Zero Trust → Settings → WARP to device posture, or a Service Auth
token for scripted access instead of a human login.

## Break-glass (locked out of the authenticator)

In order of preference:

1. Use one of the recovery codes on the code screen (each works once).
2. Set `ADMIN_REQUIRE_TOTP=0` in Vercel, redeploy, sign in with the password, open
   **Security** in the desk header, enroll a new authenticator, then remove the
   variable and redeploy.
3. Last resort: clear the columns directly —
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
