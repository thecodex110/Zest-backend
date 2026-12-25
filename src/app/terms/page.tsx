import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Zest workspace terms, Meta WhatsApp compliance, and MIT core notice.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6 sm:py-20">
        <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
          Terms of Service
        </h1>
        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">WhatsApp Policy Compliance</h2>
          <p>
            Businesses using Zest must connect authorized WhatsApp Business Accounts in full
            compliance with Meta&apos;s WhatsApp Business Messaging Policy, obtain clear customer
            opt-in for broadcasts, and pay applicable Meta Cloud API charges directly to Meta.
          </p>
        </section>
        <section className="space-y-2 rounded-2xl border border-border bg-surface p-6 text-sm text-text-secondary">
          <h2 className="text-base font-semibold text-foreground">Platform &amp; Open Core</h2>
          <p>
            Zest provides WhatsApp CRM workspace tools on top of open-source MIT software. Underlying
            MIT software notices and copyright from Arnas Donauskas remain preserved in the
            repository LICENSE.
          </p>
        </section>
      </div>
    </MarketingShell>
  );
}
