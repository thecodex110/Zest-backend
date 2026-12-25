# Zest — Zero-Markup WhatsApp Sales CRM & Oct-2026 Cost Guard

Multi-tenant WhatsApp Business Cloud API CRM built for sales teams and digital agencies — direct Meta billing (**0% message markup**), live post-October-2026 cost protection, vertical sales playbooks, and full workspace data ownership.

![Next.js 16.4.6](https://img.shields.io/badge/Next.js-16.4.6-071F19?logo=nextdotjs)
![React 19.2.4](https://img.shields.io/badge/React-19.2.4-071F19?logo=react)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase)
![License: MIT](https://img.shields.io/badge/License-MIT-45A982.svg)

---

## Core Platform Capabilities

- **Shared Team Inbox:** Multiple agents on official WhatsApp Business Cloud API numbers with conversation assignment, status tracking, internal notes, media/voice handling, and live session window indicators.
- **Oct-2026 Cost Guard:**
  - Per-number monthly free service reply meter (1,000 free replies/month/number) and 72-hour Click-to-WhatsApp (CTWA) free entry window detection.
  - One-Message Reply Condenser to prevent double-texting charges after the free pool is exhausted.
  - Pre-submit Utility Template Category Guard flagging promotional keywords before Meta reclassifies templates to Marketing rates (7.5x cost).
  - Pre-send Broadcast Cost Estimator (by country rate card + 18% GST estimate) and plain-language Meta delivery error diagnostics.
- **Sales Pipelines & Vertical Playbooks:** Kanban pipelines linked to conversations, 1-click draft playbooks (Real Estate, Coaching Institutes, Interior/B2B), instant sandbox onboarding, and stalled-deal / unanswered-chat SLA alerts.
- **Broadcasts & No-Code Automations:** Meta-approved template broadcasts with per-recipient variable substitution, chunked resume safety, and delivery/read tracking, plus visual Flows and event-driven automations (inbound, keyword, contact, and schedule triggers; branches, waits, tags, webhooks).
- **BYO-Key AI Assistant & RAG Knowledge Base:** Bring your own OpenAI or Anthropic key (encrypted at rest, zero per-seat AI markup) for 1-click reply drafts, capped auto-replies with human handoff, and hybrid knowledge retrieval (Postgres full-text + `pgvector`).
- **Multi-WABA & Agency Suite:** Multi-number `phone_number_id` routing, workspace WABA switcher, public Oct-2026 TCO Savings Calculator (`/calculator`), dated competitor comparisons (`/compare/[slug]`), and 20% recurring agency referral tracking.
- **Zest Switch Migration Hub:** Platform CSV presets (WATI, Interakt, AiSensy, WhatsApp Business App), E.164 normalization, deduplication modes, DPDP opt-in consent attestation, failed-row export, and Meta template parity reconciliation.
- **Commercial Billing & Zero Lock-In:** Razorpay INR subscriptions (`Starter ₹499`, `Growth ₹999`, `Business ₹1,999`, `Agency ₹3,999` + optional `₹2,499` Guided Setup add-on; 0% Meta markup), server-side quota enforcement, 1-click cancellation, and unrestricted CSV/JSON workspace export.
- **Monthly ROI Receipts & Health Monitoring:** Automated monthly won-deals and savings summaries via Resend plus WhatsApp quality rating (`GREEN`/`YELLOW`/`RED`) drop alerts.
- **Public REST API & MCP Server:** Scoped, revocable API keys for `/api/v1` (see [docs/public-api.md](./docs/public-api.md)) and a Model Context Protocol server in [`mcp-server/`](./mcp-server) for Claude, Cursor, and AI workflows (see [docs/mcp.md](./docs/mcp.md)).

---

## Tech Stack

- **App:** Next.js `16.4.6` (App Router, Turbopack), React `19.2.4`, TypeScript `^6`, Tailwind CSS v4
- **Data & Auth:** Supabase (Postgres, Auth, Storage, Realtime, RLS, `pgvector`)
- **Messaging & Integrations:** Meta WhatsApp Cloud API, Razorpay `^2.9.9`, Resend `^6.51.2`, Zod `^4.6.7`
- **Testing & Runtime:** Vitest `^5.1.2` (`217` test files), Node.js `24.x`

---

## Local Setup

```bash
npm install
cp .env.example .env.local   # populate Supabase, Meta, Razorpay, Resend, ENCRYPTION_KEY & CRON_SECRET
npm run dev                  # starts on http://localhost:3001
```

Open <http://localhost:3001> (redirects to `/login` or `/dashboard` if authenticated).

- **UI Locales:** Ships with English, Korean, Brazilian Portuguese, and Spanish (`NEXT_PUBLIC_APP_LOCALE=en|ko|pt|es`; catalogues live in `messages/`).
- **Containers:** See [docs/docker.md](./docs/docker.md) for Dockerfile and Docker Compose usage.

---

## Verification & Quality Checks

```bash
npm run lint
npm run typecheck
npx vitest run
npm run build
node --env-file-if-exists=.env.local scripts/check-schema.mjs --include-commercial
```

---

## Production Deployment & Operations

Zest runs on any Node.js `24.x` host and is configured for **Vercel Pro** + **Supabase Pro** (recommended for sub-daily crons, daily DB backups, and zero idle auto-pause). See [docs/vercel-deployment.md](./docs/vercel-deployment.md).

- **Scheduled Workers (`vercel.json`):** `/api/workers/check-sla` (daily at 03:00 UTC; use `*/15 * * * *` on Vercel Pro) and `/api/workers/send-roi-receipts` (monthly, 1st to 3rd at 03:00 UTC), exporting both `GET` and `POST` authenticated via `Authorization: Bearer <CRON_SECRET>`.
- **Runtime Flags:**
  - `ENFORCE_PLAN_LIMITS`: set `true` to enforce subscription entitlements (`false` to bypass immediately).
  - `ASYNC_WEBHOOK_QUEUE`: keep `false` (uses instant `after()` delivery) unless a persistent sub-minute worker invokes `/api/workers/process-webhooks`.
- **Multiple WABAs:** Supports multiple WhatsApp numbers per account with explicit `phone_number_id` routing; `META_APP_SECRET` accepts comma-separated app secrets if spanning multiple Meta Apps ([docs/multi-waba.md](./docs/multi-waba.md)).
- **Encryption Key Rotation:** Rotate stored credentials safely using `ENCRYPTION_KEYS` and `npm run secrets:reencrypt` before retiring older keys ([docs/encryption-key-rotation.md](./docs/encryption-key-rotation.md)).
- **Auth Redirects:** Configure your production domain and `/auth/callback` in Supabase Auth URL settings so confirmation and password-reset links return to your live domain ([docs/auth-emails.md](./docs/auth-emails.md)).
- **Troubleshooting:** See [docs/whatsapp-connection-troubleshooting.md](./docs/whatsapp-connection-troubleshooting.md).

---

## Security & Compliance

- **Tenant Isolation:** Row-Level Security (RLS) enforced across all `37` base tables and `14` commercial tables (`001`–`077`); server-only webhook/billing/dedup tables restrict writes to `service_role`.
- **Crypto & Transport:** AES-256-GCM credential encryption, constant-time (`crypto.timingSafeEqual`) raw-body HMAC verification on Meta and Razorpay webhooks, CSP headers, and private Supabase Storage buckets (`avatars`, `flow-media`, `chat-media`).
- **Zero Lock-In Guarantee:** Inbound webhook ingestion, historical inbox viewing, and full workspace data export remain accessible regardless of subscription status.
- **Stable Protocol Identifiers:** Existing public API key prefix (`wacrm_live_`), signed webhook headers (`X-Wacrm-Event`, `X-Wacrm-Webhook-Id`, `X-Wacrm-Signature`), and MCP package identifier (`wacrm-mcp`) remain supported for backward compatibility; `mcp-server/` accepts both `ZEST_*` (preferred) and `WACRM_*` env vars.

---


