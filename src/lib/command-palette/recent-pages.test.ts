import { describe, expect, it } from "vitest";
import {
  MAX_RECENT_PAGES,
  RECENT_PAGES_STORAGE_KEY,
  readRecentPages,
  recordRecentPage,
} from "./recent-pages";

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe("command palette recent pages helper", () => {
  it("records unique paths in MRU order and caps at 5", () => {
    const store = makeMemoryStorage();
    recordRecentPage("/dashboard", store);
    recordRecentPage("/inbox", store);
    recordRecentPage("/contacts", store);
    recordRecentPage("/pipelines", store);
    recordRecentPage("/broadcasts", store);
    recordRecentPage("/automations", store);
    // Visiting /inbox again moves it to front without duplicating
    const list = recordRecentPage("/inbox?c=123", store);

    expect(list).toHaveLength(MAX_RECENT_PAGES);
    expect(list).toEqual([
      "/inbox",
      "/automations",
      "/broadcasts",
      "/pipelines",
      "/contacts",
    ]);
  });

  it("ignores auth and root paths", () => {
    const store = makeMemoryStorage();
    expect(recordRecentPage("/login", store)).toEqual([]);
    expect(recordRecentPage("/", store)).toEqual([]);
    expect(recordRecentPage("/join/token-1", store)).toEqual([]);
  });

  it("handles corrupt JSON and throwing storage gracefully", () => {
    const corrupt = makeMemoryStorage({
      [RECENT_PAGES_STORAGE_KEY]: "{not valid json",
    });
    expect(readRecentPages(corrupt)).toEqual([]);

    const broken = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(readRecentPages(broken)).toEqual([]);
    expect(recordRecentPage("/inbox", broken)).toEqual(["/inbox"]);
  });
});
