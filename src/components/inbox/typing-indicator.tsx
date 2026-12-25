"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  /** Only rendered while typing/drafting is actively true. */
  active: boolean;
  label: string;
  className?: string;
}

/**
 * Three-dot typing / AI drafting indicator (1.2s staggered opacity pulse).
 * Collapses to static dots under `prefers-reduced-motion`.
 */
export function TypingIndicator({
  active,
  label,
  className,
}: TypingIndicatorProps) {
  const reducedMotion = useReducedMotion();
  if (!active) return null;

  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs text-text-secondary",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) =>
          reducedMotion ? (
            <span
              key={i}
              className="size-1.5 rounded-full bg-primary opacity-80"
            />
          ) : (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-primary"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: i * 0.2,
                ease: "easeInOut",
              }}
            />
          ),
        )}
      </span>
      <span>{label}</span>
    </div>
  );
}
