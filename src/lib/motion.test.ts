import { describe, expect, it } from "vitest";
import {
  DURATION,
  EASING,
  SPRING,
  STAGGER,
  createFadeUpVariants,
  getStaggerDelay,
} from "./motion";
import { BRAND } from "./brand";
import { DEFAULT_MODE, DEFAULT_THEME } from "./themes";

describe("Phase 1 tokens, brand, and motion helpers", () => {
  it("uses light-first default mode and Zest signature theme", () => {
    expect(DEFAULT_MODE).toBe("light");
    expect(DEFAULT_THEME).toBe("zest");
    expect(BRAND.name).toBe("Zest");
  });

  it("caps sibling stagger at maxItems and respects reduced motion", () => {
    expect(STAGGER.delay).toBe(0.04);
    expect(STAGGER.maxItems).toBe(8);
    expect(getStaggerDelay(0, false)).toBe(0);
    expect(getStaggerDelay(3, false)).toBeCloseTo(0.12);
    expect(getStaggerDelay(20, false)).toBeCloseTo(0.32);
    expect(getStaggerDelay(5, true)).toBe(0);
  });

  it("collapses fade-up variants to opacity-only under reduced motion", () => {
    const standard = createFadeUpVariants(false, 12);
    expect(standard.hidden).toEqual({ opacity: 0, y: 12 });

    const reduced = createFadeUpVariants(true, 12);
    expect(reduced.hidden).toEqual({ opacity: 0 });
    expect(DURATION.fast).toBe(0.15);
    expect(EASING.emphasizedOut).toEqual([0.16, 1, 0.3, 1]);
    expect(SPRING.snappy.stiffness).toBe(500);
  });
});
