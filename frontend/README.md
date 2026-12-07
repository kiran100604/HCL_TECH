# SecureShield frontend

React 19 + Vite + TypeScript (strict) + React Router + TanStack Query. Plain CSS (`src/styles.css`), no UI kit.
Every API shape follows `docs/CONTRACT.md`.

## Run

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5173 (Vite proxies /api → http://localhost:8080)
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint, zero warnings allowed (`no-console` is an error: never log PAN or health data) |
| `npm run test` | Vitest unit + page tests (they run against the mock API) |
| `npm run build` | Typecheck, then production build to `dist/` |

## Mock mode (default in development)

`.env.development` sets `VITE_USE_MOCKS=true`, so every `/api` call is answered in the browser by
`src/api/mock/` with contract-shaped fixtures. Nothing reaches the network.

**Switch mocks off** (use the real FastAPI backend on :8080). Either:

- create `frontend/.env.development.local` (git-ignored) with `VITE_USE_MOCKS=false`, or
- edit `.env.development`, or
- PowerShell: `$env:VITE_USE_MOCKS='false'; npm run dev` · bash: `VITE_USE_MOCKS=false npm run dev`

then restart `npm run dev`. The header shows a purple **Mock API** badge whenever mocks are on.
Production builds (`npm run build`) do not load `.env.development`, so they always call the real `/api`.

### What the mock knows

- Plans, add-ons and glossary from spec §3.12 (invented data).
- Premiums are a **lookup table** (`src/api/mock/pricingTable.ts`), generated offline from the spec rating tables.
  The frontend never multiplies or adds premiums, not even in mock mode. Covered: every plan × 5L/10L/20L ×
  family type 1A/2A/2A1C/2A2C × eldest-age band up to 50 × every add-on combination. Everything else returns
  `NOT_OFFERED` / `NOT_RATED_IN_DEMO` with a message, like the real engine.
  Spec checks: Family Shield 10L family of 3 = ₹21,417, Care Plus ₹19,239, Premier ₹27,951, Care Basic ₹14,883,
  Family Shield 20L = ₹29,948, Family Shield 10L + critical illness + personal accident = ₹23,296 (₹1,941/month).
- Seed logins from CONTRACT.md §7, password `Demo@1234`. OTP `123456`.
- Registered users live in this browser tab's sessionStorage (no password and no full PAN are stored).

### Mock-only test hooks

| Input | Mock answer |
|---|---|
| PAN `ZZZZZ9999Z` (valid format) | 400 `VALIDATION_FAILED`, fieldError on `pan` (shows a server error under PAN) |
| PAN `ABCDE1234F` | 409 `DUPLICATE_PAN` |
| Email/mobile of an existing user | 409 `DUPLICATE_USER` |
| Any endpoint not mocked yet (Phase 2+) | 404 `NOT_FOUND` with a "Mock mode has no data…" message |

## Layout

```
src/api/types.ts        every object in CONTRACT.md §3–§6
src/api/client.ts       the one fetch wrapper (Bearer token, ApiError, 401 → sign out, mock switch)
src/api/endpoints.ts    one typed function per contract endpoint
src/api/authStore.ts    JWT in memory + sessionStorage only
src/api/mock/           mock server (routes, fixtures, pricing lookup)
src/lib/format.ts       formatINR (en-IN grouping), formatDate ("26 Nov 2026")
src/components/         Layout, PlanCard, Term (glossary tooltip), form fields
src/pages/              Home/quick quote, Plans, Breakdown, Compare, Register + OTP, Login, placeholders
```

## Rules this code keeps

- No premium, discount, tax or refund is computed here. The only arithmetic on money is the "what changed" cue:
  the difference between two server responses (`after.total − before.total`, and the same for `planPremium`).
- The JWT is kept only in memory and `sessionStorage`.
- Colour is never the only signal: badges and highlights carry text or an icon too.
