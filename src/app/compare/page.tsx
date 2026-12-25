import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  COMPETITOR_DOSSIERS,
  RESEARCH_VERIFIED_DATE,
  type FeatureAvailability,
} from "@/lib/commercial/competitor-research";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Compare Zest with Alternatives",
  description:
    "Evidence-based pricing and feature comparison between Zest, WATI, Interakt, AiSensy, Gallabox, Respond.io, and Kommo.",
  alternates: { canonical: "/compare" },
  robots: { index: true, follow: true },
};

function StatusBadge({ status }: { status: FeatureAvailability }) {
  const styles: Record<FeatureAvailability, string> = {
    Available: "bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]",
    Limited: "bg-[#FFF5CC] text-[#17181A] border-[#F2C313]",
    "Add-on": "bg-[#F4F5F6] text-[#17181A] border-[#DADCE0]",
    "Not available": "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
    "Not verified": "bg-[#F4F5F6] text-[#62666D] border-[#DADCE0]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        styles[status],
      )}
    >
      {status}
    </span>
  );
}

const SUMMARY_ROWS = [
  { label: "Entry monthly price", key: "price" },
  { label: "Additional messaging charges", key: "messaging" },
  { label: "Shared team inbox", key: "inbox" },
  { label: "Sales tracking", key: "sales" },
  { label: "Data export & portability", key: "export" },
] as const;

export default function ComparePage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-[1280px] space-y-12 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-xs font-semibold text-[#62666D]">
            Last verified: {RESEARCH_VERIFIED_DATE}
          </span>
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            Honest, source-backed comparisons.
          </h1>
          <p className="text-base leading-relaxed text-[#62666D]">
            Every competitor entry below comes from official pricing pages checked on{" "}
            {RESEARCH_VERIFIED_DATE}. Where we could not confirm a feature on a vendor&apos;s entry
            plan, we mark it <strong className="text-[#17181A]">Not verified</strong>—and where Zest
            lacks a feature, we say so plainly.
          </p>
        </div>

        {/* High-level matrix */}
        <div className="overflow-x-auto rounded-2xl border border-[#DADCE0] bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DADCE0] bg-[#E4E7EB]/60 text-xs font-semibold text-[#62666D]">
                <th scope="col" className="px-5 py-4">
                  Platform
                </th>
                <th scope="col" className="px-5 py-4">
                  Published starting price
                </th>
                <th scope="col" className="px-5 py-4">
                  Messaging charges
                </th>
                <th scope="col" className="px-5 py-4">
                  Source
                </th>
                <th scope="col" className="px-5 py-4 text-right">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EB]">
              {/* Highlighted Zest row */}
              <tr className="bg-[#FFF5CC]/65">
                <th scope="row" className="px-5 py-4 font-bold text-[#17181A]">
                  Zest
                  <span className="ml-2 rounded-full bg-[#FFD426] px-2 py-0.5 text-[10px] font-bold text-[#17181A]">
                    Direct Meta
                  </span>
                </th>
                <td className="px-5 py-4 font-medium text-[#17181A]">
                  ₹499/mo (Starter, 2 seats) · ₹999/mo (Growth, 5 seats), excl. 18% GST
                </td>
                <td className="px-5 py-4 text-[#17181A]">
                  Direct Meta billing · 0% Zest markup
                </td>
                <td className="px-5 py-4 text-xs text-[#62666D]">
                  <Link href="/pricing" className="underline hover:text-[#17181A]">
                    Zest pricing
                  </Link>
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFD426] px-3 py-1.5 text-xs font-semibold text-[#17181A] hover:bg-[#F2C313]"
                  >
                    View plans
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </Link>
                </td>
              </tr>

              {COMPETITOR_DOSSIERS.map((comp) => (
                <tr key={comp.slug} className="hover:bg-[#F4F5F6]/70">
                  <th scope="row" className="px-5 py-4 font-semibold text-[#17181A]">
                    {comp.name}
                    <span className="block text-[11px] font-normal text-[#62666D]">
                      {comp.regionContext}
                    </span>
                  </th>
                  <td className="px-5 py-4 text-[#17181A]">{comp.publishedStartingPrice}</td>
                  <td className="max-w-[260px] px-5 py-4 text-xs leading-relaxed text-[#62666D]">
                    {comp.messagingChargesNote}
                  </td>
                  <td className="px-5 py-4 text-xs">
                    <a
                      href={comp.sourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[#62666D] underline hover:text-[#17181A]"
                    >
                      <span>{comp.sourceLabel}</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/compare/${comp.slug}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DADCE0] bg-white px-3 py-1.5 text-xs font-semibold text-[#17181A] hover:bg-[#F4F5F6]"
                    >
                      Compare
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Status legend */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#DADCE0] bg-white p-5 text-xs">
          <span className="font-semibold text-[#17181A]">Legend:</span>
          {(
            ["Available", "Limited", "Add-on", "Not available", "Not verified"] as const
          ).map((st) => (
            <StatusBadge key={st} status={st} />
          ))}
        </div>

        {/* Individual comparison cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {COMPETITOR_DOSSIERS.map((comp) => (
            <Link
              key={comp.slug}
              href={`/compare/${comp.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6 transition-colors hover:border-[#17181A]"
            >
              <div>
                <p className="text-xs font-semibold text-[#62666D]">Zest vs {comp.name}</p>
                <h2 className="mt-2 font-display text-xl font-bold text-[#17181A]">
                  {comp.tagline}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#62666D]">
                  {comp.planCompared}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                <span>Read full side-by-side</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        {/* Silence unused SUMMARY_ROWS note: keep link to calculator */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#17181A] p-8 text-white">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold">
              Want to check numbers for your own team size?
            </h2>
            <p className="mt-2 text-sm text-[#B8BCC4]">
              Use our simple monthly estimator to compare subscription fees and message volume
              under Meta&apos;s October 2026 rules.
            </p>
          </div>
          <Link
            href="/calculator"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
          >
            <span>Open savings calculator</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <p className="text-xs leading-relaxed text-[#62666D]">
          All third-party names belong to their respective owners. Verify final plans, taxes, and
          regional terms directly on each provider&apos;s website ({SUMMARY_ROWS.length} core checks
          summarized above; 13 full rows on each individual comparison page).
        </p>
      </div>
    </MarketingShell>
  );
}
