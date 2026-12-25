import { describe, expect, it } from "vitest";
import {
  computeStageStats,
  getDealDueState,
  isWonStageName,
} from "./board-helpers";

describe("computeStageStats", () => {
  it("sums deal counts and values per stage", () => {
    const stages = [{ id: "s1" }, { id: "s2" }, { id: "s3" }];
    const deals = [
      { stage_id: "s1", value: 1200 },
      { stage_id: "s1", value: 800 },
      { stage_id: "s2", value: 5000 },
      { stage_id: "unknown", value: 999 },
    ];

    expect(computeStageStats(stages, deals)).toEqual({
      s1: { count: 2, totalValue: 2000 },
      s2: { count: 1, totalValue: 5000 },
      s3: { count: 0, totalValue: 0 },
    });
  });
});

describe("getDealDueState", () => {
  const now = new Date(2026, 11, 15, 14, 0, 0).getTime(); // Dec 15, 2026

  it("classifies overdue, today, upcoming, and closed deals", () => {
    expect(getDealDueState("2026-12-12", "open", now)).toEqual({
      kind: "overdue",
      days: 3,
    });
    expect(getDealDueState("2026-12-15", "open", now)).toEqual({
      kind: "today",
      days: 0,
    });
    expect(getDealDueState("2026-12-19", "open", now)).toEqual({
      kind: "upcoming",
      days: 4,
    });
    expect(getDealDueState("2026-12-10", "won", now)).toEqual({
      kind: "none",
      days: 0,
    });
    expect(getDealDueState("2026-12-10", "lost", now)).toEqual({
      kind: "none",
      days: 0,
    });
    expect(getDealDueState(null, "open", now)).toEqual({
      kind: "none",
      days: 0,
    });
  });
});

describe("isWonStageName", () => {
  it("recognizes won stage names across locales", () => {
    expect(isWonStageName("Won")).toBe(true);
    expect(isWonStageName("Closed Won")).toBe(true);
    expect(isWonStageName("Ganado")).toBe(true);
    expect(isWonStageName("Ganho")).toBe(true);
    expect(isWonStageName("성사")).toBe(true);
    expect(isWonStageName("Negotiation")).toBe(false);
  });
});
