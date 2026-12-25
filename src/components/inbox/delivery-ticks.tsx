"use client";

import { motion } from "motion/react";
import { Clock, RotateCcw, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { DURATION, EASING, useReducedMotion } from "@/lib/motion";
import { getDeliveryTickInfo } from "@/lib/inbox/thread-helpers";
import { formatDeliveryErrorTooltip } from "@/lib/whatsapp/error-translator";
import type { Message } from "@/types";

interface DeliveryTicksProps {
  status: Message["status"];
  labels: {
    sending: string;
    sent: string;
    delivered: string;
    read: string;
    failed: string;
    retry?: string;
  };
  failureTitle?: string | null;
  errorCode?: number | null;
  errorDetails?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Animated WhatsApp-style delivery ticks:
 * - sending: subtle clock
 * - sent: 1 tick (muted)
 * - delivered: 2 ticks (muted)
 * - read: 2 ticks (accent)
 * - failed: danger icon + accessible retry button when supported
 *
 * Includes explicit aria-label for every state so colour never carries meaning alone.
 */
export function DeliveryTicks({
  status,
  labels,
  failureTitle,
  errorCode,
  errorDetails,
  onRetry,
  className,
}: DeliveryTicksProps) {
  const reducedMotion = useReducedMotion();
  const info = getDeliveryTickInfo(status);

  if (info.variant === "sending") {
    return (
      <span
        role="img"
        aria-label={labels.sending}
        title={labels.sending}
        className={cn("inline-flex items-center text-text-tertiary", className)}
      >
        <Clock className="size-3" strokeWidth={1.75} />
      </span>
    );
  }

  if (info.variant === "failed") {
    const translatedTooltip =
      errorCode != null || errorDetails || failureTitle
        ? formatDeliveryErrorTooltip({
            code: errorCode,
            title: failureTitle,
            details: errorDetails,
          })
        : labels.failed;
    return (
      <span className={cn("inline-flex items-center gap-1", className)}>
        <span
          role="img"
          aria-label={translatedTooltip}
          title={translatedTooltip}
          className="inline-flex items-center text-danger"
        >
          <XCircle className="size-3.5" strokeWidth={1.75} />
        </span>
        {onRetry && labels.retry ? (
          <button
            type="button"
            onClick={onRetry}
            aria-label={labels.retry}
            title={labels.retry}
            className="inline-flex items-center gap-0.5 rounded-[4px] bg-danger/10 px-1 py-0.5 text-[10px] font-medium text-danger transition-colors hover:bg-danger/20 focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
          >
            <RotateCcw className="size-2.5" strokeWidth={1.75} />
            <span>{labels.retry}</span>
          </button>
        ) : null}
      </span>
    );
  }

  const label =
    info.variant === "read"
      ? labels.read
      : info.variant === "delivered"
        ? labels.delivered
        : labels.sent;

  const isDouble = info.ticks === 2;
  const strokeClass =
    info.tone === "accent" ? "text-primary" : "text-text-tertiary";

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("inline-flex items-center", strokeClass, className)}
    >
      <svg
        width={isDouble ? 16 : 12}
        height="12"
        viewBox={isDouble ? "0 0 16 12" : "0 0 12 12"}
        fill="none"
        aria-hidden="true"
      >
        <motion.path
          key={`t1-${info.variant}`}
          d="M1.5 6.5L4.5 9.5L10 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: DURATION.fast, ease: EASING.standard }}
        />
        {isDouble ? (
          <motion.path
            key={`t2-${info.variant}`}
            d="M6.5 8.5L8.2 9.5L14 3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reducedMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: DURATION.fast,
              delay: reducedMotion ? 0 : 0.05,
              ease: EASING.standard,
            }}
          />
        ) : null}
      </svg>
    </span>
  );
}
