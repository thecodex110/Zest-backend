"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import { EASING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface NumberTickerProps {
  value: number;
  /** Start from 0 on first mount (true) or animate from initial value (false). */
  fromZero?: boolean;
  /** Duration in seconds (default 0.8s for KPI count-ups, shorter for inline updates). */
  duration?: number;
  format?: (value: number) => string;
  className?: string;
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString();

/**
 * Tabular-nums animated counter backed by Motion's `animate`.
 * Renders the target value immediately when `prefers-reduced-motion` is enabled.
 */
export function NumberTicker({
  value,
  fromZero = false,
  duration = 0.8,
  format = defaultFormat,
  className,
}: NumberTickerProps) {
  const reducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(
    fromZero && !reducedMotion ? 0 : safeValue,
  );
  const currentRef = useRef<number>(fromZero && !reducedMotion ? 0 : safeValue);

  useEffect(() => {
    if (reducedMotion) return;

    const from = currentRef.current;
    if (from === safeValue) return;

    const controls = animate(from, safeValue, {
      duration,
      ease: EASING.emphasizedOut,
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplay(latest);
      },
      onComplete: () => {
        currentRef.current = safeValue;
        setDisplay(safeValue);
      },
    });

    return () => controls.stop();
  }, [safeValue, duration, reducedMotion]);

  return (
    <span className={cn("tabular-nums", className)}>
      {format(reducedMotion ? safeValue : display)}
    </span>
  );
}
