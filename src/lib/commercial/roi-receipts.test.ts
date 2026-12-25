import { describe, expect, it } from "vitest";
import {
  computeMonthlyRoiMetrics,
  isQualityDegradedDrop,
  renderRoiReceiptHtml,
} from "./roi-receipts";

describe("monthly ROI receipts & quality drop detector", () => {
  it("computes free 1,000 service pool, Meta direct spend, and illustrative +25% BSP savings", () => {
    const metrics = computeMonthlyRoiMetrics({
      billingMonth: "2026-11",
      dealsWonCount: 4,
      dealsWonValueInr: 450_000,
      deliveredServiceCount: 1500,
      ctwaFreeCount: 200,
      marketingCount: 1000,
      utilityCount: 2000,
    });
    expect(metrics.freeServiceUsed).toBe(1000);
    expect(metrics.ctwaFreeUsed).toBe(200);
    expect(metrics.dealsWonValuePaise).toBe(45_000_000);
    // 1000*0.8631 + 2000*0.115 + 500*0.115 = 863.1 + 230 + 57.5 = 1150.6
    expect(metrics.estimatedMetaDirectPaise).toBe(115_060);
    expect(metrics.estimatedBspSavingsPaise).toBe(28_765);

    const html = renderRoiReceiptHtml({
      accountName: "Acme Realty",
      metrics,
      dashboardUrl: "https://zest.app/dashboard",
      billingUrl: "https://zest.app/settings?tab=billing",
    });
    expect(html).toContain("Acme Realty");
    expect(html).toContain("Illustrative");
  });

  it("escapes a workspace name, which any admin can set", () => {
    const html = renderRoiReceiptHtml({
      accountName: '<img src=x onerror="alert(1)"> & Co',
      metrics: computeMonthlyRoiMetrics({
        billingMonth: "2026-11",
        dealsWonCount: 0,
        dealsWonValueInr: 0,
        deliveredServiceCount: 0,
        ctwaFreeCount: 0,
      }),
      dashboardUrl: "https://zest.app/dashboard",
      billingUrl: "https://zest.app/settings",
    });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Co");
  });

  it("detects GREEN -> YELLOW/RED quality drops only", () => {
    expect(isQualityDegradedDrop("GREEN", "YELLOW")).toBe(true);
    expect(isQualityDegradedDrop("GREEN", "RED")).toBe(true);
    expect(isQualityDegradedDrop("YELLOW", "RED")).toBe(false);
    expect(isQualityDegradedDrop("UNKNOWN", "YELLOW")).toBe(false);
    expect(isQualityDegradedDrop("GREEN", "GREEN")).toBe(false);
  });
});
