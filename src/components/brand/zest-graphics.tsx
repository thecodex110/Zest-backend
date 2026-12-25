"use client";

import { cn } from "@/lib/utils";

/**
 * Clean, dot-free architectural background accents using restrained silver
 * gradients on the Zest Light Grey / White / Charcoal system.
 */
export function HeroHalftoneCanvas({
  className,
}: {
  className?: string;
  variant?: "hero" | "closing" | "auth";
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#FFFFFF_0%,#F4F5F6_65%,#E4E7EB_100%)] opacity-80",
        className,
      )}
    />
  );
}

export function PixelTransitionStrip({
  className,
}: {
  density?: "light" | "medium" | "strong";
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "h-px w-full bg-gradient-to-r from-transparent via-[#DADCE0] to-transparent",
        className,
      )}
    />
  );
}
