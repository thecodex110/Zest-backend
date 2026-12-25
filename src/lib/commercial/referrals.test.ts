import { describe, expect, it } from "vitest";
import {
  canAttributeReferral,
  computeReferralCommissionPaise,
  generateReferralCode,
  isValidReferralCode,
} from "./referrals";

describe("agency referral helpers", () => {
  it("generates valid codes, blocks self-referrals, and computes 20% recurring commission", () => {
    const code = generateReferralCode("123e4567-e89b-12d3-a456-426614174000");
    expect(isValidReferralCode(code)).toBe(true);
    expect(isValidReferralCode("bad code!")).toBe(false);

    expect(canAttributeReferral("acc-a", "acc-a")).toBe(false);
    expect(canAttributeReferral("acc-a", "acc-b")).toBe(true);

    expect(computeReferralCommissionPaise(99_900, 20)).toBe(19_980);
    expect(computeReferralCommissionPaise(399_900, 20)).toBe(79_980);
    expect(computeReferralCommissionPaise(-100, 20)).toBe(0);
  });
});
