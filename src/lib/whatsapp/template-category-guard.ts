/**
 * Static pre-submit analyzer protecting workspaces from Meta reclassifying
 * Utility templates (₹0.115) into Marketing (₹0.8631 — 7.5x cost).
 */

export const PROMOTIONAL_KEYWORDS: readonly string[] = [
  "discount",
  "offer",
  "sale",
  "% off",
  "off today",
  "limited time",
  "limited period",
  "buy now",
  "book today",
  "hurry",
  "free gift",
  "promo",
  "coupon",
  "deal ends",
  "flash sale",
  "cashback",
  "special price",
  "exclusive deal",
  "early bird",
  "register now",
  "claim now",
] as const;

export interface UtilityRiskAnalysis {
  risky: boolean;
  matchedTerms: string[];
  warning: string | null;
}

export function analyzeUtilityTemplateRisk(
  category: string,
  bodyText: string,
  headerText?: string | null,
): UtilityRiskAnalysis {
  if (category.toLowerCase() !== "utility") {
    return { risky: false, matchedTerms: [], warning: null };
  }

  const haystack = `${headerText ?? ""}\n${bodyText}`.toLowerCase();
  const matchedTerms = PROMOTIONAL_KEYWORDS.filter((term) =>
    haystack.includes(term),
  );

  if (matchedTerms.length === 0) {
    return { risky: false, matchedTerms: [], warning: null };
  }

  return {
    risky: true,
    matchedTerms,
    warning:
      "High risk of Meta reclassifying this Utility template (₹0.115) as Marketing (₹0.8631 — 7.5x cost). Remove promotional phrasing.",
  };
}
