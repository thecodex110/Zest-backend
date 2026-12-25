# Security Policy

Thank you for helping keep **Zest** and its customers safe.

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Please report security issues privately via email:

- **Email:** `[SECURITY_EMAIL]` (subject: `[Zest Security Report]`)

Please include:
- A clear description of the vulnerability and potential impact.
- Reproduction steps or a minimal proof of concept.
- The affected route, component, or commit SHA.
- Whether you would like credit upon coordinated disclosure.

## Response Targets

- **Acknowledgement:** within 72 hours.
- **Initial triage & severity assessment:** within 7 days.
- **Remediation & coordinated disclosure:** prioritized by severity (critical webhook/auth/RLS issues patched immediately).

## Scope

In scope:
- Application routes, authentication, Row-Level Security (RLS) policies, webhook signature verification (`X-Hub-Signature-256`, `x-razorpay-signature`), `CRON_SECRET` worker authentication, encryption routines, and public API (`/api/v1`) endpoints.

Out of scope:
- Vulnerabilities solely inside upstream third-party services (Vercel, Supabase, Meta Platforms, Razorpay, Resend) — please report those directly to the respective vendor.
- Social engineering, phishing, or denial-of-service testing against live customer workspaces.

## Safe Harbor

Good-faith security research that avoids customer data destruction, privacy violations, and service disruption will not face legal action from Zest.
