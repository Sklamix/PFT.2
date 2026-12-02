# Backlog 19 — CSS-3D iPhone 18 Pro Max + swapped columns

## Commit
`e018910` — `feat(terminal): CSS-3D iPhone 18 Pro Max stage, titanium body and swapped layout`

## Changed files
- `components/terminal-page/phone-stage.tsx` (new) — perspective wrapper, drag-rotate, inertia-less spring, sway, reduced-motion.
- `components/terminal-page/phone.tsx` — titanium body, thickness, side buttons, Dynamic Island, status row, glass sheen, USB-C, `aspect-[1320/2868]`, chart `h-28`; `DEMO` data untouched.
- `components/terminal-page/hero.tsx` — `PhoneStage`, swapped visual order (`lg:order-*`, DOM text first), grid `[0.95fr_1.05fr]`, background `ellipse_at_85%_35%`, `DownloadMenu` kept.
- `app/globals.css` — `.phone-stage` / `.phone-stage__body`.

## Checks
- `npx tsc --noEmit` clean; `npm run lint` 0 errors; `npm run build` exit 0.
- Visual + drag + reduced-motion verified; no horizontal scroll at 1918/1440/1024/390.

## Screenshots
1918.png, 1440.png, 1024.png, 390.png, dragged.png
