import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Zest SaaS terms covering direct Meta Cloud API billing, 0% markup, 1-click cancellation, refunds, DPDP duties, and MIT attribution.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6 sm:py-20">
        <div
          role="note"
          className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs font-semibold tracking-wide text-foreground"
        >
          [LEGAL COUNSEL REVIEW REQUIRED BEFORE LIVE BILLING] — These terms are a structured SaaS
          draft and must be reviewed by qualified Indian legal counsel before live billing opens.
        </div>

        <header className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Terms of Service
          </h1>
          <p className="text-xs text-text-tertiary">
            Effective Date: December 24, 2026 · Operator: [LEGAL_ENTITY_NAME] · Registered Office:{" "}
            [REGISTERED_ADDRESS]
          </p>
        </header>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">
            1. Direct Meta Cloud API Billing &amp; WABA Ownership (0% Markup)
          </h2>
          <p>
            Zest provides CRM, shared inbox, pipeline, automation, and cost-guard software only.
            You retain <strong>100% ownership and administrative control</strong> of your WhatsApp
            Business Account (WABA), phone numbers, approved templates, and Meta Business Manager.
          </p>
          <p>
            Zest charges <strong>0% markup</strong> on WhatsApp Business messages and maintains{" "}
            <strong>no prepaid messaging wallet</strong>. All Meta conversation/per-message fees
            (including post-October 1, 2026 utility and service reply charges above Meta&apos;s
            1,000 monthly free service-reply allowance per number) are billed directly to you by
            Meta Platforms, Inc. Cost estimates shown in Zest are informational aids only.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">
            2. Subscriptions, 1-Click Cancellation &amp; Refund Policy
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Billing &amp; Taxes:</strong> Software plans are billed in INR via Razorpay
              (monthly or annual), exclusive of applicable GST. Optional one-time concierge setup
              fees are separate from recurring software fees unless expressly waived on eligible
              annual plans.
            </li>
            <li>
              <strong>1-Click Cancellation:</strong> Workspace Owners may cancel recurring renewal
              directly inside <em>Settings → Plan &amp; Billing</em> with zero retention calls or
              exit barriers. Access continues until the end of the current paid billing period.
            </li>
            <li>
              <strong>Zero Lock-In Guarantee:</strong> Even if a subscription becomes{" "}
              <code>past_due</code>, <code>canceled</code>, or <code>expired</code>, Zest never
              blocks inbound WhatsApp webhook ingestion, historical inbox reading, or 1-click full
              workspace data export (contacts, deals, templates, conversation metadata).
            </li>
            <li>
              <strong>Refunds:</strong> Initial 14-day trial periods incur no subscription charge.
              For accidental duplicate charges or qualifying billing errors, email [SUPPORT_EMAIL]
              within 7 days of charge. Partial-month pro-rata refunds for canceled active periods
              and completed concierge setup work are non-refundable except where required by Indian
              law.
            </li>
          </ul>
        </section>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">
            3. Acceptable Use, WhatsApp Policy &amp; DPDP Compliance
          </h2>
          <p>
            You agree to comply with Meta&apos;s WhatsApp Business Messaging Policy, Commerce
            Policy, and India&apos;s DPDP Act &amp; Rules 2025. Specifically, you must obtain prior
            opt-in consent before messaging recipients, honor opt-out requests immediately, avoid
            unsolicited bulk spam, and refrain from using Zest for illegal, deceptive, or harmful
            campaigns. Zest may suspend abusive sending features to protect platform integrity.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">
            4. Third-Party Sub-Processors &amp; Optional AI Keys
          </h2>
          <p>
            Zest integrates with Vercel, Supabase, Meta Platforms, Razorpay, and Resend to deliver
            the service (see our Privacy Policy for details). Bring-Your-Own AI integrations bill
            directly to your chosen LLM provider; you remain responsible for reviewing AI-assisted
            drafts before sending to customers.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">
            5. Open-Source MIT Attribution &amp; Liability
          </h2>
          <p>
            Zest builds on upstream MIT-licensed software. Original copyright attribution for{" "}
            <strong>Arnas Donauskas</strong> (<code>ArnasDon/wacrm</code>) is preserved verbatim in
            the repository <code>LICENSE</code> file alongside Zest&apos;s copyright notice.
          </p>
          <p>
            To the maximum extent permitted by law, [LEGAL_ENTITY_NAME]&apos;s aggregate liability
            arising from the service is limited to subscription fees paid by you in the three (3)
            months preceding the claim. Nothing in these terms limits liability that cannot be
            excluded under applicable Indian law.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">6. Contact &amp; Grievances</h2>
          <p className="text-xs text-foreground">
            Support: [SUPPORT_EMAIL] · Grievance Officer: [GRIEVANCE_OFFICER_NAME] (
            [GRIEVANCE_EMAIL]) · Entity: [LEGAL_ENTITY_NAME], [REGISTERED_ADDRESS]
          </p>
        </section>
      </div>
    </MarketingShell>
  );
}
