# Remaining Work & Known Blockers — Zest

## 1. Immediate Environment Blockers (Owner Action Required)

1. **Database Migrations Status (`mqesptvpthqmhrrpnjfi`)**
   - **Verified Live:** All `37/37` base tables + `14/14` commercial tables (`001`–`077`), late-migration columns, and all 3 private storage buckets (`avatars`, `flow-media`, `chat-media`) are live and pass `node --env-file-if-exists=.env.local scripts/check-schema.mjs --include-commercial`.
2. **Run Chrome Visual, Screenshot & Lighthouse Audit**
   - **Blocker:** Chrome DevTools MCP returned `ENOENT` on `DevToolsActivePort` (remote debugging disabled on host browser).
   - **Fix:** Enable `chrome://inspect/#remote-debugging`, click Allow, inspect key Zest routes (`/`, `/pricing`, `/calculator`, `/compare/*`, `/login`, `/signup`, `/onboarding`, `/dashboard`, `/inbox`, `/contacts`, `/pipelines`, `/playbooks`, `/settings`) across `320px–1920px`.
3. **Configure Live WhatsApp & Commercial Credentials**
   - `META_APP_SECRET`, `RAZORPAY_*`, `CRON_SECRET`, and `RESEND_API_KEY` must be configured in Vercel Production env vars before live billing.
   - Standalone `mcp-server/` supports `ZEST_*` env vars with legacy `WACRM_*` fallbacks; `supabase/config.toml` keeps `project_id = "wacrm"` for CLI link continuity.

## 2. Roadmap Items Explicitly Deferred Before Public Commercial Launch

1. **Server-Side Quota & Entitlement Enforcement** on contact creation, team invites, automations, and storage consumption per `PRICING_PLANS`.
2. **Sandbox Payment Gateway Integration** (Razorpay / Stripe test mode) after merchant onboarding and GST setup.
3. **Multi-Workspace Agency Switching & Multi-Number Routing** (`account_memberships` join table + multiple WABA numbers per account).
4. **Native Ecommerce Integrations** (Shopify / WooCommerce connectors listed honestly as `Planned` today).
5. **Pre-existing Lint Warnings Cleanup:** Clean the 21 inherited `react-hooks/exhaustive-deps` and `@next/next/no-location-assign-relative-destination` warnings across untouched backend/hook files when convenient.
