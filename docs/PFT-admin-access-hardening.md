# Operations desk access hardening

What now protects `/admin`, and what the owner still has to switch on outside the
repository.

## Current state (2026-12-04, after the Cloudflare cutover)

| Layer | State |
| --- | --- |
| Cloudflare Access | **live** — team domain `yellow-fire-1ba0`, one app covering the whole host `ops.professionalfundedtrader.com`, policy `Owner only` (Emails) |
| Access sign-in method | **Cloudflare** account OAuth (the only IdP enabled), not email one-time PIN |
| Password + TOTP | **live** — `ops2@pft.local` enrolled, 10 recovery codes |
| `__Host-` cookies | live |
| Basic Auth gate | **removed** — the env vars were deleted once Access covered both paths |
| Retired accounts | `ops@pft.local`, `uatranslationformods@gmail.com` archived (cannot authenticate, sessions killed) |
| Zone proxy | **proxied** — apex `A` record and `ops` `CNAME` both proxied, SSL mode Full (strict) |
| Operations host gate | **live** — `OPS_HOST`; `/admin`, `/api/admin/*` and `/staff` answer 404 on every other host |

## 2026-12-05: the desk moved off the public domain

The public domain no longer has an admin surface. Admin and staff paths answer
**404** there, before Basic Auth and before any login redirect — a 404 confirms
nothing, while a redirect to a login confirms that something exists.

| Item | Final state |
| --- | --- |
| Desk URL | `https://ops.professionalfundedtrader.com/admin` |
| Vercel | `ops.professionalfundedtrader.com` added to `pft-app-prod`, Production, no redirect |
| Cloudflare DNS | `CNAME ops → 65baaf26887e0a9.vercel-dns-017.com`, **Proxied** |
| Access | one app on the **whole** ops host (path left empty), `Owner only (allow)` |
| Old apex app | deleted — its `admin` and `api/admin` destinations are gone |
| `OPS_HOST` | set in Vercel Production as **Config**, not Secret: the Edge proxy needs it inlined at build |
| `robots.txt` | no longer lists `/admin` or `/staff` |

Because both hostnames point at the same deployment, the ops host root redirects
to `/admin` when `OPS_HOST` is set — otherwise a successful Access login landed
on a second copy of the marketing homepage.

Rollback: remove `OPS_HOST` and redeploy. The gate becomes inert and the desk
returns to the previous behaviour; no Access or DNS change is needed.

Verified after the host move (public origin):

| Path | Response |
| --- | --- |
| `/admin`, `/api/admin/readiness`, `/staff` | 404, `X-Robots-Tag: noindex` |
| `/` | 200 |
| `/api/webhooks/payment-success` | 405 — provider IPNs still bypass Access |
| ops `/admin` and `/api/admin/readiness` | 302 to Access, identical `kid=90e57033a1b1` |

Verified from an external client after the earlier cutover (before the host move):

| Path | Response |
| --- | --- |
| `/` | 200 — public site |
| `/dashboard` | 307 → `/auth/login` — traders unaffected |
| `/admin`, `/admin/login` | 302 → `cloudflareaccess.com` |
| `/api/admin/*` | 302 → `cloudflareaccess.com` |
| `/api/webhooks/payment-success` | 405 from our own route — **not** behind Access, so provider IPNs still land |
| `/robots.txt` | 200, disallows `/admin`, `/api/`, `/staff` |

The effective login chain is now: Cloudflare Access → desk password → authenticator
code → desk.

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
| `ADMIN_BASIC_AUTH_USER` | unused | edge Basic Auth gate; switched off after Access went live |
| `ADMIN_BASIC_AUTH_PASS` | unused | password for that gate |

Rotating the TOTP encryption key does **not** lock anybody out: an unreadable
secret is wiped and the account is sent back through enrollment
(`readLoginTotpState`).

## Cloudflare Access — how it was set up

The domain's nameservers were already Cloudflare (`moura` / `indie.ns.cloudflare.com`),
but the `A` records resolved straight to Vercel, i.e. **DNS-only**. Access is
enforced at Cloudflare's edge, so it does nothing until the record is proxied —
that was the step that made every earlier attempt look broken.

1. **First** SSL/TLS → Overview → **Full (strict)**. Flipping the proxy before
   this gives `ERR_TOO_MANY_REDIRECTS`.
2. DNS → the `professionalfundedtrader.com` record → **Proxied** (orange cloud).
3. Zero Trust (`one.dash.cloudflare.com`) → Access controls → Applications →
   **Add an application** → **Public DNS** → Continue:
   domain `professionalfundedtrader.com`, path `admin`. Repeat with path
   `api/admin`.
