import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, Sparkles, Wrench } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  title: "Help & Setup Center",
  description:
    "Plain-English guides for connecting your WhatsApp Business number, inviting teammates, and understanding messaging rules.",
  alternates: { canonical: "/help" },
  robots: { index: true, follow: true },
};

export default function HelpPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#F2C313] bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
            Help &amp; setup
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A]">
            Get started smoothly with Zest.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#62666D]">
            Clear answers for connecting your business WhatsApp number, understanding reply windows,
            and inviting your team.
          </p>
        </div>

        <section className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#62666D]">
            <MessageCircle className="size-4 text-[#17181A]" aria-hidden="true" />
            <span>1. Connecting your WhatsApp Business number</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#17181A]">
            What you need before going live
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[#62666D]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>
                <strong className="text-[#17181A]">Your Meta Business account:</strong> Connect
                your approved business WhatsApp number inside{" "}
                <strong className="text-[#17181A]">Settings → WhatsApp connection</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>
                <strong className="text-[#17181A]">Existing phone numbers:</strong> Before moving an
                active mobile app number to the Business platform, disconnect it from the mobile app
                first so Meta can transfer it safely.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>
                <strong className="text-[#17181A]">Try first with sample data:</strong> Use Instant
                Sandbox during onboarding to learn the workspace before connecting your real number.
              </span>
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#62666D]">
            <ShieldCheck className="size-4 text-[#17181A]" aria-hidden="true" />
            <span>2. Messaging windows &amp; charges</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#17181A]">
            How the 24-hour reply window works
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#62666D]">
            When a customer messages you, a 24-hour window opens for normal replies. After 24 hours
            with no new message from the customer, Zest prompts you to pick a pre-approved message
            template so your business stays within WhatsApp rules.
          </p>
          <p className="mt-4 rounded-xl border border-[#DADCE0] bg-[#F4F5F6] p-4 text-xs leading-relaxed text-[#17181A]">
            Since October 1, 2026, Meta provides 1,000 free service replies per number each month.
            Replies beyond 1,000 and approved utility templates (even inside a 24-hour window) are
            billed directly by Meta at official rates. Conversations started from Click-to-WhatsApp
            ads stay free during the active 72-hour ad window.
          </p>
        </section>

        <section className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#62666D]">
            <Sparkles className="size-4 text-[#17181A]" aria-hidden="true" />
            <span>3. Optional AI reply helper</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#17181A]">
            Always optional, always reviewed by your team
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#62666D]">
            Zest works completely without AI. If you turn on AI reply suggestions on Growth,
            Business, or Agency plans, you connect your own AI account and your team reviews drafts
            before sending.
          </p>
        </section>

        <details className="rounded-2xl border border-[#DADCE0] bg-white p-6">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#17181A]">
            <Wrench className="size-4" aria-hidden="true" />
            <span>Advanced technical setup notes (for administrators &amp; developers)</span>
          </summary>
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#62666D]">
            <p>
              Administrators configuring self-hosted or custom integrations can find advanced
              settings under <strong className="text-[#17181A]">Settings → Advanced settings</strong>.
              Credentials are stored encrypted at rest and verified against Meta&apos;s servers before
              activation.
            </p>
            <p>
              Need guided onboarding instead? One-time setup assistance is available for ₹2,499 +
              GST (and waived on annual Growth, Business, and Agency plans).
            </p>
          </div>
        </details>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/demo"
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
          >
            <span>Explore interactive tour</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/pricing"
            className="inline-flex h-11 items-center rounded-full border border-[#DADCE0] bg-white px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F4F5F6]"
          >
            View pricing
          </Link>
        </div>
      </div>
    </MarketingShell>
  );
}
