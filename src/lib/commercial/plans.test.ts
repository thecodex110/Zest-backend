import { describe, expect, it } from "vitest";
import {
  CONCIERGE_SETUP_ADDON,
  PLAN_DEFAULTS,
  PRICING_PLANS,
  formatInr,
  formatInrFromPaise,
  getPlanPaise,
  getPlanPriceInr,
  isConciergeSetupFree,
  recommendPlan,
} from "./plans";
import { getSolutionBySlug, INTEGRATIONS_CATALOG, SOLUTIONS_CATALOG } from "./catalogs";

describe("commercial pricing & entitlements", () => {
  it("defines the four unit-economics INR tiers in paise with NO ₹299 tier", () => {
    expect(PRICING_PLANS.map((p) => [p.id, p.monthlyPaise, p.annualMonthlyPaise])).toEqual([
      ["starter", 49_900, 39_900],
      ["growth", 99_900, 79_900],
      ["business", 199_900, 159_900],
      ["agency", 399_900, 319_900],
    ]);
    expect(PRICING_PLANS.some((p) => p.monthlyPriceInr === 299 || p.annualMonthlyInr === 299)).toBe(false);
    expect(PLAN_DEFAULTS).toEqual({
      currency: "INR",
      gstExclusive: true,
      trialDays: 14,
      annualDiscountPct: 20,
      metaMarkupPct: 0,
    });
  });

  it("gates concierge setup waiver strictly on annual Growth, Business, and Agency plans", () => {
    expect(CONCIERGE_SETUP_ADDON.amountPaise).toBe(249_900);
    expect(isConciergeSetupFree("starter", "annual")).toBe(false);
    expect(isConciergeSetupFree("growth", "monthly")).toBe(false);
    expect(isConciergeSetupFree("growth", "annual")).toBe(true);
    expect(isConciergeSetupFree("business", "annual")).toBe(true);
    expect(isConciergeSetupFree("agency", "annual")).toBe(true);
  });

  it("recommends the smallest tier satisfying seats, contacts, and WABA count", () => {
    expect(recommendPlan({ seats: 2, contacts: 2000, wabas: 1 }).id).toBe("starter");
    expect(recommendPlan({ seats: 3, contacts: 1000, wabas: 1 }).id).toBe("growth");
    expect(recommendPlan({ seats: 2, contacts: 5000, wabas: 1 }).id).toBe("growth");
    expect(recommendPlan({ seats: 2, contacts: 1000, wabas: 2 }).id).toBe("business");
    expect(recommendPlan({ seats: 12, contacts: 30000, wabas: 3 }).id).toBe("business");
    expect(recommendPlan({ seats: 2, contacts: 1000, wabas: 4 }).id).toBe("agency");
    expect(recommendPlan({ seats: 99, contacts: 200000, wabas: 20 }).id).toBe("agency");
  });

  it("formats INR values and paise helpers accurately", () => {
    const growth = PRICING_PLANS[1];
    expect(getPlanPriceInr(growth, "monthly")).toBe(999);
    expect(getPlanPriceInr(growth, "annual")).toBe(799);
    expect(getPlanPaise(growth, "monthly")).toBe(99_900);
    expect(getPlanPaise(growth, "annual")).toBe(79_900);
    expect(formatInr(3999)).toBe("₹3,999");
    expect(formatInrFromPaise(249_900)).toBe("₹2,499");
  });
});

describe("solutions and integrations catalogs", () => {
  it("provides six unique vertical solution pages and valid lookup", () => {
    expect(SOLUTIONS_CATALOG).toHaveLength(6);
    expect(getSolutionBySlug("real-estate")?.shortLabel).toBe("Real Estate");
    expect(getSolutionBySlug("service-businesses")?.shortLabel).toBe("Service Businesses");
    expect(getSolutionBySlug("nonexistent")).toBeUndefined();
  });

  it("labels integrations with truthful availability statuses", () => {
    const statuses = new Set(INTEGRATIONS_CATALOG.map((i) => i.status));
    expect(statuses.has("available")).toBe(true);
    expect(statuses.has("planned")).toBe(true);
  });
});
