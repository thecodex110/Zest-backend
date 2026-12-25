import type { Deal, PipelineStage } from "@/types";

export interface StageTotals {
  count: number;
  totalValue: number;
}

/**
 * Aggregates count and total monetary value per pipeline stage id.
 */
export function computeStageStats(
  stages: readonly Pick<PipelineStage, "id">[],
  deals: readonly Pick<Deal, "stage_id" | "value">[],
): Record<string, StageTotals> {
  const stats: Record<string, StageTotals> = {};
  for (const stage of stages) {
    stats[stage.id] = { count: 0, totalValue: 0 };
  }
  for (const deal of deals) {
    const entry = stats[deal.stage_id];
    if (!entry) continue;
    entry.count += 1;
    entry.totalValue += Number(deal.value || 0);
  }
  return stats;
}

export type DealDueKind = "none" | "overdue" | "today" | "upcoming";

export interface DealDueState {
  kind: DealDueKind;
  /** Positive day offset magnitude (e.g. 3 days overdue -> 3; 2 days left -> 2). */
  days: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Classifies expected close date relative to local midnight for open deals so cards
 * can display an accessible icon + text due/overdue badge without relying on colour alone.
 */
export function getDealDueState(
  expectedCloseDate: string | null | undefined,
  status: Deal["status"] | undefined,
  nowMs: number = Date.now(),
): DealDueState {
  if (!expectedCloseDate || status === "won" || status === "lost") {
    return { kind: "none", days: 0 };
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(expectedCloseDate.trim());
  if (!match) return { kind: "none", days: 0 };

  const targetUtcDay = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  const nowDate = new Date(nowMs);
  const todayUtcDay = Date.UTC(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate(),
  );

  const diffDays = Math.round((targetUtcDay - todayUtcDay) / MS_PER_DAY);
  if (diffDays < 0) return { kind: "overdue", days: Math.abs(diffDays) };
  if (diffDays === 0) return { kind: "today", days: 0 };
  return { kind: "upcoming", days: diffDays };
}

const WON_STAGE_NAMES = new Set([
  "won",
  "closed won",
  "closed-won",
  "ganado",
  "ganho",
  "성사",
]);

/**
 * Detects whether a stage represents a "Won" terminal column (en/es/pt/ko defaults).
 */
export function isWonStageName(stageName: string | null | undefined): boolean {
  if (!stageName) return false;
  const normalized = stageName.trim().toLowerCase();
  if (WON_STAGE_NAMES.has(normalized)) return true;
  return /\bwon\b/.test(normalized);
}

export type StageColorKey =
  | "blue"
  | "indigo"
  | "violet"
  | "pink"
  | "rose"
  | "orange"
  | "amber"
  | "green"
  | "teal"
  | "cyan";

export const STAGE_COLOR_LABELS: Record<string, StageColorKey> = {
  "#3b82f6": "blue",
  "#6366f1": "indigo",
  "#8b5cf6": "violet",
  "#ec4899": "pink",
  "#f43f5e": "rose",
  "#f97316": "orange",
  "#eab308": "amber",
  "#22c55e": "green",
  "#14b8a6": "teal",
  "#06b6d4": "cyan",
};
