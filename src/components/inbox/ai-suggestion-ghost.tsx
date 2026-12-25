"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Pencil, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { TRANSITION, useReducedMotion } from "@/lib/motion";
import {
  computeTypewriterVisibleLength,
  getTypewriterDurationMs,
} from "@/lib/inbox/thread-helpers";

interface AiSuggestionGhostProps {
  draftText: string | null;
  onAccept: (text: string) => void;
  onEdit: (text: string) => void;
  onDismiss: () => void;
}

/**
 * Ghost AI reply bubble rendered above the composer when an AI draft arrives.
 * Reveals already-received text over ~400–600ms (instant under reduced motion).
 */
export function AiSuggestionGhost({
  draftText,
  onAccept,
  onEdit,
  onDismiss,
}: AiSuggestionGhostProps) {
  const t = useTranslations("Inbox.composer");
  const reducedMotion = useReducedMotion();
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    if (!draftText || reducedMotion) return;

    const total = draftText.length;
    const duration = getTypewriterDurationMs(total);
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const next = computeTypewriterVisibleLength(
        total,
        now - start,
        duration,
        false,
      );
      setVisibleChars(next);
      if (next < total) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [draftText, reducedMotion]);

  const shownText =
    !draftText
      ? ""
      : reducedMotion
        ? draftText
        : draftText.slice(0, visibleChars);

  return (
    <AnimatePresence initial={false}>
      {draftText ? (
        <motion.div
          key="ai-suggestion-ghost"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
          transition={TRANSITION.fast}
          className="mb-2.5 rounded-lg border border-dashed border-primary/50 bg-primary-soft/65 p-3"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
              <Sparkles className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              {t("aiSuggestedLabel")}
            </span>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t("aiDismiss")}
              className="inline-flex size-6 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
            >
              <X className="size-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
            {shownText}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onAccept(draftText)}
              className="h-7 gap-1.5 px-2.5 text-xs"
            >
              <Check className="size-3.5" strokeWidth={1.5} />
              <span>{t("aiAccept")}</span>
              <kbd className="hidden rounded-[4px] bg-primary-foreground/20 px-1 py-px text-[10px] font-medium sm:inline-block">
                {t("aiAcceptHint")}
              </kbd>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onEdit(draftText)}
              className="h-7 gap-1.5 px-2.5 text-xs"
            >
              <Pencil className="size-3" strokeWidth={1.5} />
              <span>{t("aiEdit")}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDismiss}
              className="h-7 px-2 text-xs"
            >
              {t("aiDismiss")}
            </Button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
