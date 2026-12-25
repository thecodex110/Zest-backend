"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";

import { ZestFooter } from "@/components/marketing/zest-footer";
import { SOLUTIONS_CATALOG } from "@/lib/commercial/catalogs";
import {
  COMPETITOR_DOSSIERS,
  RESEARCH_VERIFIED_DATE,
} from "@/lib/commercial/competitor-research";
import { formatInr, PLAN_DEFAULTS, PRICING_PLANS } from "@/lib/commercial/plans";
import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function LandingIndustries() {
  return (
    <section className="border-y border-[#DADCE0] bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-[#F4F5F6] px-3 py-1 text-xs font-semibold text-[#62666D]">
              By industry
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
              Practical setups for the way your business works.
            </h2>
          </div>
          <Link
            href="/solutions"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#17181A] hover:underline"
          >
            <span>See all solutions</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS_CATALOG.map((vertical) => (
            <Link
              key={vertical.slug}
              href={`/solutions/${vertical.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#DADCE0] bg-[#F4F5F6] p-6 transition-colors hover:border-[#17181A] hover:bg-white"
            >
              <div>
                <p className="text-xs font-semibold text-[#62666D]">{vertical.shortLabel}</p>
                <h3 className="mt-2 font-display text-xl font-bold text-[#17181A]">
                  {vertical.headline}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#62666D]">{vertical.summary}</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17181A]">
                <span>View example</span>
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingComparePreview() {
  return (
    <section className="mx-auto max-w-[1280px] px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-xs font-semibold text-[#62666D]">
            Last verified: {RESEARCH_VERIFIED_DATE}
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            How Zest compares.
          </h2>
          <p className="mt-3 text-base text-[#62666D]">
            Transparent, source-linked snapshots from official pricing pages. No invented numbers.
          </p>
        </div>
        <Link
          href="/compare"
          className="inline-flex h-10 w-fit items-center gap-1.5 rounded-full border border-[#DADCE0] bg-white px-5 text-xs font-semibold text-[#17181A] hover:bg-[#E4E7EB]/60"
        >
          <span>Full comparisons</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-10 overflow-x-auto rounded-2xl border border-[#DADCE0] bg-white">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#DADCE0] bg-[#E4E7EB]/60 text-xs font-semibold text-[#62666D]">
              <th className="px-5 py-4">Platform</th>
              <th className="px-5 py-4">Published starting price</th>
              <th className="px-5 py-4">WhatsApp messaging charges</th>
              <th className="px-5 py-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EB]">
            <tr className="bg-[#FFF5CC]/65">
              <th className="px-5 py-4 font-bold text-[#17181A]">Zest</th>
              <td className="px-5 py-4 font-semibold text-[#17181A]">
                ₹499/mo (Starter) · ₹999/mo (Growth)
              </td>
              <td className="px-5 py-4 text-[#17181A]">Direct Meta rates (0% Zest markup)</td>
              <td className="px-5 py-4 text-right">
                <Link href="/pricing" className="text-xs font-semibold text-[#17181A] underline">
                  View plans
                </Link>
              </td>
            </tr>
            {COMPETITOR_DOSSIERS.slice(0, 4).map((c) => (
              <tr key={c.slug} className="hover:bg-[#F4F5F6]/60">
                <th className="px-5 py-4 font-semibold text-[#17181A]">{c.name}</th>
                <td className="px-5 py-4 text-[#17181A]">{c.publishedStartingPrice}</td>
                <td className="max-w-[300px] px-5 py-4 text-xs text-[#62666D]">
                  {c.messagingChargesNote}
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href={`/compare/${c.slug}`}
                    className="text-xs font-semibold text-[#17181A] underline"
                  >
                    Compare
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function LandingPricingOverview() {
  return (
    <section className="border-y border-[#DADCE0] bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
            Transparent pricing
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
            Simple plans. Zero message markup.
          </h2>
          <p className="mt-3 text-base text-[#62666D]">
            Start with a {PLAN_DEFAULTS.trialDays}-day free trial. Prices exclude 18% GST and
            WhatsApp messaging charges paid directly to Meta.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border p-6",
                plan.highlighted
                  ? "border-[#17181A] bg-[#17181A] text-white"
                  : "border-[#DADCE0] bg-[#F4F5F6] text-[#17181A]",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{plan.name}</h3>
                  {plan.highlighted ? (
                    <span className="rounded-full bg-[#FFD426] px-2 py-0.5 text-[10px] font-bold text-[#17181A]">
                      Popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-4 font-display text-3xl font-bold tabular-nums">
                  {formatInr(plan.monthlyPriceInr)}
                  <span
                    className={cn(
                      "ml-1 text-xs font-normal",
                      plan.highlighted ? "text-[#B8BCC4]" : "text-[#62666D]",
                    )}
                  >
                    /mo
                  </span>
                </p>
                <ul className="mt-5 space-y-2 text-xs">
                  <li className="flex items-center gap-2">
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        plan.highlighted ? "text-[#FFD426]" : "text-[#15803D]",
                      )}
                    />
                    <span>{plan.seats} team members</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        plan.highlighted ? "text-[#FFD426]" : "text-[#15803D]",
                      )}
                    />
                    <span>{plan.whatsappNumbers} WhatsApp number{plan.whatsappNumbers > 1 ? "s" : ""}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        plan.highlighted ? "text-[#FFD426]" : "text-[#15803D]",
                      )}
                    />
                    <span>{plan.maxContacts.toLocaleString("en-IN")} customers</span>
                  </li>
                </ul>
              </div>
              <Link
                href={`/signup?plan=${plan.id}`}
                className={cn(
                  "mt-6 flex h-10 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                  plan.highlighted
                    ? "bg-[#FFD426] text-[#17181A] hover:bg-[#F2C313]"
                    : "border border-[#DADCE0] bg-white text-[#17181A] hover:bg-[#E4E7EB]/60",
                )}
              >
                Get started
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#17181A] hover:underline"
          >
            <span>Compare all plan details &amp; messaging fees</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "What is Zest?",
    a: "Zest is a shared workspace that helps teams manage WhatsApp customer conversations, keep customer details organized, track sales, and remember follow-ups.",
  },
  {
    q: "Who can use Zest?",
    a: "Any business that receives enquiries or serves customers on WhatsApp—such as real estate teams, coaching institutes, marketing agencies, online stores, clinics, and service firms.",
  },
  {
    q: "Can my entire team manage customer messages?",
    a: "Yes. Depending on your plan, 2 to 25 team members can sign in from their own devices, share the same inbox, assign chats, and leave private internal notes.",
  },
  {
    q: "Can I use my existing WhatsApp number?",
    a: "Yes, provided the number is connected to the official WhatsApp Business platform. If it is currently active on the mobile app, Meta requires disconnecting it from the app first before moving it over.",
  },
  {
    q: "How much does Zest cost?",
    a: "Workspace plans start at ₹499/month (Starter, 2 members), ₹999/month (Growth, 5 members), ₹1,999/month (Business, 15 members), and ₹3,999/month (Agency, 25 members), plus 18% GST.",
  },
  {
    q: "Are WhatsApp messaging charges included?",
    a: "No. Meta bills messaging directly to your own WhatsApp Business account at official rates (1,000 free service replies per number each month; utility templates inside 24h windows and extra replies are charged by Meta). Zest adds 0% markup.",
  },
  {
    q: "Can Zest help me remember follow-ups?",
    a: "Yes. You can set reminders, turn on automatic follow-up tasks, and get alerted when an enquiry sits waiting without a reply.",
  },
  {
    q: "Do I need technical knowledge?",
    a: "No for daily work. Connecting your WhatsApp account takes a few guided steps, and optional one-time guided setup (₹2,499 + GST) is available—or free on annual Growth, Business, and Agency plans.",
  },
  {
    q: "Is AI assistance optional?",
    a: "Yes. Zest works completely without AI. If you turn it on (Growth, Business, Agency), you connect your own AI account and review suggested replies before sending.",
  },
  {
    q: "Can I cancel my subscription?",
    a: "Yes. Cancel renewal in one click anytime before your next billing date. You can still read past conversations and export your customer list even after canceling.",
  },
  {
    q: "How is my customer information protected?",
    a: "Each workspace is kept private and isolated from other businesses. Connection credentials are stored encrypted, and uploaded files remain private to your signed-in team.",
  },
] as const;

export function LandingFaqSection() {
  const reducedMotion = useReducedMotion();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-24">
      <div className="text-center">
        <span className="inline-flex items-center rounded-full border border-[#DADCE0] bg-white px-3 py-1 text-xs font-semibold text-[#62666D]">
          Questions &amp; answers
        </span>
        <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-4xl">
          Frequently asked questions
        </h2>
      </div>

      <div className="mt-10 divide-y divide-[#DADCE0] overflow-hidden rounded-2xl border border-[#DADCE0] bg-white">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#17181A] hover:bg-[#F4F5F6] sm:px-6"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-[#62666D] transition-transform duration-150",
                    isOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    initial={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASING.emphasizedOut }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-5 text-sm leading-relaxed text-[#62666D] sm:px-6">
                      {item.a}
                    </p>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function LandingClosingAndFooter() {
  return (
    <>
      <section className="mx-auto max-w-[1280px] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-8 rounded-[28px] bg-[#17181A] p-8 text-white sm:p-14 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold tracking-[-0.04em] sm:text-5xl">
              Bring your team&apos;s WhatsApp work into one calm place.
            </h2>
            <p className="mt-4 text-base text-[#B8BCC4]">
              Start with our 14-day free trial or explore the interactive tour first.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#FFD426] px-7 text-sm font-semibold text-[#17181A] hover:bg-[#F2C313]"
            >
              <span>Get started</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex h-12 items-center rounded-full border border-white/25 px-7 text-sm font-semibold text-white hover:bg-white/10"
            >
              See product tour
            </Link>
          </div>
        </div>
      </section>
      <ZestFooter />
    </>
  );
}
