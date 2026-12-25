import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";
import { SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";

export const metadata: Metadata = {
  title: "Industry Solutions",
  description:
    "Simple WhatsApp workflows for real estate, coaching institutes, marketing agencies, e-commerce, local businesses, and service teams.",
  alternates: { canonical: "/solutions" },
  robots: { index: true, follow: true },
};

export default function SolutionsIndexPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-[#F2C313] bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
            Solutions by industry
          </span>
          <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            Built for how real teams handle customer messages.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#62666D]">
            See how businesses in six everyday categories keep enquiries organized, follow up on
            time, and track sales from one calm workspace.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS_CATALOG.map((vertical) => (
            <Link
              key={vertical.slug}
              href={`/solutions/${vertical.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-white p-6 transition-colors hover:border-[#17181A]"
            >
              <div>
                <p className="text-xs font-semibold text-[#62666D]">{vertical.shortLabel}</p>
                <h2 className="mt-2 font-display text-xl font-bold text-[#17181A]">
                  {vertical.headline}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#62666D]">{vertical.summary}</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                <span>Explore example</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
