# PFT Support Desk — native (Kotlin / Compose)

The native Support Desk. It replaces the retired Capacitor WebView shell
(`support-app/`, deleted along with its APKs — no old wrapper remains).
No WebView, no site in a frame: the desk talks to the same `/api/admin/support/*`
endpoints the browser desk uses, and keeps only the staff session cookie between
launches.

The `/staff` Next.js route stays: that is the real browser PWA desk, not a
wrapper around the site.

## What is inside

- **Sign-in** — email + password, then the authenticator code (TOTP), including
  first-run enrollment with the QR code and one-time recovery codes. The same
  flow as the browser Operations Desk.
- **Queue** — saved views (`Needs reply`, `Mine`, `Unassigned`, `Closed`, `All`),
  debounced search, pagination, priority dot, status colour, age, unread marker.
- **Conversation** — full message thread with day separators, live tail (3 s
  `since` poll), status and priority controls, resolve / reopen, assignee
  actions, load older/newer pages.
- **Reply** — multi-line composer with the same 5 000-character limit, nine
  canned replies (`{{name}}` filled from the trader), idempotency key per send.
- **Trader context** — name, email, KYC status, ticket facts, copyable reference,
  assign to me / unassign.
- **Agent panel** — Snapshot (summary, escalation, collapsible JSON sections),
  Brief (latest AI handoff brief, insert into reply), Rules (bundled rulebook,
  searchable, insert into reply), Assist (agent chat + file appeal, resend
  password email, set reminder, escalate to senior, resolve escalation) and
  History (reminders + escalation).
- **Escalations** and **AI audit** screens.
- **New-ticket alerts** — in-app toast, unread badge, queue unread dot, alert
  list with sound toggle; Android notification when the app is in the
  background; a 15-minute WorkManager check for new tickets while the app is
  closed. The first snapshot never alerts on the backlog.

## Orders workflow (claim / decline)

A new ticket is an **order** in the shared `Available` pool — not a broadcast
assignment. An agent opens it and either **Accept** or **Decline**:

- Accept claims the order atomically: `assignedToId` and `claimedAt` are set,
  status becomes `IN_PROGRESS`, and only that agent may reply or change state.
  Other staff still see the ticket read-only, with a banner naming its owner.
- Decline records the agent in `SupportTicket.declinedByIds`. The order leaves
  that agent's `Available` queue and never pushes to them again, but remains
  available to everyone else.
- Alerts (in-app and background) follow the `available` view, so a declined
  order stops notifying the agent who declined it. A trader reply on a claimed
  order is pushed only to its assignee.
- Admins can reassign an order, but cannot reply on someone else's behalf;
  exclusivity is enforced server-side in `lib/support/service.ts`, not just in
  the clients.

Required DB migration: `prisma/sql/support-ticket-claims.sql`
(`declinedByIds TEXT[]`, `claimedAt TIMESTAMP(3)`, GIN index). It is registered
in the production migration manifest and bootstrap allowlist.

## Build

```bash
cd support-native

# Production origin (default)
./gradlew assembleDebug

# Against a local stack on the same Wi-Fi
./gradlew assembleDebug -PpftApiBase=http://192.168.0.123:3000
```

The APK lands in `app/build/outputs/apk/debug/app-debug.apk`.

`JAVA_HOME` must point at a JDK 17–21 (this machine has
`C:\Program Files\Java\jdk-19.0.2+7`). JDK 23 is the shell default and AGP
rejects it. The project path contains Cyrillic, so `gradle.properties` sets
`android.overridePathCheck=true`.

Debug builds use `com.pft.supportdesk.debug`, so they install **alongside** the
old Capacitor app (`com.pft.supportdesk`) instead of replacing it.

## Sign in

Use the staff account from the Operations Desk (role `SUPPORT`, `ADMIN` or
read-only `RISK_MANAGER`). The account must have TOTP enrolled, or the app walks
through enrollment on first sign-in.

## Design

Tokens live in `ui/theme/Theme.kt`, lifted from the web desk's `globals.css`:
navy surfaces, electric blue primary, cyan highlight. Colour is information:
amber for needs-reply / waiting, green for resolved, red for urgent, cyan for AI.
Inter is bundled in `res/font`; numbers use tabular figures.

Launcher icon: the chosen concept **01-chat-p** — white speech bubble, blue
`P` and cyan unread dot. The shipped file is
`icon-concepts/01-chat-p-clean.png` (white corners removed, navy gradient to
the edge). It feeds the adaptive layers in `res/drawable-nodpi/` and the legacy
mipmaps in `res/mipmap-*`. The original four concepts are kept in
`icon-concepts/01-chat-p.png` … `04-reply-bolt.png`.

## New-ticket alerts: what works where

| Situation | Signal |
|---|---|
| Desk open, new ticket | in-app toast + queue dot + unread badge + optional sound |
| App backgrounded | Android notification (needs notification permission) |
| App closed | WorkManager check every 15 min → notification |
| Instantly, app closed | **not yet** — needs FCM (see below) |

Web Push (the staff PWA channel) cannot reach a native app. The server already
has a push-subscription table for web endpoints; real background push for
Android would be an FCM sender on the server plus `google-services.json` in this
project. Until then the 15-minute WorkManager check is the background floor.

## Icon concepts

`icon-concepts/` holds four separate images to choose from:

1. `01-chat-p.png` — speech bubble + P monogram + cyan unread dot — **chosen**;
   the corner-cleaned version `01-chat-p-clean.png` is the shipped icon.
2. `02-headset-check.png` — headset that reads as a bubble, check in the centre.
3. `03-ticket-stack.png` — stacked ticket cards with a check and cyan pill.
4. `04-reply-bolt.png` — outlined bubble with a reply bolt and red unread dot.

`app-icon.svg` is the earlier built-in mark (bubble + check), kept as a source
reference; `make-android-icons.cjs` rasterises a concept's SVG via headless
Chrome if a different concept is chosen.
