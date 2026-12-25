"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, Info } from "lucide-react";

import {
  BILLING_TRANSPARENCY,
  CONCIERGE_SETUP_ADDON,
  PLAN_DEFAULTS,
  formatInr,
  getPlanPriceInr,
  PRICING_PLANS,
} from "@/lib/commercial/plans";
import { EASING, SPRING, getStaggerDelay, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const PLAIN_PLAN_HIGHLIGHTS: Record<string, readonly string[]> = {
  starter: [
    "1 WhatsApp Business number",
    "2 team members included",
    "Up to 2,000 customers",
    "Up to 3 automatic tasks",
    "Live monthly free-reply tracker",
    "Export your data anytime",
  ],
  growth: [
    "1 WhatsApp Business number",
    "5 team members included",
    "Up to 10,000 customers",
    "Up to 15 automatic tasks",
    "Sales boards & follow-up reminders",
    "Optional AI reply helper (your own account)",
    "Guided setup included free on annual billing",
  ],
  business: [
    "Up to 3 WhatsApp Business numbers",
    "15 team members included",
    "Up to 50,000 customers",
    "Unlimited automatic tasks",
    "Optional AI reply helper",
    "Priority email support & free annual setup",
  ],
  agency: [
    "Up to 10 WhatsApp Business numbers",
    "25 team members included",
    "Up to 100,000 customers",
    "Unlimited automatic tasks",
    "20% recurring referral share",
    "Dedicated onboarding & free annual setup",
  ],
};

export function PricingClient() {
  const reducedMotion = useReducedMotion();
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      {/* Header */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full border border-[#F2C313] bg-[#FFF5CC] px-3 py-1 text-xs font-semibold text-[#17181A]">
          Clear INR pricing
        </span>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.04em] text-[#17181A] sm:text-5xl">
          Simple workspace plans. No hidden message markup.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#62666D] sm:text-lg">
          Pay Zest one monthly or annual fee starting at{" "}
          <strong className="text-[#17181A]">{formatInr(PRICING_PLANS[0].monthlyPriceInr)}/month</strong>.
          WhatsApp messaging charges are billed directly to you by Meta at official rates.
        </p>

        {/* Monthly / Annual switch */}
        <div
          role="group"
          aria-label="Billing interval"
          className="mt-8 inline-flex rounded-full border border-[#DADCE0] bg-white p-1"
        >
          {(
            [
              { id: "monthly", label: "Monthly" },
              { id: "annual", label: `Annual (Save ${PLAN_DEFAULTS.annualDiscountPct}%)` },
            ] as const
          ).map((option) => {
            const active = interval === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setInterval(option.id)}
                className={cn(
                  "relative min-h-[40px] rounded-full px-5 text-xs font-semibold transition-colors",
                  active ? "text-[#17181A]" : "text-[#62666D] hover:text-[#17181A]",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId={reducedMotion ? undefined : "pricing-interval-pill"}
                    transition={SPRING.snappy}
                    className="absolute inset-0 rounded-full bg-[#FFD426]"
                  />
                ) : null}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pricing cards grid */}
      <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {PRICING_PLANS.map((plan, planIdx) => {
          const price = getPlanPriceInr(plan, interval);
          const highlights = PLAIN_PLAN_HIGHLIGHTS[plan.id] ?? plan.features;

          return (
            <motion.div
              key={plan.id}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.28,
                delay: getStaggerDelay(planIdx, reducedMotion),
                ease: EASING.emphasizedOut,
              }}
              className={cn(
                "flex flex-col justify-between rounded-2xl border p-6",
                plan.highlighted
                  ? "border-[#17181A] bg-[#17181A] text-white shadow-[0_20px_44px_-16px_rgba(23,24,26,0.28)]"
                  : "border-[#DADCE0] bg-white text-[#17181A]",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">{plan.name}</h2>
                  {plan.highlighted ? (
                    <span className="rounded-full bg-[#FFD426] px-2.5 py-0.5 text-[11px] font-bold text-[#17181A]">
                      Popular
                    </span>
                  ) : null}
                </div>
                <p
                  className={cn(
                    "mt-2 text-xs leading-relaxed",
                    plan.highlighted ? "text-[#B8BCC4]" : "text-[#62666D]",
                  )}
                >
                  {plan.tagline}
                </p>

                <div className="mt-6 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold tracking-[-0.04em] tabular-nums">
                    {formatInr(price)}
                  </span>
                  <span
                    className={cn(
                      "text-xs",
                      plan.highlighted ? "text-[#B8BCC4]" : "text-[#62666D]",
                    )}
                  >
                    / month
                  </span>
                </div>
                <p
                  className={cn(
                    "mt-1 text-[11px]",
                    plan.highlighted ? "text-[#B8BCC4]" : "text-[#62666D]",
                  )}
                >
                  {interval === "annual"
                    ? `Billed annually (${formatInr(price * 12)}/yr) · +18% GST`
                    : "Billed monthly · +18% GST"}
                </p>

                <ul className="mt-6 space-y-2.5 text-xs">
                  {highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        className={cn(
                          "mt-0.5 size-3.5 shrink-0",
                          plan.highlighted ? "text-[#FFD426]" : "text-[#15803D]",
                        )}
                        aria-hidden="true"
                      />
                      <span className={plan.highlighted ? "text-[#E4E7EB]" : "text-[#17181A]"}>
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href={`/signup?plan=${plan.id}&cycle=${interval}`}
                  className={cn(
                    "flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors",
                    plan.highlighted
                      ? "bg-[#FFD426] text-[#17181A] hover:bg-[#F2C313]"
                      : "border border-[#DADCE0] bg-[#F4F5F6] text-[#17181A] hover:bg-[#E4E7EB]",
                  )}
                >
                  <span>Start {PLAN_DEFAULTS.trialDays}-day trial</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Simple plan comparison table */}
      <div className="mt-14 overflow-x-auto rounded-2xl border border-[#DADCE0] bg-white">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#DADCE0] bg-[#E4E7EB]/60 text-xs font-semibold text-[#62666D]">
              <th className="px-5 py-4">Included in plan</th>
              {PRICING_PLANS.map((p) => (
                <th
                  key={p.id}
                  className={cn(
                    "px-5 py-4 text-[#17181A]",
                    p.highlighted && "bg-[#FFF5CC]",
                  )}
                >
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EB] text-xs">
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">Team members</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5 tabular-nums", p.highlighted && "bg-[#FFF5CC]/40 font-semibold")}>
                  {p.seats}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">WhatsApp numbers</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5 tabular-nums", p.highlighted && "bg-[#FFF5CC]/40 font-semibold")}>
                  {p.whatsappNumbers}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">Customer limit</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5 tabular-nums", p.highlighted && "bg-[#FFF5CC]/40 font-semibold")}>
                  {p.maxContacts.toLocaleString("en-IN")}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">Automatic tasks</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5", p.highlighted && "bg-[#FFF5CC]/40 font-semibold")}>
                  {p.activeFlows === -1 ? "Unlimited" : p.activeFlows}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">Optional AI reply helper</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5", p.highlighted && "bg-[#FFF5CC]/40 font-semibold")}>
                  {p.byoAi ? "Optional (your key)" : "Not included"}
                </td>
              ))}
            </tr>
            <tr>
              <th className="px-5 py-3.5 font-semibold text-[#17181A]">Support</th>
              {PRICING_PLANS.map((p) => (
                <td key={p.id} className={cn("px-5 py-3.5 text-[#62666D]", p.highlighted && "bg-[#FFF5CC]/40 text-[#17181A]")}>
                  {p.id === "starter"
                    ? "Help guides"
                    : p.id === "growth"
                      ? "Email support (IST)"
                      : p.id === "business"
                        ? "Priority support (IST)"
                        : "Dedicated onboarding"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Transparency disclosures */}
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#DADCE0] bg-white p-5">
          <h3 className="text-sm font-bold text-[#17181A]">WhatsApp messaging charges</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#62666D]">
            Not included in Zest plans. Meta bills you directly at official rates (1,000 free
            service replies per number each month; utility templates inside 24h windows and replies
            above 1,000 are billed by Meta). Zest adds <strong className="text-[#17181A]">0% markup</strong>.
          </p>
        </div>
        <div className="rounded-2xl border border-[#DADCE0] bg-white p-5">
          <h3 className="text-sm font-bold text-[#17181A]">Optional AI &amp; setup</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#62666D]">
            {BILLING_TRANSPARENCY.aiCharges} Need help connecting your number? One-time guided
            setup is <strong className="text-[#17181A]">{formatInr(CONCIERGE_SETUP_ADDON.amountInr)} + GST</strong>{" "}
            (included free on annual Growth, Business, and Agency plans).
          </p>
        </div>
        <div className="rounded-2xl border border-[#DADCE0] bg-white p-5">
          <h3 className="text-sm font-bold text-[#17181A]">Taxes &amp; cancellation</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#62666D]">
            All listed prices exclude 18% GST. Cancel renewal in one click anytime before your next
            billing date. Your past messages and full customer export stay available even if a plan
            is paused or canceled.
          </p>
        </div>
      </div>

      <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-[#DADCE0] bg-[#E4E7EB]/50 px-4 py-3 text-xs text-[#62666D]">
        <Info className="mt-0.5 size-4 shrink-0 text-[#17181A]" aria-hidden="true" />
        <p>
          Want to estimate your combined monthly cost (subscription + WhatsApp messages + GST)?{" "}
          <Link href="/calculator" className="font-semibold text-[#17181A] underline">
            Open our savings calculator
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
