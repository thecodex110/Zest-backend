import { describe, expect, it } from "vitest";
import type { Message } from "@/types";
import {
  SERVICE_WINDOW_MS,
  computeTypewriterVisibleLength,
  getDaySeparatorKind,
  getDeliveryTickInfo,
  getSessionWindowState,
  getTypewriterDurationMs,
  groupMessagesByDayAndSender,
  shouldAcceptAiSuggestionShortcut,
} from "./thread-helpers";

function makeMsg(
  id: string,
  sender: Message["sender_type"],
  createdAt: string,
): Message {
  return {
    id,
    conversation_id: "conv-1",
    sender_type: sender,
    content_type: "text",
    content_text: `msg-${id}`,
    status: "sent",
    created_at: createdAt,
  };
}

describe("getSessionWindowState", () => {
  const now = new Date("2026-12-15T12:00:00.000Z").getTime();

  it("returns expired when no customer message exists or > 24h elapsed", () => {
    expect(getSessionWindowState(null, now)).toMatchObject({
      expired: true,
      tone: "expired",
      progressPct: 0,
    });

    const past = new Date(now - SERVICE_WINDOW_MS - 1000).toISOString();
    expect(getSessionWindowState(past, now)).toMatchObject({
      expired: true,
      tone: "expired",
      progressPct: 0,
    });
  });

  it("maps >6h to accent, 6h..1h to warning, and <1h to danger", () => {
    const tenHoursLeft = new Date(now - 14 * 3600_000).toISOString();
    expect(getSessionWindowState(tenHoursLeft, now)).toMatchObject({
      expired: false,
      tone: "accent",
      hoursLeft: 10,
    });

    const threeHoursLeft = new Date(now - 21 * 3600_000).toISOString();
    expect(getSessionWindowState(threeHoursLeft, now)).toMatchObject({
      expired: false,
      tone: "warning",
      hoursLeft: 3,
    });

    const thirtyMinsLeft = new Date(
      now - (23 * 3600_000 + 30 * 60_000),
    ).toISOString();
    expect(getSessionWindowState(thirtyMinsLeft, now)).toMatchObject({
      expired: false,
      tone: "danger",
      hoursLeft: 0,
      minutesLeft: 30,
    });
  });
});

describe("getDaySeparatorKind", () => {
  it("classifies today, yesterday, and older dates", () => {
    const now = new Date("2026-12-15T12:00:00");
    expect(getDaySeparatorKind(new Date("2026-12-15T08:00:00"), now).kind).toBe(
      "today",
    );
    expect(getDaySeparatorKind(new Date("2026-12-14T22:00:00"), now).kind).toBe(
      "yesterday",
    );
    expect(getDaySeparatorKind(new Date("2026-12-10T10:00:00"), now).kind).toBe(
      "date",
    );
  });
});

describe("groupMessagesByDayAndSender", () => {
  it("groups messages by day and consecutive sender runs", () => {
    const msgs = [
      makeMsg("1", "customer", "2026-12-14T10:00:00.000Z"),
      makeMsg("2", "customer", "2026-12-14T10:02:00.000Z"),
      makeMsg("3", "agent", "2026-12-14T10:03:00.000Z"),
      makeMsg("4", "bot", "2026-12-14T10:04:00.000Z"),
      makeMsg("5", "agent", "2026-12-14T11:00:00.000Z"), // >10m gap -> new run
      makeMsg("6", "customer", "2026-12-15T09:00:00.000Z"),
    ];

    const groups = groupMessagesByDayAndSender(msgs);
    expect(groups).toHaveLength(2);
    expect(groups[0].items.map((i) => [i.isFirstInGroup, i.isLastInGroup])).toEqual([
      [true, false],
      [false, true],
      [true, false],
      [false, true],
      [true, true],
    ]);
    expect(groups[1].items[0]).toMatchObject({
      senderSide: "customer",
      isFirstInGroup: true,
      isLastInGroup: true,
    });
  });
});

describe("getDeliveryTickInfo", () => {
  it("maps every message status to tick count and semantic tone", () => {
    expect(getDeliveryTickInfo("sending")).toEqual({
      variant: "sending",
      ticks: 0,
      tone: "muted",
    });
    expect(getDeliveryTickInfo("sent")).toEqual({
      variant: "sent",
      ticks: 1,
      tone: "muted",
    });
    expect(getDeliveryTickInfo("delivered")).toEqual({
      variant: "delivered",
      ticks: 2,
      tone: "muted",
    });
    expect(getDeliveryTickInfo("read")).toEqual({
      variant: "read",
      ticks: 2,
      tone: "accent",
    });
    expect(getDeliveryTickInfo("failed")).toEqual({
      variant: "failed",
      ticks: 0,
      tone: "danger",
    });
  });
});

describe("typewriter reveal helpers", () => {
  it("clamps duration between 400 and 600ms", () => {
    expect(getTypewriterDurationMs(10)).toBe(400);
    expect(getTypewriterDurationMs(120)).toBe(524);
    expect(getTypewriterDurationMs(1000)).toBe(600);
  });

  it("reveals progressively and resolves immediately under reduced motion", () => {
    expect(computeTypewriterVisibleLength(100, 0, 500, false)).toBe(0);
    expect(computeTypewriterVisibleLength(100, 250, 500, false)).toBe(50);
    expect(computeTypewriterVisibleLength(100, 500, 500, false)).toBe(100);
    expect(computeTypewriterVisibleLength(100, 10, 500, true)).toBe(100);
  });
});

describe("shouldAcceptAiSuggestionShortcut", () => {
  it("accepts Ctrl+Enter and Cmd+Enter when a draft exists and never traps Tab", () => {
    expect(
      shouldAcceptAiSuggestionShortcut(
        { key: "Enter", ctrlKey: true, metaKey: false, altKey: false },
        true,
      ),
    ).toBe(true);
    expect(
      shouldAcceptAiSuggestionShortcut(
        { key: "Enter", ctrlKey: false, metaKey: true, altKey: false },
        true,
      ),
    ).toBe(true);
    expect(
      shouldAcceptAiSuggestionShortcut(
        { key: "Tab", ctrlKey: false, metaKey: false, altKey: false },
        true,
      ),
    ).toBe(false);
    expect(
      shouldAcceptAiSuggestionShortcut(
        { key: "Enter", ctrlKey: true, metaKey: false, altKey: false },
        false,
      ),
    ).toBe(false);
  });
});
