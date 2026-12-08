# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

OctaP Web: the frontend half of the OctaP loyalty platform, an npm-workspaces monorepo (`apps/*`,
`packages/*`). The backend lives in the sibling checkout `../octap-core` (NestJS + Postgres + Sui),
which has its own `CLAUDE.md`. Web consumes Core's public HTTP API only and never imports Core's
domain or infrastructure code. Merchant credentials, Google client secrets and Core encryption keys
never go into Vite variables or committed env files.

| Workspace                         | Stack                   | Dev port |
| --------------------------------- | ----------------------- | -------- |
| `apps/landing` (`@octap/landing`) | Vite + React            | 3000     |
| `apps/business`                   | Vite + React            | 5173     |
| `apps/admin`                      | Vite + React            | 5000     |
| `apps/member` (`@octap/member`)   | Vite + React            | 5300     |
| `apps/partner-website`            | **Next.js** App Router  | 4001     |
| `packages/shared`                 | Source-only TS/CSS pkg  | –        |

Core also defaults to port 3000, so it clashes with landing. Run landing on another port when Core is up.

## Commands

Use Node 24. Run everything from the repo root; target one app with `-w @octap/<name>`.

```sh
npm ci
npm run dev:business              # also dev:admin, dev:landing, dev:partner-website; `npm run dev` = landing + business
npm run build                     # all workspaces (tsc -b && vite build per Vite app)
npm run typecheck
npm run lint                      # per-workspace eslint plus root lint of shared google-auth + tests/google-login
npm run format:check              # Prettier; `npm run format` fixes
npm test -w @octap/admin          # node:test regression suite (apps/admin/tests/*.test.mjs)
npm test -w @octap/partner-website
npm run test:google-login         # Playwright; boots its own dev servers on 5180–5182
npx playwright test -g "<name>"   # run a single Playwright test
node --test --test-name-pattern="<name>" apps/admin/tests/admin.test.mjs   # single node:test case
```

CI (`.github/workflows/build-check.yml`) runs format check, the admin and google-login suites
(needs `npx playwright install chromium` locally), and lint, typecheck and build for admin,
business, landing and member. Partner-website is not in the CI build matrix, so run its lint, build and
test yourself.

## Architecture

**Two modes per dashboard app (business/admin).** `VITE_ENABLE_DEMO_AUTH === 'true'` (exact string)
switches on the original sample dashboards, password login and the browser-local mock database
(`src/services/mock/*`, `src/services/session.ts`). Otherwise the app runs in real mode: Google
login, with identity, memberships, onboarding, invitations and credentials fetched from Core. In
real mode the mock DB/session must never be initialized, read or written. Every mock entry point
guards on the flag, and the admin test suite checks that. Pages that have no Core backing yet branch
on the flag and show "not connected" instead of falling back to sample data. Keep this split when
you add a page.

**Talking to Core.** Real-mode calls go to `/v1/...`. The Vite dev server proxies `/v1` to
`CORE_API_URL` (default `http://127.0.0.1:3000`), unless `VITE_CORE_API_URL` sets a direct origin.
Data access is layered as `src/services/*.service.ts` (plus `services/core/*` for Core-backed
modules), then TanStack Query hooks in `src/queries/`, then pages under `src/app/<area>/pages`.
Routing is `react-router` v8, configured in `src/app/router.tsx` with guards in `src/app/guards.tsx`.
`@/` aliases each app's `src`.

**Shared Google portal auth.** `packages/shared/src/google-auth` holds the cross-app console flow:
Google login, Core `portal-api`, console session, organization setup/onboarding and profile form.
Google credentials stay in memory only (a reload means signing in again), and switching
account or org clears query caches. Core owns system roles (`SYSTEM_USER` by default,
`SYSTEM_ADMIN` explicitly provisioned) and per-org personas (Owner, Developer). System Admin
grants no tenant access without a membership. `docs/google-login.md` has the full flow.

**`@octap/shared` is consumed as source.** It has no build step. `exports` maps `./<dir>` to
`src/<dir>/index.ts`, and the styles are imported as `@octap/shared/styles/...`. Changes affect
every app that imports it.

**Partner website** is a separate customer-facing Next.js app (one deployment, tenant chosen
server-side from the hostname; `DEV_TENANT_SLUG` maps localhost). It uses `@mysten/sui` and
Core/Enoki zkLogin for customer-signed voucher claims. Read `apps/partner-website/AGENTS.md`: this
Next.js version differs from training data, so check `node_modules/next/dist/docs/` before writing
Next code. `next dev` re-adds that AGENTS.md block on its own; commit it rather than fighting it.

## Conventions

- Prettier: 2 spaces, single quotes, semicolons, print width 100.
- **Tailwind v4 only** (see `DISCLAIMER.md`). Use registered theme tokens (`bg-ground`), not
  `bg-[var(--ground)]`. For an unregistered one-off, use `bg-(--ground)`. Add new tokens in the
  `@theme` of the theme CSS (`packages/shared/src/styles/theme.css` or the app's `theme.css`) after
  checking that a similar one doesn't already exist. Use spacing-scale utilities (`p-4`, `w-50`)
  rather than `p-[16px]`. An arbitrary value needs a comment explaining why.
- App-specific dashboards and mock services stay inside their own app, and only truly cross-app
  code goes in `packages/shared`.
- Commits and PR titles use Conventional Commits with a scope and the Linear ticket, e.g.
  `feat(partner): ... (OCT-228)`. Work is tracked in Linear (team "OctaPointees 1", key `OCT`; project "OctaP Web"). Estimate tickets
  with `TASK_ESTIMATE_REGULATION.md` (Fibonacci points; split anything at 8).
- `sources/` holds reports and design reference material, not code.
