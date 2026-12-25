import { Suspense } from "react";
import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { TcoCalculator } from "@/components/marketing/tco-calculator";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Oct-2026 WhatsApp API Cost & Savings Calculator",
  description:
    "Compare Zest (0% Meta markup) against WATI, AiSensy, Interakt, RichAutomate, and Alsoule under Meta's October 1, 2026 India billing rules.",
  alternates: { canonical: "/calculator" },
  robots: { index: true, follow: true },
};

export default function CalculatorPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <Badge variant="default">Verified October 1, 2026 India Rates</Badge>
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            How much extra markup are you paying on WhatsApp each year?
          </h1>
          <p className="text-base leading-relaxed text-[#62666D]">
            Estimate your monthly and annual cost including 1,000 free monthly service replies per
            number, 18% GST, and zero markup from Zest.
          </p>
        </div>

        <Suspense fallback={<div className="h-64 rounded-2xl border border-border bg-surface" />}>
          <TcoCalculator />
        </Suspense>
      </div>
    </MarketingShell>
  );
}
