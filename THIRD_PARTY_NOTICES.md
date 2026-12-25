# Third-Party Notices

## Core Open-Source Foundation

Portions of this application are derived from **wacrm**, originally authored by **Arnas Donauskas** (`ArnasDon/wacrm`) and licensed under the **MIT License**.

The original MIT copyright notice (`Copyright (c) 2026 Arnas Donauskas`) and permission grant are preserved verbatim in [LICENSE](./LICENSE).

### Backward-Compatible Protocol Identifiers Retained from Core
To avoid breaking existing customer API keys, webhook consumers, or database tooling, the following stable technical identifiers remain supported:
- Public API key prefix: `wacrm_live_`
- Outbound signed webhook headers: `X-Wacrm-Event`, `X-Wacrm-Webhook-Id`, `X-Wacrm-Signature`
- Standalone MCP package name & fallback env vars: `wacrm-mcp` and `WACRM_*` (alongside `ZEST_*`)
- Local Supabase CLI project identifier: `project_id = "wacrm"` in `supabase/config.toml`

## Zest Commercial & Proprietary-Domain Extensions

The following subsystems were added for **Zest ([LEGAL_ENTITY_NAME])** (`Copyright (c) 2026 Zest ([LEGAL_ENTITY_NAME])`):
- INR commercial plan catalog, server-side entitlement guards, Razorpay recurring subscriptions, ₹2,499 concierge setup add-on, 1-click cancel, and zero-lock-in data export (`src/lib/commercial/`, `src/app/api/billing/`, `src/app/api/account/export/`)
- Durable async webhook event queue, backoff/dead-letter recovery, and `GET`/`POST` Vercel Cron workers (`src/lib/whatsapp/webhook-queue.ts`, `src/app/api/workers/`)
- Post-October 1, 2026 Cost Guard, 72h CTWA free window ledger, Reply Condenser, pre-submit Utility Template Category Guard, and Meta delivery error translator
- Public Oct-2026 TCO savings calculator (`/calculator`), dated competitor comparison pages (`/compare/[slug]`), and 20% recurring agency referral ledger
- 1-click vertical playbooks, Instant Sandbox seed/wipe, SLA alert rules, multi-WABA selector/switcher, Zest Switch DPDP migration hub (`/settings/switch`), monthly Resend ROI receipts, and quality-rating monitor

## Key Runtime Dependencies

Zest relies on open-source packages including Next.js, React, Tailwind CSS, Supabase JS/SSR, Zod, Vitest, Lucide, Motion, Recharts, Base UI, Dagre, React Flow, and others as declared in `package.json` and `mcp-server/package.json`. Each package remains subject to its respective license.
