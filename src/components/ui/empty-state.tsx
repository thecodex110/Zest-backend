"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { createFadeUpVariants, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  /** Optional custom icon or illustration; falls back to a calm geometric SVG. */
  illustration?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

function DefaultIllustration() {
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className="text-text-tertiary"
    >
      <rect
        x="8"
        y="12"
        width="40"
        height="32"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.5"
        className="fill-surface"
      />
      <path
        d="M15 22h18M15 29h26M15 36h12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="42" cy="14" r="5" className="fill-primary-soft stroke-primary" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Calm empty state primitive: subtle SVG, one headline, optional description,
 * and one primary action. Fades up gently on mount (opacity-only under reduced motion).
 */
export function EmptyState({
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const reducedMotion = useReducedMotion();
  const variants = createFadeUpVariants(reducedMotion, 8);

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      animate="visible"
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 py-12 text-center shadow-soft-1",
        className,
      )}
    >
      <div className="mb-4 flex items-center justify-center">
        {illustration ?? <DefaultIllustration />}
      </div>
      <h3 className="text-base font-semibold tracking-[-0.02em] text-foreground">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[0.8125rem] leading-relaxed text-text-secondary">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </motion.div>
  );
}
