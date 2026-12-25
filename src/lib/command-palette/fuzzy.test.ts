import { describe, expect, it } from "vitest";
import { fuzzyFilterItems, fuzzyScore } from "./fuzzy";

describe("command palette fuzzy matcher", () => {
  it("matches empty query with score 0 and keeps original order", () => {
    expect(fuzzyScore("", "Inbox")).toBe(0);
    expect(fuzzyFilterItems(["Inbox", "Contacts"], "  ", (x) => [x])).toEqual([
      "Inbox",
      "Contacts",
    ]);
  });

  it("matches subsequences case-insensitively and rejects non-matches", () => {
    expect(fuzzyScore("inb", "Inbox")).not.toBeNull();
    expect(fuzzyScore("nct", "New Contact")).not.toBeNull();
    expect(fuzzyScore("xyz", "Contacts")).toBeNull();
  });

  it("ranks exact and prefix matches above loose middle subsequence matches", () => {
    const exact = fuzzyScore("inbox", "Inbox")!;
    const prefix = fuzzyScore("inb", "Inbox")!;
    const loose = fuzzyScore("inb", "Pipeline Board")!;

    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(loose);
  });

  it("sorts items by best matching candidate string", () => {
    const items = [
      { id: "pipeline", terms: ["Pipelines", "kanban board"] },
      { id: "broadcast", terms: ["Broadcasts", "new campaign"] },
      { id: "new-contact", terms: ["New contact", "add lead"] },
    ];
    const results = fuzzyFilterItems(items, "new", (i) => i.terms);
    expect(results.map((r) => r.id)).toEqual(["new-contact", "broadcast"]);
  });
});
