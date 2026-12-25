import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";

import { MarketingShell } from "@/components/marketing/marketing-shell";
import { getSolutionBySlug, SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";

export function generateStaticParams() {
  return SOLUTIONS_CATALOG.map((v) => ({ slug: v.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const solution = getSolutionBySlug(slug);
  if (!solution) return { title: "Solution Not Found" };

  return {
    title: `${solution.shortLabel} WhatsApp Workspace`,
    description: solution.summary,
    alternates: { canonical: `/solutions/${solution.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function SolutionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const solution = getSolutionBySlug(slug);
  if (!solution) notFound();

  return (
    <MarketingShell>
      <div className="mx-auto max-w-[1280px] space-y-14 px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <Link
          href="/solutions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#62666D] hover:text-[#17181A]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>All solutions</span>
        </Link>

        <div className="grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <span className="inline-flex items-center rounded-full border border-[#F2C313] bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
              {solution.shortLabel} · {solution.audience}
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
              {solution.headline}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#62666D] sm:text-lg">
              {solution.summary}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FFD426] px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
              >
                <span>Get started</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex h-11 items-center rounded-full border border-[#DADCE0] bg-white px-6 text-sm font-semibold text-[#17181A] hover:bg-[#F4F5F6]"
              >
                See interactive tour
              </Link>
            </div>
          </div>

          {/* Fictional example card */}
          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6 shadow-[0_20px_44px_-16px_rgba(23,24,26,0.1)]">
            <div className="flex items-center justify-between border-b border-[#E4E7EB] pb-3 text-xs">
              <span className="font-semibold text-[#17181A]">Example enquiry</span>
              <span className="rounded-full bg-[#E4E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#17181A]">
                {solution.sampleEnquiry.tag}
              </span>
            </div>

            <div className="mt-4 rounded-xl bg-[#F4F5F6] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#17181A]">
                  {solution.sampleEnquiry.customerName}
                </span>
                <span className="inline-flex items-center gap-1 text-[#15803D]">
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  WhatsApp
                </span>
              </div>
              <p className="mt-2 text-sm text-[#17181A]">{solution.sampleEnquiry.message}</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#DADCE0] bg-[#F4F5F6] p-3">
                <span className="text-[#62666D]">Stage</span>
                <p className="mt-1 font-semibold text-[#17181A]">
                  {solution.sampleEnquiry.pipelineStage}
                </p>
              </div>
              <div className="rounded-xl border border-[#DADCE0] bg-[#F4F5F6] p-3">
                <span className="text-[#62666D]">Value (example)</span>
                <p className="mt-1 font-semibold text-[#17181A] tabular-nums">
                  {solution.sampleEnquiry.dealValueInr}
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-[#F2C313] bg-[#FFF5CC] p-3 text-xs text-[#17181A]">
              <span className="font-semibold">Next step:</span>{" "}
              {solution.sampleEnquiry.followUpNote}
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#17181A]">Common challenges</h2>
            <ul className="mt-4 space-y-3 text-sm text-[#62666D]">
              {solution.painPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#DADCE0] bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#17181A]">How Zest helps</h2>
            <ul className="mt-4 space-y-4 text-sm">
              {solution.workflowSteps.map((s) => (
                <li key={s.step} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#17181A]">{s.step}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#62666D]">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
