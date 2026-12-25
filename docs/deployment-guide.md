# Production Deployment & Operations Guide — Zest

## 1. Prerequisites
- Node.js `>= 22.12.0` (`npm@10+`)
- Supabase project (currently configured for `https://mqesptvpthqmhrrpnjfi.supabase.co`, Singapore region)
- Meta for Developers App + WhatsApp Business Account (for live messaging)
- Hosting platform supporting Next.js App Router standalone server or Node runtime (Vercel / Node / Docker via `docs/docker.md`)

## 2. Database Migration & Verification (Required First)
```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref <project-ref>
npx.cmd supabase db push --dry-run
npx.cmd supabase db push
npm.cmd run db:check
```
Confirm `npm.cmd run db:check` outputs `21/21 present`, all 3 private buckets (`chat-media`, `flow-media`, `avatars`), and `unlinked/missing profile: 0`.

## 3. Environment Variables (Set Securely in Host Platform — Never Commit)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ENCRYPTION_KEY` (64-char hex key — rotate only using `scripts/reencrypt-secrets.mts`)
- `META_APP_SECRET` (required for HMAC webhook verification before live WhatsApp traffic)
- `NEXT_PUBLIC_SITE_URL` (canonical production `https://...` origin for `sitemap.xml`, `robots.txt`, OpenGraph)
- `NEXT_PUBLIC_APP_LOCALE` (`en` default; `en | es | ko | pt` supported)
- Ensure `NEXT_PUBLIC_UI_PREVIEW` is **unset / false** in production.

## 4. Build, Verification & Start
```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
npm.cmd run start
```
Verify `/api/health` returns HTTP `200` (`{ "status": "ok", "checks": { "database": "ok" } }`).
