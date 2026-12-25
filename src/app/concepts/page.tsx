import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Creative Concept Studio (Internal)",
  robots: { index: false, follow: false },
};

export default function ConceptsPrototypePage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div>
          <Badge variant="outline" className="mb-3">
            Phase 2 Internal Prototypes · Not Indexed
          </Badge>
          <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Three Zest Creative Directions Side-by-Side
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">
            Live browser-renderable hero prototypes comparing editorial warmth, dark cinematic
            authority, and interactive journey storytelling. See{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">
              docs/creative-direction.md
            </code>{" "}
            for the selection rationale.
          </p>
        </div>

        <div className="grid gap-6">
          {/* Concept A */}
          <section className="rounded-3xl border-2 border-primary/50 bg-[#FAF9F5] p-8 text-[#141413]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1EC] px-3 py-1 text-xs font-semibold text-[#C83E0E]">
                <CheckCircle2 className="size-3.5" /> Selected Foundation — Concept A: Expressive Editorial
              </span>
              <span className="font-mono text-xs text-[#52504C]">#FAF9F5 / #141413 / #C83E0E</span>
            </div>
            <div className="mt-6 grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <h2 className="font-display text-4xl font-semibold tracking-[-0.03em]">
                  Every WhatsApp enquiry, turned into organized growth.
                </h2>
                <p className="mt-3 text-sm text-[#52504C]">
                  Warm paper editorial rhythm, oversized Bricolage Grotesque voice, and daylight
                  clarity designed for Indian SMB teams.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
                <p className="text-xs font-semibold text-[#C83E0E]">Editorial Contrast Card</p>
                <p className="mt-2 text-sm font-medium">Rohan Deshmukh · Assigned to Ananya</p>
                <p className="mt-1 text-xs text-[#52504C]">Deal: ₹1,45,00,000 · Qualified</p>
              </div>
            </div>
          </section>

          {/* Concept B */}
          <section className="rounded-3xl border border-[#282C32] bg-[#0D0E10] p-8 text-[#F5F3EE]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2A150E] px-3 py-1 text-xs font-semibold text-[#FF6B3D]">
                Concept B — Premium Cinematic (Adopted as Zest Dark Mode)
              </span>
              <span className="font-mono text-xs text-[#A6A198]">#0D0E10 / #141619 / #FF6B3D</span>
            </div>
            <div className="mt-6 grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <h2 className="font-display text-4xl font-semibold tracking-[-0.03em] text-white">
                  Precision command center for modern customer teams.
                </h2>
                <p className="mt-3 text-sm text-[#A6A198]">
                  Obsidian studio restraint with high-contrast monochrome hierarchy and focused citrus
                  signifiers.
                </p>
              </div>
              <div className="rounded-2xl border border-[#282C32] bg-[#141619] p-5">
                <p className="text-xs font-semibold text-[#FF6B3D]">Obsidian Telemetry</p>
                <p className="mt-2 text-sm font-medium text-white">24h Cloud API window active</p>
                <p className="mt-1 text-xs text-[#A6A198]">Zero middleman markups</p>
              </div>
            </div>
          </section>

          {/* Concept C */}
          <section className="rounded-3xl border border-border bg-surface p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" /> Concept C — Interactive Product World (Paired Inside Hero &amp; Tour)
              </span>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-semibold">
                  Watch live messages become assigned deals step-by-step.
                </h2>
                <p className="mt-2 text-sm text-text-secondary">
                  Integrated directly into the homepage hero and interactive walkthrough, and
                  expanded into the full interactive demo at /demo.
                </p>
              </div>
              <Link href="/" className={cn(buttonVariants({ size: "lg" }), "gap-1.5")}>
                <span>View active landing page</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </MarketingShell>
  );
}
