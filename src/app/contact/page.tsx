import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, PlayCircle } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";

export const metadata: Metadata = {
  title: "Contact & Walkthroughs",
  description:
    "Explore the Zest interactive tour, read plain-English setup guides, or start your workspace.",
  alternates: { canonical: "/contact" },
  robots: { index: true, follow: true },
};

export default function ContactPage() {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <h1 className="font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A]">
          Try Zest yourself—no sales call required.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#62666D]">
          Explore the interactive tour or read our simple step-by-step setup guides anytime.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#FFF5CC] text-[#17181A]">
              <PlayCircle className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold text-[#17181A]">
              Interactive product tour
            </h2>
            <p className="mt-2 text-sm text-[#62666D]">
              Preview customer messages, sales boards, and automatic follow-ups using safe example
              data.
            </p>
            <Link
              href="/demo"
              className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FFD426] px-5 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
            >
              <span>Explore tour</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#E4E7EB] text-[#17181A]">
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold text-[#17181A]">
              Help &amp; setup guides
            </h2>
            <p className="mt-2 text-sm text-[#62666D]">
              Plain-English instructions for connecting your WhatsApp number, inviting teammates,
              and understanding message windows.
            </p>
            <Link
              href="/help"
              className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DADCE0] bg-white px-5 text-sm font-semibold text-[#17181A] hover:bg-[#F4F5F6]"
            >
              <span>Open Help Center</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
