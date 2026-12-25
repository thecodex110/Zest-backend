import { describe, expect, it } from "vitest";
import {
  computeBroadcastEstimate,
  computeServicePoolState,
  isAdReferralPayload,
  isCtwaWindowActive,
  lookupRateCard,
  mergeDraftIntoSingleBubble,
} from "./cost-guard";

describe("oct2026 cost-guard", () => {
  it("tracks the 1,000 free monthly service reply boundary (999 vs 1,000 vs 1,001)", () => {
    expect(computeServicePoolState(999)).toEqual({
      deliveredServiceCount: 999,
      freeRemaining: 1,
      isPaidServiceMode: false,
    });
    expect(computeServicePoolState(1000)).toEqual({
      deliveredServiceCount: 1000,
      freeRemaining: 0,
      isPaidServiceMode: true,
    });
    expect(computeServicePoolState(1001)).toEqual({
      deliveredServiceCount: 1001,
      freeRemaining: 0,
      isPaidServiceMode: true,
    });
  });

  it("detects CTWA 72h ad entry points and expires accurately", () => {
    expect(isAdReferralPayload({ source_type: "ad" })).toBe(true);
    expect(isAdReferralPayload({ source_type: "AD" })).toBe(true);
    expect(isAdReferralPayload({ source_type: "post" })).toBe(false);
    expect(isAdReferralPayload(null)).toBe(false);

    const now = Date.parse("2026-12-24T00:00:00.000Z");
    expect(isCtwaWindowActive("2026-12-26T00:30:00.000Z", now)).toMatchObject({
      active: true,
      hoursLeft: 48,
      minutesLeft: 30,
    });
    expect(isCtwaWindowActive("2026-12-23T23:59:59.000Z", now).active).toBe(false);
  });

  it("estimates broadcast costs with country fallback, GST, and utility billing inside window", () => {
    const indiaUtil = computeBroadcastEstimate({
      recipientCount: 1000,
      category: "Utility",
      callingCode: "+91",
    });
    expect(indiaUtil.unitRate).toBe(0.115);
    expect(indiaUtil.subtotal).toBe(115);
    expect(indiaUtil.gstAmount).toBe(20.7);
    expect(indiaUtil.totalWithGst).toBe(135.7);
    expect(indiaUtil.illustrativeSavings).toBeGreaterThan(0);

    const fallback = lookupRateCard("+999");
    expect(fallback.country_code).toBe("+91");

    const usMkt = computeBroadcastEstimate({
      recipientCount: 1000,
      category: "Marketing",
      callingCode: "+1",
    });
    expect(usMkt.currency).toBe("USD");
    expect(usMkt.gstAmount).toBe(0);
    expect(usMkt.subtotal).toBe(25);
  });

  it("merges fragmented drafts into a single bubble deterministically", () => {
    expect(mergeDraftIntoSingleBubble("Hi Raj,", "Price is ₹45L.\n\nVisit Sat 11 AM?")).toBe(
      "Hi Raj,\nPrice is ₹45L.\nVisit Sat 11 AM?",
    );
  });
});
