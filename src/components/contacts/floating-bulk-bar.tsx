"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { GatedButton } from "@/components/ui/gated-button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { SPRING, TRANSITION, useReducedMotion } from "@/lib/motion";

interface FloatingBulkBarProps {
  selectedCount: number;
  canDelete: boolean;
  deleteGateReason: string;
  confirmOpen?: boolean;
  onClear: () => void;
  onDelete: () => void;
}

/**
 * Sticky bottom-center bulk-action bar shown when 1+ contact rows are selected.
 * Supports Esc to clear selection and degrades to an opacity fade under reduced motion.
 */
export function FloatingBulkBar({
  selectedCount,
  canDelete,
  deleteGateReason,
  confirmOpen = false,
  onClear,
  onDelete,
}: FloatingBulkBarProps) {
  const t = useTranslations("Contacts.page");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (selectedCount === 0 || confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedCount, confirmOpen, onClear]);

  return (
    <AnimatePresence>
      {selectedCount > 0 ? (
        <motion.div
          key="floating-bulk-bar"
          role="region"
          aria-live="polite"
          aria-label={t("selectedCount", { count: selectedCount })}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
          transition={reducedMotion ? TRANSITION.instant : SPRING.snappy}
          className="fixed inset-x-4 bottom-5 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-2.5 shadow-soft-2"
        >
          <div className="flex items-center gap-2">
            <span className="sr-only">{t("selectedCount", { count: selectedCount })}</span>
            <span
              aria-hidden="true"
              className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-soft px-2 text-xs font-semibold text-primary tabular-nums"
            >
              <NumberTicker value={selectedCount} duration={0.25} />
            </span>
            <span aria-hidden="true" className="text-sm font-medium text-foreground">
              {t("selectedSuffix")}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="min-h-[44px] sm:min-h-8"
            >
              <X className="size-3.5" strokeWidth={1.5} />
              {t("clearSelection")}
            </Button>
            <GatedButton
              type="button"
              variant="destructive"
              size="sm"
              canAct={canDelete}
              gateReason={deleteGateReason}
              onClick={onDelete}
              className="min-h-[44px] sm:min-h-8"
            >
              <Trash2 className="size-3.5" strokeWidth={1.5} />
              {t("deleteSelected")}
            </GatedButton>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
