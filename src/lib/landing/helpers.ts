export const PREVIEW_TABS = ["inbox", "pipeline", "automation", "ai"] as const;
export type PreviewTab = (typeof PREVIEW_TABS)[number];

export interface LandingAuthCta {
  mode: "signedIn" | "signedOut";
  primaryHref: "/dashboard" | "/signup";
  secondaryHref: "/inbox" | "/login";
}

/**
 * Computes primary and secondary destination routes for hero and CTA blocks
 * based on whether the visitor currently holds an active Supabase session.
 */
export function resolveLandingAuthCta(isAuthenticated: boolean): LandingAuthCta {
  if (isAuthenticated) {
    return {
      mode: "signedIn",
      primaryHref: "/dashboard",
      secondaryHref: "/inbox",
    };
  }
  return {
    mode: "signedOut",
    primaryHref: "/signup",
    secondaryHref: "/login",
  };
}

/**
 * Cycles across interactive product preview tabs for Left/Right arrow navigation.
 */
export function getNextPreviewTab(
  current: PreviewTab,
  direction: "next" | "prev",
): PreviewTab {
  const idx = PREVIEW_TABS.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const delta = direction === "next" ? 1 : -1;
  const nextIdx = (safeIdx + delta + PREVIEW_TABS.length) % PREVIEW_TABS.length;
  return PREVIEW_TABS[nextIdx];
}

export const LANDING_STAT_KEYS = [
  { valueKey: "windowValue", labelKey: "windowLabel" },
  { valueKey: "syncValue", labelKey: "syncLabel" },
  { valueKey: "rolesValue", labelKey: "rolesLabel" },
  { valueKey: "apiValue", labelKey: "apiLabel" },
] as const;

export const LANDING_WORKFLOW_STEPS = [
  { number: "01", titleKey: "stepOneTitle", descKey: "stepOneDesc" },
  { number: "02", titleKey: "stepTwoTitle", descKey: "stepTwoDesc" },
  { number: "03", titleKey: "stepThreeTitle", descKey: "stepThreeDesc" },
] as const;

export const LANDING_FAQ_KEYS = [
  { id: "cloud-api", qKey: "q1", aKey: "a1", usesBrand: true },
  { id: "window-24h", qKey: "q2", aKey: "a2", usesBrand: false },
  { id: "multi-agent", qKey: "q3", aKey: "a3", usesBrand: false },
  { id: "ai-control", qKey: "q4", aKey: "a4", usesBrand: false },
] as const;
