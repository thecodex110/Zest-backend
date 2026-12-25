# Vercel Production Deployment Guide — Zest

This guide covers everything required to deploy Zest reliably on Vercel while preserving the existing Singapore Supabase project (`https://mqesptvpthqmhrrpnjfi.supabase.co`), database migrations (`001`–`077`), and authentication/RLS behavior.

---

## 1. Required Vercel Environment Variables

In Vercel Dashboard → **Project → Settings → Environment Variables**, configure these variables before triggering a build. Values already live locally in `.env.local` (never commit `.env.local` or print secrets).

### Required at Build Time & Runtime

| Variable | Exposure | Scope | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (`NEXT_PUBLIC_`) | Production (and Preview if desired) | Supabase project API URL (`https://mqesptvpthqmhrrpnjfi.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (`NEXT_PUBLIC_`) | Production (and Preview if desired) | Supabase publishable key (`sb_publishable_...`) or legacy `anon` key. |

> **Why missing these breaks the build:** Next.js prerendering and SSR middleware (`src/middleware.ts`) require `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` at build and runtime.

### Required at Runtime (Server-Only Secrets)

Never add a `NEXT_PUBLIC_` prefix to any of the variables below.

| Variable | Exposure | Scope | Purpose |
| --- | --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret (Server-only)** | Production | Supabase secret key (`sb_secret_...`) or legacy `service_role` key used by server routes (`/api/health`, webhooks, automation engine, public API key auth). |
| `ENCRYPTION_KEY` | **Secret (Server-only)** | Production | Exact 64-character hex AES-256-GCM key copied from `.env.local`. **Do not regenerate**, otherwise stored WhatsApp tokens and AI keys cannot be decrypted. |
| `META_APP_SECRET` | **Secret (Server-only)** | Production | Meta App Secret used for HMAC-SHA256 verification on `POST /api/whatsapp/webhook`. Required before connecting live WhatsApp webhook traffic (can be added once your Meta App is connected; webhook requests fail closed until set). |

### Recommended Configuration Variables

| Variable | Default / Fallback | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` | Canonical `https://...` origin for `sitemap.xml`, `robots.txt`, OpenGraph metadata, and team invite links. |
| `NEXT_PUBLIC_APP_LOCALE` | `en` (`en \| es \| ko \| pt`) | UI message catalog inlined at build time. |

### Optional / Production Safety Flags

| Variable | Production Value | Notes |
| --- | --- | --- |
| `AUTOMATION_CRON_SECRET` | Long random secret | Required by `GET /api/automations/cron` and `GET /api/flows/cron` via `x-cron-secret` header. |
| `ALLOWED_INVITE_HOSTS` | Comma-separated hostnames | Optional allow-list hardening for `POST /api/account/invitations`. |
| `META_APP_ID` / `META_API_VERSION` | Optional / `v21.0` | Needed only for image-header template creation (`META_APP_ID`). |
| `NEXT_PUBLIC_UI_PREVIEW` | **Unset / `false`** | Must never be `true` in production (keeps middleware auth gating active). |
| `WHATSAPP_TEMPLATES_DRY_RUN` | **Unset / `false`** | Must never be `true` in production. |

---

## 2. Node.js Version & Build Settings

- `package.json` pins `"engines": { "node": "24.x" }`.
- In Vercel Dashboard → **Settings → Build and Deployment → Node.js Version**, select **24.x**.
- Framework Preset: **Next.js** | Root Directory: `./` | Build Command: `npm run build` | Install Command: `npm ci` (or Vercel default).
- Wait for Environment Variables to be saved, then run **Redeploy** (unchecked build cache recommended) because existing failed builds do not automatically pick up new environment variables.

### Expected Non-Blocking Build Notes

- **`middleware` deprecation warning:** `src/middleware.ts` enforces session refresh, rotated-cookie forwarding, and auth protection for all `(dashboard)` and `/api/whatsapp/*` routes (tested by `src/middleware.test.ts`). Keep `src/middleware.ts` intact until migrating cleanly to Next.js `proxy.ts`.

---

## 3. Supabase Authentication URL Configuration

After Vercel assigns your live domain (for example `https://your-app.vercel.app` or your custom domain):

1. Open **Supabase Dashboard → Authentication → URL Configuration**.
2. Set **Site URL** to your primary live production `https://` URL.
3. Add **Redirect URLs**:
   - `https://<your-production-domain>/auth/callback`
   - `https://<your-production-domain>/**`
   - Keep `http://localhost:3001/auth/callback` and `http://localhost:3001/**` for local development.
4. Set `NEXT_PUBLIC_SITE_URL` in Vercel to match your production `https://` URL and redeploy.

---

## 4. Serverless Routes, Webhooks & Cron Jobs on Vercel

- **Inbound Meta Webhook (`src/app/api/whatsapp/webhook/route.ts`):** Uses Next.js `after()` to acknowledge Meta within timeout while running automations, flows, AI drafts, and outbound webhooks (`export const maxDuration = 60`).
- **Async Webhook Queue (`ASYNC_WEBHOOK_QUEUE`):** Keep `ASYNC_WEBHOOK_QUEUE=false` at launch (uses Next.js `after()` for instant Shared Inbox delivery). Only flip to `true` once a persistent sub-minute worker (e.g., Railway) is attached to poll `/api/workers/process-webhooks` — running it on a 1–5 minute cron would introduce inbox lag.
- **Commercial Workers (`vercel.json`):** Native Vercel Crons send `GET` requests with `Authorization: Bearer <CRON_SECRET>`. All three worker routes (`/api/workers/process-webhooks`, `/api/workers/check-sla`, `/api/workers/send-roi-receipts`) export both `GET` and `POST` using constant-time `verifyCronBearerToken` verification. `vercel.json` schedules:
  - `/api/workers/check-sla` daily at 03:00 UTC (`0 3 * * *`) for Vercel Hobby staging compatibility (switch to `*/15 * * * *` once upgraded to Vercel Pro)
  - `/api/workers/send-roi-receipts` on the 1st, 2nd and 3rd at 03:00 UTC (`0 3 1-3 * *`). Each workspace gets one receipt a month; the later runs only send receipts that failed before
  - Note: set `CRON_SECRET` in Vercel Environment Variables so Vercel automatically sends the matching Bearer token to scheduled cron invocations.
- **Broadcast Resume (`src/app/api/whatsapp/broadcast/[id]/resume/route.ts`):** Sets `export const maxDuration = 300`; actual execution ceiling depends on your Vercel plan and Fluid Compute settings.
- **Automation & Flow Crons (`/api/automations/cron` & `/api/flows/cron`):** Run timed Wait steps and close abandoned flows. They accept Vercel's `Authorization: Bearer <CRON_SECRET>` and, for any other scheduler, `x-cron-secret: <AUTOMATION_CRON_SECRET>`.
  - `vercel.json` calls each once a day, the most a Hobby plan allows. That is only a safety net: a "wait 10 minutes" step would continue hours late.
  - On Vercel Pro, change both schedules to `*/5 * * * *`. On Hobby, have an external scheduler call them every 5 minutes with the `x-cron-secret` header.

---

## 5. Commercial Hosting Note

Vercel's free **Hobby** plan is restricted to personal, non-commercial use under Vercel's terms of service. Upgrade to **Vercel Pro** (or move to commercial infrastructure) before onboarding paying Zest customers.

---

## 6. Post-Deploy Verification Checklist

1. `GET /api/health` returns HTTP `200` with `{ "status": "ok", "checks": { "database": "ok" } }`.
2. Unauthenticated visit to `/dashboard` redirects to `/login`; unauthenticated `GET /api/flows` returns `401`.
3. Sign up / sign in / `/forgot-password` / `/reset-password` redirect via `/auth/callback` on the live domain (not `localhost`).
4. Dashboard, Inbox, Contacts, Pipelines, Automations, Flows, Broadcasts, AI agents, and Settings load with your Singapore Supabase data and persist changes after reload.

---

## 7. Troubleshooting `500 MIDDLEWARE_INVOCATION_FAILED`

If `https://<your-app>.vercel.app/` shows `500 MIDDLEWARE_INVOCATION_FAILED`:

1. Confirm `NEXT_PUBLIC_SUPABASE_URL` (`https://mqesptvpthqmhrrpnjfi.supabase.co`) and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_...`) are both configured in **Vercel → Settings → Environment Variables** for the **Production** target (and trimmed with no extra quotes or spaces).
2. Trigger a fresh **Redeploy** (Next.js inlines `NEXT_PUBLIC_*` values at build time into the Edge Middleware bundle, so changing env vars without redeploying does not update the existing deployment).
3. Check **Vercel → Logs** for `[middleware] Supabase public config unavailable` or `[middleware] Unexpected auth exception` to identify whether env vars were missing during build or Supabase auth failed at runtime. Public routes stay online while protected `/dashboard` routes redirect securely to `/login` when auth is unavailable.
