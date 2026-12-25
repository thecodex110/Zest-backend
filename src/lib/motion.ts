"use client";

import { useEffect, useState } from "react";
import { useReducedMotion as useMotionReducedMotion, type Transition, type Variants } from "motion/react";

/**
 * Single source of truth for the motion system.
 *
 * Rules:
 * - Only animate transform and opacity (plus box-shadow / background-color on hover).
 * - Never animate width, height, top, or left (use layout animations for reordering).
 * - UI feedback < 150ms, transitions < 300ms, marketing up to 600ms.
 * - Always respect prefers-reduced-motion.
 */
export const DURATION = {
  instant: 0.08,
  button: 0.15,
  fast: 0.15,
  hover: 0.24,
  base: 0.24,
  standard: 0.3,
  state: 0.42,
  reveal: 0.55,
  story: 0.75,
  workflowStage: 0.85,
  slow: 0.4,
  page: 0.6,
} as const;

export const VIEWPORT_REVEAL = {
  once: true,
  amount: 0.05,
} as const;

export const EASING = {
  standard: [0.2, 0, 0, 1] as const,
  emphasizedOut: [0.16, 1, 0.3, 1] as const,
  in: [0.4, 0, 1, 1] as const,
} as const;

export const SPRING = {
  snappy: { type: "spring", stiffness: 500, damping: 38 } as const,
  soft: { type: "spring", stiffness: 260, damping: 28 } as const,
} satisfies Record<string, Transition>;

export const STAGGER = {
  delay: 0.04,
  maxItems: 8,
} as const;

export const TRANSITION = {
  instant: { duration: DURATION.instant, ease: EASING.standard },
  fast: { duration: DURATION.fast, ease: EASING.standard },
  base: { duration: DURATION.base, ease: EASING.emphasizedOut },
  slow: { duration: DURATION.slow, ease: EASING.emphasizedOut },
  page: { duration: DURATION.page, ease: EASING.emphasizedOut },
} satisfies Record<string, Transition>;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Hydration-safe wrapper around Motion's useReducedMotion + media query state.
 * Always returns false during SSR and initial client hydration so server/client
 * attributes match 100%, then syncs post-hydration via useEffect.
 */
export function useReducedMotion(): boolean {
  const motionPref = useMotionReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [mediaPref, setMediaPref] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia(REDUCED_MOTION_QUERY)
        : null;
    const sync = () => {
      setMounted(true);
      if (mq) setMediaPref(mq.matches);
    };
    const raf = window.requestAnimationFrame(sync);
    mq?.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(raf);
      mq?.removeEventListener("change", sync);
    };
  }, []);

  if (!mounted) return false;
  return Boolean(motionPref || mediaPref);
}

/**
 * Builds fade-up entrance variants that collapse to an opacity-only fade
 * when reduced motion is active.
 */
export function createFadeUpVariants(reducedMotion: boolean, distance = 8): Variants {
  return {
    hidden: reducedMotion ? { opacity: 0 } : { opacity: 0, y: distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: reducedMotion ? TRANSITION.fast : TRANSITION.base,
    },
    exit: reducedMotion
      ? { opacity: 0, transition: TRANSITION.instant }
      : { opacity: 0, y: -Math.min(distance, 4), transition: TRANSITION.fast },
  };
}

/**
 * Computes capped stagger delay (max 8 siblings staggered at 0.04s each).
 */
export function getStaggerDelay(index: number, reducedMotion: boolean): number {
  if (reducedMotion || index <= 0) return 0;
  return Math.min(index, STAGGER.maxItems) * STAGGER.delay;
}

/**
 * Container variants for staggered sibling groups.
 */
export function createStaggerContainer(reducedMotion: boolean): Variants {
  return {
    hidden: {},
    visible: {
      transition: reducedMotion
        ? { staggerChildren: 0 }
        : { staggerChildren: STAGGER.delay },
    },
  };
}
