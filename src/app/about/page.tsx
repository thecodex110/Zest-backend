import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  title: "About Zest",
  description:
    "Zest helps businesses manage WhatsApp conversations, customer details, sales tracking, and follow-ups in one simple workspace.",
  alternates: { canonical: "/about" },
  robots: { index: true, follow: true },
};

export default function AboutPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-4xl space-y-12 px-4 py-14 sm:px-6 sm:py-20">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-xs font-semibold text-[#62666D]">
            About Zest
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            Simple tools for teams that sell and support on WhatsApp.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#62666D] sm:text-lg">
            Every day, businesses handle enquiries, bookings, admissions, and repeat orders over
            WhatsApp—yet most teams still pass around one phone or lose track of follow-ups in
            spreadsheets. Zest brings everything into one calm, shared place.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#17181A]">Clear pricing, no markup</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#62666D]">
              Your WhatsApp Business account connects directly to Meta. You pay Meta&apos;s official
              messaging rates directly with zero Zest markup or prepaid wallet lock-in.
            </p>
          </div>
          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#17181A]">Your data stays yours</h2>
            <ul className="mt-3 space-y-2.5 text-sm text-[#62666D]">
              {[
                "Every workspace is kept strictly separate and private.",
                "AI reply help is completely optional and uses your own account.",
                "Cancel anytime in one click and download your customer records.",
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl bg-[#17181A] p-8 text-white sm:p-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFD426]">
                <ShieldCheck className="size-4" />
                <span>See it first</span>
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em]">
                Explore the interactive tour.
              </h2>
            </div>
            <Link
              href="/demo"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
            >
              <span>Open tour</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
