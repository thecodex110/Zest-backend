/**
 * Shared status badge config for broadcasts + recipients.
 *
 * Previously `statusConfig` was defined inline in both
 * /broadcasts/page.tsx and /broadcasts/[id]/page.tsx with slight
 * drift risk. One source of truth now.
 *
 * Badge shape: bg-*-500/10 + text-*-400 + border-*-500/20. The
 * translucent fills sit fine on both light and dark surfaces; neutral
 * statuses use text-muted-foreground so the label stays legible in
 * light mode (a solid slate-400 would be too faint on white).
 */

import type { BroadcastStatus, RecipientStatus } from "@/types";

export type BroadcastStatusIcon =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed";

export type RecipientStatusIcon =
  | "pending"
  | "sent"
  | "delivered"
  | "read"
  | "replied"
  | "failed";

export type RunStatusIcon =
  | "running"
  | "completed"
  | "failed"
  | "waiting"
  | "cancelled"
  | "skipped";

export interface StatusDisplay {
  label: string;
  classes: string;
  icon: BroadcastStatusIcon | RecipientStatusIcon | RunStatusIcon;
  /**
   * Set true for statuses that should pulse in the UI to convey
   * "live / in-flight" — currently only `sending`.
   */
  pulse?: boolean;
}

export const broadcastStatusConfig: Record<BroadcastStatus, StatusDisplay> = {
  draft: {
    label: "draft",
    icon: "draft",
    classes: "bg-slate-500/10 text-muted-foreground border-slate-500/20",
  },
  scheduled: {
    label: "scheduled",
    icon: "scheduled",
    classes: "bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/20",
  },
  sending: {
    label: "sending",
    icon: "sending",
    classes: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20",
    pulse: true,
  },
  sent: {
    label: "sent",
    icon: "sent",
    classes: "bg-primary/10 text-primary border-primary/20",
  },
  failed: {
    label: "failed",
    icon: "failed",
    classes: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  },
};

export const recipientStatusConfig: Record<RecipientStatus, StatusDisplay> = {
  pending: {
    label: "pending",
    icon: "pending",
    classes: "bg-slate-500/10 text-muted-foreground border-slate-500/20",
  },
  sent: {
    label: "sent",
    icon: "sent",
    classes: "bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/20",
  },
  delivered: {
    label: "delivered",
    icon: "delivered",
    classes: "bg-primary/10 text-primary border-primary/20",
  },
  read: {
    label: "read",
    icon: "read",
    classes: "bg-primary/10 text-primary border-primary/20",
  },
  replied: {
    label: "replied",
    icon: "replied",
    classes: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  },
  failed: {
    label: "failed",
    icon: "failed",
    classes: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  },
};

export const runStatusConfig: Record<string, StatusDisplay> = {
  running: {
    label: "running",
    icon: "running",
    classes: "bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/20",
    pulse: true,
  },
  completed: {
    label: "completed",
    icon: "completed",
    classes: "bg-primary/10 text-primary border-primary/20",
  },
  partial: {
    label: "partial",
    icon: "waiting",
    classes: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  failed: {
    label: "failed",
    icon: "failed",
    classes: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  },
  waiting: {
    label: "waiting",
    icon: "waiting",
    classes: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  cancelled: {
    label: "cancelled",
    icon: "cancelled",
    classes: "bg-slate-500/10 text-muted-foreground border-slate-500/20",
  },
  skipped: {
    label: "skipped",
    icon: "skipped",
    classes: "bg-slate-500/10 text-muted-foreground border-slate-500/20",
  },
};

export function getRunStatusMeta(status: string): StatusDisplay {
  return runStatusConfig[status] ?? runStatusConfig.cancelled;
}

/**
 * Tolerant lookup — callers often have a generic string status
 * coming from Supabase. Falls back to the "draft" / "pending"
 * entry so the UI never crashes on an unknown value.
 */
export function getBroadcastStatus(status: string): StatusDisplay {
  return (
    broadcastStatusConfig[status as BroadcastStatus] ??
    broadcastStatusConfig.draft
  );
}

export function getRecipientStatus(status: string): StatusDisplay {
  return (
    recipientStatusConfig[status as RecipientStatus] ??
    recipientStatusConfig.pending
  );
}

export const RECIPIENT_STATUSES: readonly RecipientStatus[] = [
  "pending",
  "sent",
  "delivered",
  "read",
  "replied",
  "failed",
];

const RECIPIENT_SUCCESS_LADDER: readonly RecipientStatus[] = [
  "pending",
  "sent",
  "delivered",
  "read",
  "replied",
];

const RECIPIENT_STATUSES_THAT_CAN_FAIL: readonly RecipientStatus[] = [
  "pending",
  "sent",
];

export function isRecipientStatus(value: string): value is RecipientStatus {
  return (RECIPIENT_STATUSES as readonly string[]).includes(value);
}

export function isValidRecipientTransition(
  current: RecipientStatus,
  incoming: RecipientStatus
): boolean {
  if (incoming === "failed") {
    return RECIPIENT_STATUSES_THAT_CAN_FAIL.includes(current);
  }
  if (current === "failed") return false;
  return (
    RECIPIENT_SUCCESS_LADDER.indexOf(incoming) >
    RECIPIENT_SUCCESS_LADDER.indexOf(current)
  );
}

export function allowedPredecessors(next: RecipientStatus): RecipientStatus[] {
  return RECIPIENT_STATUSES.filter((current) =>
    isValidRecipientTransition(current, next)
  );
}
