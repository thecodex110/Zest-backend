"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { Deal, PipelineStage } from "@/types";
import {
  DollarSign,
  TrendingUp,
  Target,
  BarChart3,
  Trophy,
  XCircle,
  Info,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NumberTicker } from "@/components/ui/number-ticker";
import { computeStageStats } from "@/lib/pipelines/board-helpers";
import { EASING, useReducedMotion } from "@/lib/motion";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";
import { useTranslations } from "next-intl";

interface PipelineAnalyticsProps {
  stages: PipelineStage[];
  deals: Deal[];
}

/**
 * Weighted pipeline value: value × per-stage probability.
 * First stage ≈ 10%, stages interpolate up to 90% before the final stage,
 * final stage (Won) = 100%. Lost deals excluded.
 */
function computeStageProbability(
  stage: PipelineStage,
  sortedStages: PipelineStage[],
): number {
  const n = sortedStages.length;
  if (n <= 1) return 1;
  const index = sortedStages.findIndex((s) => s.id === stage.id);
  if (index < 0) return 0;
  if (index === n - 1) return 1;
  const slots = n - 1;
  if (slots <= 1) return 0.1;
  const t = index / (slots - 1);
  return 0.1 + t * (0.9 - 0.1);
}

export function PipelineAnalytics({ stages, deals }: PipelineAnalyticsProps) {
  const t = useTranslations("Pipelines.analytics");
  const { defaultCurrency } = useAuth();
  const reducedMotion = useReducedMotion();
  const [hoveredStage, setHoveredStage] = useState<{
    stage: PipelineStage;
    count: number;
    totalValue: number;
    x: number;
    y: number;
  } | null>(null);

  const sortedStages = useMemo(
    () => [...stages].sort((a, b) => a.position - b.position),
    [stages],
  );

  const stats = useMemo(() => {
    const active = deals.filter((d) => d.status !== "lost");
    const openDeals = active.filter((d) => d.status !== "won");

    const totalCount = active.length;
    const totalValue = active.reduce((sum, d) => sum + Number(d.value || 0), 0);
    const avgValue = totalCount > 0 ? totalValue / totalCount : 0;

    const stageById = new Map(sortedStages.map((s) => [s.id, s]));
    const weightedValue = openDeals.reduce((sum, d) => {
      const stage = stageById.get(d.stage_id);
      if (!stage) return sum;
      const prob = computeStageProbability(stage, sortedStages);
      return sum + Number(d.value || 0) * prob;
    }, 0);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonth = (d: Deal) => {
      const ts = d.updated_at ?? d.created_at;
      return ts ? new Date(ts) >= monthStart : false;
    };
    const wonThisMonth = deals.filter(
      (d) => d.status === "won" && thisMonth(d),
    ).length;
    const lostThisMonth = deals.filter(
      (d) => d.status === "lost" && thisMonth(d),
    ).length;

    return {
      totalCount,
      totalValue,
      avgValue,
      weightedValue,
      wonThisMonth,
      lostThisMonth,
    };
  }, [deals, sortedStages]);

  const stageBreakdown = useMemo(() => {
    const map = computeStageStats(sortedStages, deals);
    const maxVal = Math.max(
      1,
      ...sortedStages.map((s) => map[s.id]?.totalValue ?? 0),
    );
    return sortedStages.map((s) => {
      const st = map[s.id] ?? { count: 0, totalValue: 0 };
      return {
        stage: s,
        count: st.count,
        totalValue: st.totalValue,
        pct: Math.max(st.totalValue > 0 ? 4 : 0, (st.totalValue / maxVal) * 100),
      };
    });
  }, [sortedStages, deals]);

  return (
    <TooltipProvider>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-border bg-surface p-4 shadow-soft-1 sm:grid-cols-3 xl:grid-cols-6">
          <Metric
            icon={<BarChart3 className="size-4 text-text-secondary" strokeWidth={1.5} />}
            label={t("totalDeals")}
            numericValue={stats.totalCount}
            tooltip={t("totalDealsTooltip")}
            t={t}
          />
          <Metric
            icon={<DollarSign className="size-4 text-primary" strokeWidth={1.5} />}
            label={t("pipelineValue")}
            numericValue={stats.totalValue}
            format={(v) => formatCurrency(v, defaultCurrency)}
            tooltip={t("pipelineValueTooltip")}
            t={t}
          />
          <Metric
            icon={<Target className="size-4 text-info" strokeWidth={1.5} />}
            label={t("avgDealSize")}
            numericValue={stats.avgValue}
            format={(v) => formatCurrency(v, defaultCurrency)}
            tooltip={t("avgDealSizeTooltip")}
            t={t}
          />
          <Metric
            icon={<TrendingUp className="size-4 text-primary" strokeWidth={1.5} />}
            label={t("weightedValue")}
            numericValue={stats.weightedValue}
            format={(v) => formatCurrency(v, defaultCurrency)}
            tooltip={t("weightedValueTooltip")}
            t={t}
          />
          <Metric
            icon={<Trophy className="size-4 text-success" strokeWidth={1.5} />}
            label={t("wonThisMonth")}
            numericValue={stats.wonThisMonth}
            tooltip={t("wonThisMonthTooltip")}
            t={t}
          />
          <Metric
            icon={<XCircle className="size-4 text-danger" strokeWidth={1.5} />}
            label={t("lostThisMonth")}
            numericValue={stats.lostThisMonth}
            tooltip={t("lostThisMonthTooltip")}
            t={t}
          />
        </div>

        {stageBreakdown.length > 0 && (
          <div className="relative rounded-[10px] border border-border bg-surface p-4 shadow-soft-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-medium uppercase tracking-wider text-text-secondary">
                {t("stageBreakdownTitle")}
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                {stageBreakdown.map((item) => (
                  <span
                    key={item.stage.id}
                    className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: item.stage.color }}
                    />
                    <span>{item.stage.name}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {stageBreakdown.map((item) => (
                <div
                  key={item.stage.id}
                  tabIndex={0}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
                    if (!rect) return;
                    setHoveredStage({
                      stage: item.stage,
                      count: item.count,
                      totalValue: item.totalValue,
                      x: e.clientX - rect.left + 12,
                      y: e.clientY - rect.top - 12,
                    });
                  }}
                  onMouseLeave={() => setHoveredStage(null)}
                  className="group grid grid-cols-[120px_1fr_auto] items-center gap-3 rounded-[6px] px-1.5 py-1 transition-colors hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`${item.stage.name}: ${t("stageDealsCount", { count: item.count })}, ${formatCurrency(item.totalValue, defaultCurrency)}`}
                >
                  <span className="truncate text-xs font-medium text-foreground">
                    {item.stage.name}
                  </span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                    <motion.div
                      initial={reducedMotion ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true }}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.6, ease: EASING.emphasizedOut }
                      }
                      className="h-full origin-left rounded-full"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.stage.color,
                      }}
                    />
                  </div>
                  <span className="text-right text-xs font-medium tabular-nums text-text-secondary">
                    <NumberTicker
                      value={item.totalValue}
                      fromZero
                      duration={0.6}
                      format={(v) => formatCurrency(v, defaultCurrency)}
                    />
                  </span>
                </div>
              ))}
            </div>

            {hoveredStage && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-20 rounded-[8px] border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-soft-2 transition-[transform,opacity] duration-100"
                style={{
                  transform: `translate(${hoveredStage.x}px, ${hoveredStage.y}px)`,
                  left: 0,
                  top: 0,
                }}
              >
                <p className="font-medium text-foreground">{hoveredStage.stage.name}</p>
                <p className="tabular-nums text-text-secondary">
                  {t("stageDealsCount", { count: hoveredStage.count })} ·{" "}
                  {formatCurrency(hoveredStage.totalValue, defaultCurrency)}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

function Metric({
  icon,
  label,
  numericValue,
  format,
  tooltip,
  t,
}: {
  icon: React.ReactNode;
  label: string;
  numericValue: number;
  format?: (value: number) => string;
  tooltip: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  return (
    <div className="rounded-[8px] border border-border/60 bg-surface-muted/50 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-text-secondary">
        {icon}
        <span className="truncate">{label}</span>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("howCalculated", { label })}
                className="ml-auto text-text-tertiary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            <Info className="size-3" strokeWidth={1.5} />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-left">
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </div>
      <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
        <NumberTicker value={numericValue} fromZero duration={0.8} format={format} />
      </p>
    </div>
  );
}
