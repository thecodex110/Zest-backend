import { describe, expect, it } from "vitest";

import { runParallel } from "./parallel";

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

describe("runParallel", () => {
  it("handles every item once and never runs more than the limit", async () => {
    const seen: number[] = [];
    let running = 0;
    let most = 0;
    await runParallel([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      most = Math.max(most, ++running);
      await tick();
      seen.push(item);
      running--;
    });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(most).toBe(3);
  });

  it("starts nothing new after a failure and reports it once the rest are done", async () => {
    const finished: number[] = [];
    const run = runParallel([1, 2, 3, 4, 5], 2, async (item) => {
      if (item === 1) throw new Error("first");
      await tick();
      finished.push(item);
    });
    await expect(run).rejects.toThrow("first");
    expect(finished).toEqual([2]);
  });
});
