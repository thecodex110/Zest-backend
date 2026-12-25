# Architecture & Multi-Tenancy Audit — Zest

## 1. Current Repository Tenancy Model

Inspection of `supabase/migrations/001_initial_schema.sql` through `070_whatsapp_config_app_secret_binding.sql` and API routes shows the following architecture:

- **Model classification:** **Multi-user organization workspaces (single account per user)** backed by Supabase Auth + PostgreSQL Row-Level Security (RLS).
- **Root tenancy boundary:** `public.accounts` (`owner_user_id` unique per owner). Every operational table (`contacts`, `tags`, `custom_fields`, `pipelines`, `deals`, `conversations`, `messages`, `message_templates`, `broadcasts`, `automations`, `flows`, `ai_config`, `ai_knowledge`, `notifications`, `api_keys`, `webhook_endpoints`, `whatsapp_config`) carries `account_id`.
- **Single-account-per-user invariant:** `profiles.account_id` and `profiles.account_role` (`owner | admin | agent | viewer`) bind each user to one active organization via `is_account_member(account_id, min_role)`.
- **Scoped team invitations:** Invites hash tokens cleanly (`account_invitations.token_hash`), redeem via RPC, and reassign the invited user's `account_id` atomically while cleaning up any empty personal workspace.

## 2. Strengths Verified in Code

- **Server-side authorization:** Service-role API routes (`/api/flows`, `/api/automations`, `/api/whatsapp/*`, `/api/v1/*`, `/api/account/*`) enforce `requireRole(...)` or resolve membership against `profiles.account_id` before executing queries.
- **No frontend-only security:** Postgres RLS enforces read/write visibility across `authenticated` sessions, and `anon` has no `SELECT` grants on `public` tenant tables (`064_explicit_api_grants.sql`).
- **Tenant-scoped media buckets:** Private buckets (`avatars`, `flow-media`, `chat-media`) scope object policies to authenticated account members (`043`, `069`).
- **Automated tenant isolation unit tests:** Existing test suites under `src/lib/automations/engine.test.ts`, `src/app/api/whatsapp/webhook/account-scope.test.ts`, and `src/app/api/v1/*` verify cross-account write/read rejections in mocked Vitest harnesses.

## 3. Architectural Constraints for Commercial Multi-Tenant SaaS

1. **One account per email login today:** A single email login cannot currently switch across multiple client workspaces (Agency plan requirement). Before launching the **Agency (₹2,499/mo)** multi-client feature, `profiles.account_id` would need a dedicated join table (`account_memberships`) plus session active-workspace switching and explicit workspace billing entitlements. This caveat is transparently surfaced on `/pricing` and in `Settings → Plan & billing`.
2. **One WhatsApp Business number per workspace:** `whatsapp_config` enforces `UNIQUE(account_id)`. Supporting multiple numbers under one workspace requires removing that constraint and threading `whatsapp_config_id` through inbox/broadcast selectors (`Business` plan caveat noted honestly).
3. **Database migrations currently unapplied on linked remote:** All 21 tables returned `PGRST205` during live schema probing (`npm run db:check`), meaning live multi-tenant E2E verification remains blocked until the owner pushes `001`–`070`.
