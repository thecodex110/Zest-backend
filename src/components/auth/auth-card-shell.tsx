"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, AlertTriangle, Check, MessageSquare, Users } from "lucide-react";

import { ZestLogo } from "@/components/brand/zest-logo";
import { createFadeUpVariants, TRANSITION, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Clean split-card authentication shell in Zest's yellow, silver, light-grey,
 * and charcoal design system — zero blue grids, zero dot matrices.
 */
export function AuthScreen({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const variants = createFadeUpVariants(reducedMotion, 8);

  return (
    <div className="zest-marketing relative flex min-h-screen items-center justify-center bg-[#F4F5F6] px-4 py-6 text-[#17181A] sm:px-8 sm:py-10">
      <div className="relative z-10 grid w-full max-w-[460px] overflow-hidden rounded-[24px] border border-[#DADCE0] bg-white shadow-[0_24px_60px_-20px_rgba(23,24,26,0.14)] lg:min-h-[620px] lg:max-w-[1020px] lg:grid-cols-[0.94fr_1.06fr]">
        {/* Left column: form */}
        <div className="flex flex-col justify-center bg-white px-7 py-8 sm:px-11 sm:py-10 lg:px-12 lg:py-11">
          <div className="mx-auto w-full max-w-[360px]">
            <Link
              href="/"
              aria-label="Go to Zest homepage"
              className="mb-7 inline-flex items-center rounded-lg focus-visible:ring-2 focus-visible:ring-[#17181A] focus-visible:outline-none"
            >
              <ZestLogo size="md" />
            </Link>

            <motion.div variants={variants} initial="hidden" animate="visible">
              {children}
            </motion.div>
          </div>
        </div>

        {/* Right column: charcoal editorial showcase */}
        <aside
          aria-hidden="true"
          className="relative hidden flex-col justify-between overflow-hidden bg-[#17181A] p-10 text-white lg:flex"
        >
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#FFD426]">
            <span className="size-1.5 rounded-full bg-[#FFD426]" />
            <span>Simple WhatsApp workspace</span>
          </div>

          <div className="space-y-6">
            <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.03em]">
              More customers.
              <br />
              Less busywork.
            </h2>

            <div className="space-y-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-white">
                    <MessageSquare className="size-3.5 text-[#FFD426]" />
                    <span>Rohan Kulkarni</span>
                  </span>
                  <span className="rounded-full bg-[#FFD426] px-2 py-0.5 text-[10px] font-bold text-[#17181A]">
                    Assigned
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#B8BCC4]">
                  “Saturday 11 AM works well. Please share the directions.”
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-white">
                    <Users className="size-3.5 text-[#FFD426]" />
                    <span>Shared team workspace</span>
                  </span>
                  <span className="text-[11px] text-[#B8BCC4]">Example</span>
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-[#E4E7EB]">
                  <Check className="size-3.5 text-[#FFD426]" />
                  <span>Every chat, customer note, and follow-up in one place</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#9CA3AF]">
            Direct Meta WhatsApp connection · Cancel anytime in one click.
          </p>
        </aside>
      </div>
    </div>
  );
}

/**
 * Inline form/auth feedback banner.
 */
export function InlineAlert({
  message,
  tone = "error",
  className,
}: {
  message: string | null | undefined;
  tone?: "error" | "warning";
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const isWarning = tone === "warning";
  const Icon = isWarning ? AlertTriangle : AlertCircle;

  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.div
          key={message}
          role={isWarning ? "status" : "alert"}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={TRANSITION.fast}
          className={cn(
            "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm",
            isWarning
              ? "border-[#F2C313] bg-[#FFF5CC] text-[#17181A]"
              : "border-red-500/30 bg-red-500/10 text-red-700",
            className,
          )}
        >
          <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
