# Agent / contributor notes

## Separate applications (do not mix)

The **garden / plant portal** is only this repository (`plant-data-portal`). The **numismatic catalog** is a **separate** Next.js app at **`../numismatic-catalog`** (sibling directory), with its own `package.json`, dev server (default port **3001**), and routes.

- **Never** add catalog routes, sidebar links, shared pages, or imports from the numismatics app into this repo.
- **Never** embed the plant portal inside the numismatics app unless the product owner explicitly requests a merge (default: keep them isolated).

## Commands

- `pnpm install` — install dependencies
- `pnpm dev` / `npm run dev` — Next.js dev with **Webpack** (`next dev --webpack`). **Keep this as the default:** Turbopack (`next dev --turbo` or plain `next dev` on Next 16) has been observed to hang on the first compile of `/` in this app, which looks like “the browser never connects.”
- `pnpm dev:turbo` / `npm run dev:turbo` — Turbopack only if you are explicitly testing it; do not switch the default `dev` script back without verifying the hang is gone.
- `pnpm lint` — ESLint via `next lint`
- `pnpm test` / `pnpm test:run` — Vitest
- `pnpm build` / `pnpm start` — production build and server
- `pnpm db:schema` / `pnpm db:import` — database scripts (see `scripts/`)

## Database

- Connection: `DATABASE_URL`. Application tables live in schema `app_db_main` (`APP_SCHEMA` in `lib/db.ts`).
- Migrations / schema: follow existing patterns in `scripts/` and SQL under the repo; keep schema aligned with `lib/db-*.ts` usage.

## Auth and sessions

- Session helpers live in `lib/session.ts` (`requireSession`, cookie options, JWT payload).
- Protect API routes with `requireSession(request)` and return `auth.response` when unauthenticated.
- Do not log passwords, session tokens, or raw cookies.

## API validation

- Auth JSON bodies: `lib/validation/auth.ts` (login/register).
- Profile `PATCH`: `lib/validation/profile-patch.ts`.
- Prefer `safeParse` and respond with `400` plus a clear `error` string; optional `details` for field errors.

## Rate limiting

- `lib/rate-limit.ts` — in-memory limits on auth login/register (per IP). **Not** suitable alone for multi-instance or serverless at scale; use Redis or edge limits in that case. Vitest sets `VITEST=true` so limits are skipped in tests.

## Health

- `GET /api/health` — returns `{ ok, checks: { database } }`. `503` when `DATABASE_URL` is set but the DB ping fails.

## Auditing

- User-visible security events: `lib/audit.ts` (`appendAudit`). Failures in audit should not usually block the primary success path unless product requires it.

## TypeScript / CI

- `next.config.mjs` currently sets `typescript.ignoreBuildErrors: true`, so `pnpm build` may succeed despite type errors. Prefer fixing types locally; consider tightening this once the codebase is clean.

## Turbopack / dev bundler

- **`package.json` → `dev` must stay `--webpack`** until Turbopack reliably completes the initial `/` compile here. That prevents repeat “server listens but page never loads” incidents.
- `turbopack.root` in `next.config.mjs` only affects Turbopack when it runs (e.g. `dev:turbo`); it avoids picking a parent lockfile as the workspace root.
- **Client resilience:** `lib/auth-context.tsx` uses a timeout on `GET /api/auth/session` so a stuck DB/API cannot leave the UI on the loading spinner forever (stale `localStorage` is cleared on timeout).
