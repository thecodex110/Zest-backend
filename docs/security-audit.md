# Security Audit Report — Zest

## 1. Findings & Verified Protections

1. **Authentication & Route Protection (`src/middleware.ts`, `src/hooks/use-auth.tsx`)**:
   - Every dashboard route under `src/app/(dashboard)/` (now including `/onboarding`) requires an authenticated Supabase session in `middleware.ts`. Verified via `src/middleware.test.ts` dynamically scanning `src/app/(dashboard)/`.
   - Rotated Supabase session refresh tokens are copied onto redirect responses via `withRefreshedCookies`.
   - Auth failure on profile lookup no longer silently grants access; `use-auth.tsx` keeps permissions read-only and classifies `PGRST205` / `42P01` cleanly as `schema_missing`.
   - *Note:* Live middleware passes cleanly through preview bypass ONLY if `NEXT_PUBLIC_UI_PREVIEW === 'true'` is explicitly set (defaults to off). Ensure `NEXT_PUBLIC_UI_PREVIEW` is NEVER enabled in production.

2. **Database Row-Level Security & Grants**:
   - Reviewed migrations `001`–`070` and `supabase/ci/new-project-grants-after.sql`. All tables under `public` enable RLS, revoke `anon` reads (`064`), restrict `pending_message_statuses` from `authenticated`, and limit `notifications` client updates strictly to `read_at`.
   - **Verified Live:** All `37/37` repository migration tables (`001`–`070`) are present on `mqesptvpthqmhrrpnjfi.supabase.co`, all 3 storage buckets (`avatars`, `flow-media`, `chat-media`) have `public: false`, and `pending_message_statuses` denies `anon` reads (`401 / 42501`). Continue verifying `pg_policies` directly via SQL after every new migration.

3. **Secret Hygiene & Encryption**:
   - `.gitignore` excludes `.env*` (preserving `.env.example`). Verified with `git check-ignore -v .env.local` prior to commits.
   - `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, and `META_APP_SECRET` are consumed exclusively server-side and were never printed or committed.
   - **Action Needed:** `META_APP_SECRET` is currently `EMPTY` in `.env.local` — inbound Meta webhook signature validation will reject requests cleanly until populated before production WhatsApp webhook testing.

4. **SEO, Indexing & Cache Isolation (`next.config.ts`, `src/app/robots.ts`)**:
   - Public marketing routes (`/`, `/pricing`, `/demo`, `/solutions/*`, `/help`, `/compare`, `/privacy`, `/terms`, `/contact`) carry `Cache-Control: public, max-age=0, must-revalidate` so browsers/CDNs revalidate across deploys without serving stale hashed JS/CSS assets.
   - Authenticated routes, auth screens (`/login`, `/signup`, `/forgot-password`, `/reset-password`), invite routes (`/join/:path*`), and `/concepts` explicitly enforce `Cache-Control: private, no-store` and `<meta name="robots" content="noindex, nofollow">` in layout metadata + `robots.ts` disallow rules.
   - `/api/*` and `/auth/*` enforce `Cache-Control: no-store`.

5. **Public Interactive Demo Isolation (`/demo`)**:
   - Operates strictly on client-side synthetic sample state (`INITIAL_THREADS`, `INITIAL_DEALS`, `INITIAL_RULES`). Zero Supabase queries, zero Meta API calls, zero payment triggers, and zero authentication bypasses.

6. **Health Probe Security & Accuracy (`src/lib/health/report.ts`)**:
   - Fixed a false-positive defect where `{ head: true }` returned HTTP `204` (`error: null`) even when `public.accounts` did not exist (`PGRST205`). Switched to a minimal 1-column `GET` so `/api/health` fails closed (`503 degraded`) whenever migrations are absent.

7. **Upstream License & Attribution**:
   - Original MIT License (`LICENSE`, `Copyright (c) 2026 Arnas Donauskas` alongside `Copyright (c) 2026 Zest ([LEGAL_ENTITY_NAME])`) and backward-compatible API/webhook contracts (`wacrm_live_` keys, `X-Wacrm-Signature`, `mcp-server` `WACRM_*` env vars) are preserved intact.
