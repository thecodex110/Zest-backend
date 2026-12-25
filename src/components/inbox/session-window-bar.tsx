"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Clock, LayoutTemplate, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { getSessionWindowState } from "@/lib/inbox/thread-helpers";
import {
  FREE_MONTHLY_SERVICE_REPLIES,
  isCtwaWindowActive,
} from "@/lib/whatsapp/cost-guard";

interface SessionWindowBarProps {
  lastCustomerMessageAt: string | null | undefined;
  freeEntryExpiresAt?: string | null;
  phoneNumberId?: string | null;
  onOpenTemplates: () => void;
  onPaidModeChange?: (isPaid: boolean) => void;
  readOnly?: boolean;
}

/**
 * 4-State Live Billing Meter (Post-October 1, 2026 Cost Guard).
 * Fail-open design: if ledger fetch fails, never blocks agent replies.
 *
 * - GREEN: 72h Free Ad Window (₹0 Meta fee) + countdown
 * - BLUE:  24h Open — {N} / 1,000 free service replies left this month
 * - AMBER: 24h Open — Free 1,000 used! Each reply costs ₹0.115 — combine bubbles!
 * - RED:   24h Window Closed — Approved Template Required
 */
export function SessionWindowBar({
  lastCustomerMessageAt,
  freeEntryExpiresAt,
  phoneNumberId,
  onOpenTemplates,
  onPaidModeChange,
  readOnly = false,
}: SessionWindowBarProps) {
  const tTimer = useTranslations("Inbox.sessionTimer");
  const tComposer = useTranslations("Inbox.composer");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [freeRemaining, setFreeRemaining] = useState<number | null>(null);
  const [isPaidServiceMode, setIsPaidServiceMode] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const qs = phoneNumberId
      ? `?phone_number_id=${encodeURIComponent(phoneNumberId)}`
      : "";
    fetch(`/api/whatsapp/cost-status${qs}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const remaining =
          typeof data.freeRemaining === "number" ? data.freeRemaining : null;
        const paid = Boolean(data.isPaidServiceMode);
        setFreeRemaining(remaining);
        setIsPaidServiceMode(paid);
        onPaidModeChange?.(paid);
      })
      .catch(() => {
        // Fail-open: never block agent replies if cost ledger cannot load.
      });
    return () => {
      cancelled = true;
    };
  }, [phoneNumberId, onPaidModeChange]);

  const ctwa = isCtwaWindowActive(freeEntryExpiresAt, nowMs);
  const state = getSessionWindowState(lastCustomerMessageAt, nowMs);

  // GREEN — 72h CTWA Free Ad Entry Window
  if (ctwa.active) {
    return (
      <div className="border-t border-status-good/30 bg-status-good/10 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <Sparkles className="size-3.5 shrink-0 text-status-good" aria-hidden="true" />
            <span>72h Free Ad Window (₹0 Meta fee)</span>
          </span>
          <span className="font-mono text-[11px] font-medium text-status-good tabular-nums">
            {ctwa.hoursLeft}h {ctwa.minutesLeft}m left
          </span>
        </div>
      </div>
    );
  }

  // RED — 24h Window Closed
  if (state.expired) {
    const label = !state.hasCustomerMessage
      ? tTimer("noCustomerMessages")
      : tTimer("expired");
    return (
      <div className="border-t border-border bg-surface px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-danger/35 bg-danger/10 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle
              className="size-4 shrink-0 text-danger"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                24h Window Closed — Approved Template Required
              </p>
              <p className="text-[11px] text-text-secondary">{label}</p>
            </div>
          </div>
          <Button
            size="sm"
            disabled={readOnly}
            onClick={onOpenTemplates}
            className="shrink-0"
          >
            <LayoutTemplate className="size-3.5" strokeWidth={1.5} />
            {tComposer("sendTemplate")}
          </Button>
        </div>
      </div>
    );
  }

  const timeLabel =
    state.hoursLeft >= 1
      ? tTimer("xhRemaining", { hours: state.hoursLeft })
      : tTimer("xmRemaining", { minutes: Math.max(1, state.minutesLeft) });

  // AMBER — Free 1,000 service replies exhausted
  if (isPaidServiceMode) {
    return (
      <div className="border-t border-warning/40 bg-warning/10 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
            <span>24h Open — Free 1,000 used! Each reply costs ₹0.115 — combine bubbles!</span>
          </span>
          <span className="font-mono text-[11px] text-warning tabular-nums">
            {timeLabel}
          </span>
        </div>
      </div>
    );
  }

  // BLUE — 24h Open within free monthly service pool
  const remainingDisplay =
    freeRemaining !== null
      ? `${freeRemaining.toLocaleString("en-IN")} / ${FREE_MONTHLY_SERVICE_REPLIES.toLocaleString("en-IN")} free service replies left this month`
      : tTimer("windowLabel");

  return (
    <div className="border-t border-sky-500/25 bg-sky-500/10 px-3 py-1.5 backdrop-blur-xs sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <Clock className="size-3 shrink-0 text-sky-600 dark:text-sky-400" strokeWidth={1.5} aria-hidden="true" />
          <span>24h Open — {remainingDisplay}</span>
        </span>
        <span className="font-medium text-sky-700 dark:text-sky-300 tabular-nums">
          {timeLabel}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={tTimer("windowLabel")}
        aria-valuenow={Math.round(state.progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className="h-full rounded-full bg-sky-500 transition-[width] duration-300"
          style={{ width: `${state.progressPct}%` }}
        />
      </div>
    </div>
  );
}
