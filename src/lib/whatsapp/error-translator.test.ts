import { describe, expect, it } from "vitest";
import { formatDeliveryErrorTooltip, translateMetaDeliveryError } from "./error-translator";

describe("translateMetaDeliveryError", () => {
  it.each([131042, 131047, 131049, 131026, 131056, 132000, 132001, 130429, 131031, 131051])(
    "translates Meta delivery code %i to plain English with a concrete fix",
    (code) => {
      const res = translateMetaDeliveryError({ code });
      expect(res.code).toBe(code);
      expect(res.headline.length).toBeGreaterThan(3);
      expect(res.fixAction.length).toBeGreaterThan(10);
    },
  );

  it("falls back cleanly on unknown codes and formats tooltip strings", () => {
    const tooltip = formatDeliveryErrorTooltip({ code: 131047, title: "Re-engagement" });
    expect(tooltip).toContain("[131047]");
    expect(tooltip).toContain("Fix:");

    const unknown = translateMetaDeliveryError({ code: 999999, title: "Weird", details: "Boom" });
    expect(unknown.headline).toBe("Weird");
  });
});
