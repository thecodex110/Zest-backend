import { format, isSameDay, subDays } from "date-fns";
import type { Message } from "@/types";

export const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const SENDER_GROUP_GAP_MS = 10 * 60 * 1000;

export type SessionWindowTone = "accent" | "warning" | "danger" | "expired";

export interface SessionWindowState {
  expired: boolean;
  hasCustomerMessage: boolean;
  remainingMs: number;
  hoursLeft: number;
  minutesLeft: number;
  progressPct: number;
  tone: SessionWindowTone;
}

/**
 * Computes the WhatsApp 24-hour customer service window status and bar tone:
 * - > 6h: accent
 * - 6h .. 1h: warning
 * - < 1h: danger
 * - <= 0 or no customer message: expired
 */
export function getSessionWindowState(
  lastCustomerMessageAt: string | null | undefined,
  nowMs: number = Date.now(),
): SessionWindowState {
  if (!lastCustomerMessageAt) {
    return {
      expired: true,
      hasCustomerMessage: false,
      remainingMs: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progressPct: 0,
      tone: "expired",
    };
  }

  const startedAt = new Date(lastCustomerMessageAt).getTime();
  if (!Number.isFinite(startedAt)) {
    return {
      expired: true,
      hasCustomerMessage: false,
      remainingMs: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progressPct: 0,
      tone: "expired",
    };
  }

  const remainingMs = Math.max(0, startedAt + SERVICE_WINDOW_MS - nowMs);
  if (remainingMs <= 0) {
    return {
      expired: true,
      hasCustomerMessage: true,
      remainingMs: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progressPct: 0,
      tone: "expired",
    };
  }

  const hoursLeft = Math.floor(remainingMs / ONE_HOUR_MS);
  const minutesLeft = Math.floor(remainingMs / (60 * 1000));
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((remainingMs / SERVICE_WINDOW_MS) * 1000) / 10),
  );

  const tone: SessionWindowTone =
    remainingMs > SIX_HOURS_MS
      ? "accent"
      : remainingMs > ONE_HOUR_MS
        ? "warning"
        : "danger";

  return {
    expired: false,
    hasCustomerMessage: true,
    remainingMs,
    hoursLeft,
    minutesLeft,
    progressPct,
    tone,
  };
}

export type DaySeparatorKind = "today" | "yesterday" | "date";

export function getDaySeparatorKind(
  date: Date,
  now: Date = new Date(),
): { kind: DaySeparatorKind; dayKey: string } {
  const dayKey = format(date, "yyyy-MM-dd");
  if (isSameDay(date, now)) {
    return { kind: "today", dayKey };
  }
  if (isSameDay(date, subDays(now, 1))) {
    return { kind: "yesterday", dayKey };
  }
  return { kind: "date", dayKey };
}

export type SenderSide = "agent" | "customer";

export interface MessageRenderMeta {
  message: Message;
  senderSide: SenderSide;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}

export interface DayMessageGroup {
  dayKey: string;
  dateIso: string;
  items: MessageRenderMeta[];
}

export function getSenderSide(senderType: Message["sender_type"]): SenderSide {
  return senderType === "agent" || senderType === "bot" ? "agent" : "customer";
}

/**
 * Groups messages by calendar day and consecutive sender side (with a 10-minute cap
 * between consecutive bubbles from the same side), marking first/last items per run.
 */
export function groupMessagesByDayAndSender(
  messages: readonly Message[],
): DayMessageGroup[] {
  const days: DayMessageGroup[] = [];

  for (const msg of messages) {
    const createdAt = new Date(msg.created_at);
    const dayKey = format(createdAt, "yyyy-MM-dd");
    const side = getSenderSide(msg.sender_type);

    let dayGroup = days[days.length - 1];
    if (!dayGroup || dayGroup.dayKey !== dayKey) {
      dayGroup = {
        dayKey,
        dateIso: msg.created_at,
        items: [],
      };
      days.push(dayGroup);
    }

    const prev = dayGroup.items[dayGroup.items.length - 1];
    const prevTime = prev ? new Date(prev.message.created_at).getTime() : 0;
    const curTime = createdAt.getTime();
    const sameSenderRun =
      prev !== undefined &&
      prev.senderSide === side &&
      Math.abs(curTime - prevTime) <= SENDER_GROUP_GAP_MS;

    if (sameSenderRun && prev) {
      prev.isLastInGroup = false;
      dayGroup.items.push({
        message: msg,
        senderSide: side,
        isFirstInGroup: false,
        isLastInGroup: true,
      });
    } else {
      dayGroup.items.push({
        message: msg,
        senderSide: side,
        isFirstInGroup: true,
        isLastInGroup: true,
      });
    }
  }

  return days;
}

export type DeliveryTickVariant =
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export interface DeliveryTickInfo {
  variant: DeliveryTickVariant;
  ticks: 0 | 1 | 2;
  tone: "muted" | "accent" | "danger";
}

export function getDeliveryTickInfo(
  status: Message["status"],
): DeliveryTickInfo {
  switch (status) {
    case "sending":
      return { variant: "sending", ticks: 0, tone: "muted" };
    case "sent":
      return { variant: "sent", ticks: 1, tone: "muted" };
    case "delivered":
      return { variant: "delivered", ticks: 2, tone: "muted" };
    case "read":
      return { variant: "read", ticks: 2, tone: "accent" };
    case "failed":
      return { variant: "failed", ticks: 0, tone: "danger" };
    default:
      return { variant: "sent", ticks: 1, tone: "muted" };
  }
}

/**
 * Total reveal duration clamped to 400..600ms regardless of draft length.
 */
export function getTypewriterDurationMs(textLength: number): number {
  if (textLength <= 0) return 400;
  return Math.min(600, Math.max(400, Math.round(380 + textLength * 1.2)));
}

/**
 * Pure character count calculation for progressive typewriter reveal.
 */
export function computeTypewriterVisibleLength(
  totalLength: number,
  elapsedMs: number,
  totalDurationMs: number,
  reducedMotion: boolean,
): number {
  if (totalLength <= 0) return 0;
  if (reducedMotion || totalDurationMs <= 0 || elapsedMs >= totalDurationMs) {
    return totalLength;
  }
  if (elapsedMs <= 0) return 0;
  return Math.min(
    totalLength,
    Math.max(1, Math.floor((elapsedMs / totalDurationMs) * totalLength)),
  );
}

/**
 * Keyboard shortcut to accept an active AI draft in the composer without
 * trapping Tab focus navigation: Ctrl+Enter or Cmd+Enter.
 */
export function shouldAcceptAiSuggestionShortcut(
  event: {
    key: string;
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
  },
  hasSuggestion: boolean,
): boolean {
  if (!hasSuggestion) return false;
  return (
    event.key === "Enter" &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey
  );
}
