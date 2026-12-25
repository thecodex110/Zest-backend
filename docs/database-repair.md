# Database Root Cause Analysis & Repair Guide

## 1. Observed Symptoms

During baseline inspection and earlier user sessions on the development instance, the application reported:

- `"Could not load your permissions — Your account role did not load, so every action is treated as read-only and changes will not save."`
- `[AuthProvider] fetchProfile error: PGRST205 - Could not find the table 'public.profiles' in the schema cache`
- `Failed to load pipelines: "Could not find the table 'public.pipelines' in the schema cache"`
- `[dashboard] overview failed`
- `Failed to load flows: 401` (when unauthenticated or previewed without a valid session)

## 2. Verified Root Cause (Tested Live Against Project)

Diagnostics run directly against `https://mqesptvpthqmhrrpnjfi.supabase.co` via `@supabase/supabase-js` and Supabase CLI established the exact facts:

1. **API keys work cleanly**: Both `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`sb_publishable_...`) and `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_...`) authenticate against `https://mqesptvpthqmhrrpnjfi.supabase.co`. Calling `auth.admin.listUsers()` succeeded and found **1 confirmed auth user** (`86d9fb09...`, `email_confirmed_at` present).
2. **Project is unlinked and unmigrated**:
   - `supabase/.temp/` contains only `cli-latest: v3.6.0` — no `project-ref` is linked.
   - `npx supabase projects list` returned `AccessTokenRequiredError` (no interactive `supabase login` token or `SUPABASE_ACCESS_TOKEN` is configured on this machine).
   - Direct `GET` probes on all core tables (`accounts`, `profiles`, `account_invitations`, `contacts`, `tags`, `custom_fields`, `pipelines`, `pipeline_stages`, `deals`, `conversations`, `messages`, `message_templates`, `broadcasts`, `automations`, `flows`, `ai_config`, `ai_knowledge`, `notifications`, `api_keys`, `webhook_endpoints`, `whatsapp_config`) all returned **`404 PGRST205: Could not find the table 'public.<table_name>' in the schema cache`**.
   - **0 of 68 repository migrations** (`001_initial_schema.sql` through `070_whatsapp_config_app_secret_binding.sql`) have been pushed to the remote database yet.
3. **False-positive `/api/health` probe discovered and fixed**:
   - `probeDatabase()` in `src/lib/health/report.ts` previously called `.from('accounts').select('id', { head: true }).limit(1)`.
   - PostgREST returned `204 No Content` (`error: null`) for `HEAD` even while `public.accounts` was missing (`404 PGRST205` on `GET`), causing `/api/health` to report `200 ok`.
   - `probeDatabase()` now performs a 1-column `GET` (`select('id').limit(1)`) so `/api/health` honestly returns `503 degraded` until migrations are applied.
4. **Actionable UI classification added without weakening security**:
   - `src/hooks/use-auth.tsx` now distinguishes `PGRST205` / `42P01` (`schema_missing`) from unlinked profiles (`unlinked`) and transient network failures (`error`), surfacing a clear setup callout in `AccountAccessAlert` while preserving strict RLS and read-only protection until resolved.

## 3. Orphaned User Bootstrap Behavior

Because the existing auth user (`86d9fb09...`) registered before `001_initial_schema.sql` and `017_account_sharing.sql` were applied, the `on_auth_user_created` trigger did not exist at signup time.

- **Built-in migration safety**: `supabase/migrations/017_account_sharing.sql` includes Step 0 (`Heal orphaned auth.users that never got a profile row`) and `064_explicit_api_grants.sql` grants explicit table/sequence access to `authenticated` and `service_role` on newer Supabase projects.
- **Verification**: Running `npm run db:check` (added in `scripts/check-schema.mjs`) verifies all 21 core tables, all 3 private storage buckets (`chat-media`, `flow-media`, `avatars`), and confirms `unlinked/missing profile: 0` without printing any secret keys or user PII.

## 4. Non-Destructive Repair Procedure (Run by Project Owner)

Run the following commands from `wacrm-main` in your terminal after authenticating Supabase CLI (never pass secret keys in chat):

```powershell
# 1. Authenticate Supabase CLI via browser
npx.cmd supabase login

# 2. Link this repository to your Singapore project
npx.cmd supabase link --project-ref mqesptvpthqmhrrpnjfi

# 3. Preview all pending migrations on the remote database without mutating data
npx.cmd supabase migration list --remote
npx.cmd supabase db push --remote --dry-run

# 4. Push migrations 001..070 cleanly (includes orphan auth.users heal & RLS policies)
npx.cmd supabase db push --remote

# 5. Verify schema, storage buckets, and user profile link (zero secrets printed)
npm.cmd run db:check

# 6. Verify health endpoint now reports { "status": "ok", "checks": { "database": "ok" } }
Invoke-RestMethod http://localhost:3001/api/health
```

### Additional Supabase Dashboard Checks (Manual)

1. **Authentication → URL Configuration**: Set Site URL to `http://localhost:3001` (or your production domain) and add redirect URLs `http://localhost:3001/**` and `/auth/callback`.
2. **Storage Buckets**: Confirm `chat-media`, `flow-media`, and `avatars` are **Private** after migrations `043` / `069` run.
3. **Environment Secrets**: Keep `META_APP_SECRET` populated before enabling live WhatsApp webhooks. Never expose `SUPABASE_SERVICE_ROLE_KEY` or `ENCRYPTION_KEY`.
