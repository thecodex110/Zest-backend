"use client";

import { memo } from "react";
import { motion } from "motion/react";
import type { Deal, PipelineStage } from "@/types";
import { AlertCircle, Calendar, Check, Clock, X } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import { getDealDueState } from "@/lib/pipelines/board-helpers";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

interface DealCardProps {
  deal: Deal;
  stage: PipelineStage | null;
  onEdit: (deal: Deal) => void;
  isOverlay?: boolean;
  justMoved?: boolean;
  nowMs?: number;
}

function formatDate(dateStr: string, locale: string) {
  return new Date(dateStr).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name?: string, fallback?: string) {
  const source = (name || fallback || "?").trim();
  if (!source) return "?";
  return source.charAt(0).toUpperCase();
}

function DealCardInner({
  deal,
  stage,
  onEdit,
  isOverlay,
  justMoved,
  nowMs,
}: DealCardProps) {
  const t = useTranslations("Pipelines.card");
  const locale = useLocale();
  const reducedMotion = useReducedMotion();
  const contactLabel = deal.contact?.name || deal.contact?.phone || t("noContact");
  const assigneeLabel = deal.assignee?.full_name || null;
  const due = getDealDueState(deal.expected_close_date, deal.status, nowMs);
  const contactTags = deal.contact?.tags ?? [];

  return (
    <button
      type="button"
      onClick={(e) => {
        // `onClick` still fires after a non-drag tap because the PointerSensor
        // requires 5px movement before it counts as a drag.
        if (isOverlay) return;
        e.stopPropagation();
        onEdit(deal);
      }}
      className={cn(
        "group relative w-full cursor-pointer rounded-[10px] border bg-surface py-3 pr-3 pl-4 text-left shadow-soft-1 transition-[transform,box-shadow,border-color,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isOverlay
          ? "scale-[1.02] border-primary/50 shadow-soft-2 motion-safe:rotate-[1.5deg]"
          : justMoved
            ? "border-primary ring-2 ring-primary/35"
            : "border-border hover:-translate-y-0.5 hover:border-border hover:bg-surface-muted/60 hover:shadow-soft-2",
      )}
    >
      {/* 4px left accent bar using stage color */}
      <span
        aria-hidden
        className="absolute top-0 left-0 h-full w-1 rounded-l-[10px]"
        style={{ backgroundColor: stage?.color ?? "#94a3b8" }}
      />

      <div className="flex items-start justify-between gap-2">
        <h4 className="flex-1 text-sm font-semibold leading-snug break-words text-foreground">
          {deal.title}
        </h4>
        {deal.status === "won" && (
          <motion.span
            initial={reducedMotion ? false : { scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING.snappy}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary"
          >
            <Check className="size-3" strokeWidth={1.5} />
            {t("won")}
          </motion.span>
        )}
        {deal.status === "lost" && (
          <motion.span
            initial={reducedMotion ? false : { scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING.snappy}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-[10px] font-semibold text-danger"
          >
            <X className="size-3" strokeWidth={1.5} />
            {t("lost")}
          </motion.span>
        )}
      </div>

      {/* Contact row */}
      <div className="mt-2 flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[10px] font-semibold text-foreground">
          {initials(deal.contact?.name, deal.contact?.phone)}
        </span>
        <span className="truncate text-xs text-text-secondary">{contactLabel}</span>
      </div>

      {/* Tags (up to 2 + overflow if hydrated on contact) */}
      {contactTags.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {contactTags.slice(0, 2).map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: tag.color + "18",
                color: tag.color,
              }}
            >
              {tag.name}
            </span>
          ))}
          {contactTags.length > 2 && (
            <span className="text-[10px] tabular-nums text-text-tertiary">
              +{contactTags.length - 2}
            </span>
          )}
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums text-primary">
          {formatCurrency(deal.value, deal.currency)}
        </span>

        {due.kind === "overdue" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-danger">
            <AlertCircle className="size-3 shrink-0" strokeWidth={1.5} />
            {t("overdueDays", { days: due.days })}
          </span>
        ) : due.kind === "today" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning">
            <Clock className="size-3 shrink-0" strokeWidth={1.5} />
            {t("dueToday")}
          </span>
        ) : deal.expected_close_date ? (
          <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-text-secondary">
            <Calendar className="size-3 shrink-0" strokeWidth={1.5} />
            {formatDate(deal.expected_close_date, locale)}
          </span>
        ) : null}
      </div>

      {assigneeLabel && (
        <div className="mt-2 flex items-center justify-end">
          <span
            title={assigneeLabel}
            className="flex size-5 items-center justify-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary"
          >
            {initials(assigneeLabel)}
          </span>
        </div>
      )}
    </button>
  );
}

export const DealCard = memo(DealCardInner);
