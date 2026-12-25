import { describe, expect, it } from "vitest";
import { analyzeUtilityTemplateRisk } from "./template-category-guard";

describe("analyzeUtilityTemplateRisk", () => {
  it("flags promotional keywords inside Utility templates", () => {
    const res = analyzeUtilityTemplateRisk(
      "Utility",
      "Hi {{1}}, your order is ready. Hurry, claim a 20% off discount today!",
    );
    expect(res.risky).toBe(true);
    expect(res.matchedTerms).toContain("discount");
    expect(res.matchedTerms).toContain("hurry");
    expect(res.matchedTerms).toContain("% off");
    expect(res.warning).toContain("7.5x");
  });

  it("passes clean transactional Utility templates and skips Marketing templates", () => {
    expect(
      analyzeUtilityTemplateRisk("Utility", "Hi {{1}}, your site visit is confirmed for {{2}}.").risky,
    ).toBe(false);
    expect(
      analyzeUtilityTemplateRisk("Marketing", "Flash sale! 50% off today only!").risky,
    ).toBe(false);
  });
});
