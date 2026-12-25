import { describe, expect, it } from "vitest";
import { calculateTco } from "./tco-calculator";

describe("Oct-2026 TCO savings calculator", () => {
  it("Scenario A (2 seats, 1 WABA): recommends Starter ₹499 and applies 1,000 free service replies", () => {
    const res = calculateTco({
      seats: 2,
      wabas: 1,
      marketingMsgs: 2000,
      utilityMsgs: 1000,
      serviceReplies: 800,
      chatbot: false,
    });
    expect(res.recommendedPlan.id).toBe("starter");
    expect(res.billableServiceReplies).toBe(0);
    const wati = res.competitors.find((c) => c.slug === "wati")!;
    expect(wati.monthlySavingsVsVendorInr).toBeGreaterThan(2500);
  });

  it("Scenario B (5 seats, 1 WABA): recommends Growth ₹999 vs WATI Pro jump", () => {
    const res = calculateTco({
      seats: 5,
      wabas: 1,
      marketingMsgs: 5000,
      utilityMsgs: 10000,
      serviceReplies: 3000,
      chatbot: true,
    });
    expect(res.recommendedPlan.id).toBe("growth");
    expect(res.billableServiceReplies).toBe(2000);
    const wati = res.competitors.find((c) => c.slug === "wati")!;
    const aisensy = res.competitors.find((c) => c.slug === "aisensy")!;
    const rich = res.competitors.find((c) => c.slug === "richautomate")!;
    expect(wati.annualSavingsVsVendorInr).toBeGreaterThan(80_000);
    expect(aisensy.annualSavingsVsVendorInr).toBeGreaterThan(50_000);
    // RichAutomate flat ₹0.10/msg crosses over well above Zest past 5K utility msgs
    expect(rich.flatFeeInr).toBe(1700);
    expect(rich.monthlyTotalInr).toBeGreaterThan(res.zest.monthlyTotalInr);
  });

  it("Scenario C (12 seats, 3 WABAs): recommends Business ₹1,999 with 3,000 free service pool", () => {
    const res = calculateTco({
      seats: 12,
      wabas: 3,
      marketingMsgs: 15000,
      utilityMsgs: 20000,
      serviceReplies: 5000,
      chatbot: true,
    });
    expect(res.recommendedPlan.id).toBe("business");
    expect(res.billableServiceReplies).toBe(2000);
    expect(res.competitors.every((c) => c.monthlySavingsVsVendorInr > 0)).toBe(true);
  });

  it("Scenario D (Agency, 10 WABAs): recommends Agency ₹3,999 with 10,000 free service pool", () => {
    const res = calculateTco({
      seats: 25,
      wabas: 10,
      marketingMsgs: 50000,
      utilityMsgs: 50000,
      serviceReplies: 12000,
      chatbot: true,
    });
    expect(res.recommendedPlan.id).toBe("agency");
    expect(res.billableServiceReplies).toBe(2000);
    expect(res.competitors.every((c) => c.annualSavingsVsVendorInr > 100_000)).toBe(true);
  });
});
