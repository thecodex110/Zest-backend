"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { TRANSITION, useReducedMotion } from "@/lib/motion";

const FLOW_CANVAS_RE = /^\/flows\/[^/]+$/;
const AUTOMATION_BUILDER_RE = /^\/automations\/(new|[^/]+\/edit)$/;

/**
 * Routes with full-viewport interactive canvases must not be wrapped in
 * an animated container that interferes with percentage height / flex sizing.
 */
export function isFullHeightCanvasRoute(pathname: string): boolean {
  return FLOW_CANVAS_RE.test(pathname) || AUTOMATION_BUILDER_RE.test(pathname);
}

/**
 * Content-only page transition (8px fade-up over 240ms emphasized-out).
 * Keyed by pathname; collapses to opacity-only under reduced motion and
 * leaves canvas routes unwrapped.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();

  if (isFullHeightCanvasRoute(pathname)) {
    return <>{children}</>;
  }

  return (
    <motion.div
      key={pathname}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={reducedMotion ? TRANSITION.fast : TRANSITION.base}
    >
      {children}
    </motion.div>
  );
}