4. Policy: **Allow**, include **Emails** → the owner's address only.
5. Save at the bottom of the page — the policy is saved separately from the
   application, and forgetting the second save leaves no application at all.
6. Open `/admin` in a private window: Cloudflare must challenge **before** our
   login form is served.

Two things that cost time and are worth remembering:

- The **Path** field takes `admin`, not `/admin`, and a stray character
  (`ad,om`) silently stops the app from matching anything.
- Access changes take a minute or two to reach every edge location, so an
  immediate test from a different region can still show the origin.

### One application, not two

*Historical: the path-based setup below was superseded on 2026-12-05 by one app
covering the whole `ops` host — see the cutover section at the top.*

The first attempt created a separate application per path (`admin` and
`api/admin`). That breaks the desk: **each application has its own session and
its own `kid`**, so the page could authenticate against app A while every `fetch`
to `/api/admin/*` was challenged by app B. A 302 to `cloudflareaccess.com`
cannot be completed inside an XHR — it is a cross-origin redirect without CORS
headers — so the browser reports `TypeError: Failed to fetch` and the login form
never submits.

The correct shape is **one application with two destinations**:

| Subdomain | Domain | Path |
| --- | --- | --- |
| *(empty)* | `professionalfundedtrader.com` | `admin` |
| *(empty)* | `professionalfundedtrader.com` | `api/admin` |

A destination is unique per account, so adding the second row to the first app
fails with `access.api.error.conflict: destination belongs to another
application` until the standalone app is deleted. Delete the extra app first,
then save the merged one.

Verify the merge by comparing the `kid` in the login redirect:

```bash
for p in /admin /api/admin/auth/me; do
  curl -s -o /dev/null -D - "https://professionalfundedtrader.com$p" | grep -i '^location:' | grep -oE 'kid=[a-f0-9]{12}'
done
```

Both lines must be identical.

Once Access covered both paths, `ADMIN_BASIC_AUTH_USER` / `ADMIN_BASIC_AUTH_PASS`
were deleted from Vercel and the project redeployed.

## Break-glass (locked out of the authenticator)

In order of preference:

1. Use one of the recovery codes on the code screen (each works once).
2. **Locked out of Cloudflare Access?** Any Cloudflare account admin can edit the
   policy (Zero Trust → Access controls → Applications → `professionalfundedtrader.com`
   → Policies). Keep a second Cloudflare account admin, or an API token, so a
   lost phone does not lock the desk permanently.
3. Set `ADMIN_REQUIRE_TOTP=0` in Vercel, redeploy, sign in with the password, open
   **Security** in the desk header, enroll a new authenticator, then remove the
   variable and redeploy.
4. Last resort: clear the columns directly —
   `UPDATE "User" SET "totpSecretCipher"=NULL, "totpEnabledAt"=NULL, "totpRecoveryCodeHashes"=ARRAY[]::TEXT[], "totpLastUsedStep"=NULL WHERE email='…';`
   The next login then forces enrollment again.

## Verifying a deployment

```bash
curl -s https://professionalfundedtrader.com/robots.txt                 # /admin is no longer listed
curl -s -o /dev/null -w '%{http_code}\n' https://professionalfundedtrader.com/          # 200
curl -s -o /dev/null -w '%{http_code}\n' https://professionalfundedtrader.com/admin     # 302 -> cloudflareaccess.com
curl -s -o /dev/null -w '%{http_code}\n' https://professionalfundedtrader.com/api/admin/auth/me  # 302 -> cloudflareaccess.com
curl -s -o /dev/null -w '%{http_code}\n' https://professionalfundedtrader.com/api/webhooks/payment-success  # 405, never 302
```

Those commands describe the earlier cutover. After the ops-host move, verify the
public origin like this instead:

```bash
for p in /admin /api/admin/readiness /staff / /api/webhooks/payment-success; do
  printf '%-32s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' "https://professionalfundedtrader.com$p"; done
# expect 404, 404, 404, 200, 405
```

and both ops paths must challenge with the same Access application:

```bash
for p in /admin /api/admin/readiness; do
  curl -s -o /dev/null -D - "https://ops.professionalfundedtrader.com$p" | grep -i '^location:' | grep -oE 'kid=[a-f0-9]{12}'; done
# the two kid values must be identical
```

The webhook line is the one that matters commercially: if it ever answers 302
or 404, provider IPNs are being dropped.

The unit guard is `npm run test:admin-totp`; it includes the RFC 6238 Appendix B
vectors, so a change to the TOTP core fails loudly.

## Migration

`prisma/sql/admin-totp.sql` adds four nullable columns to `User`. Registered in
`scripts/production-migration-executor.ts` and `scripts/bootstrap-production.cjs`;
applied to production as history position 29.
