export type PlanId = "starter" | "growth" | "business" | "agency";

export type SupportTier =
  | "self_serve_only"
  | "email_ist"
  | "priority_ist"
  | "agency_dedicated";

export const PLAN_DEFAULTS = {
  currency: "INR",
  gstExclusive: true,
  trialDays: 14,
  annualDiscountPct: 20,
  metaMarkupPct: 0,
} as const;

export interface PlanEntitlements {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPaise: number;
  annualMonthlyPaise: number;
  /** Whole-INR display convenience derived strictly from paise fields. */
  monthlyPriceInr: number;
  annualMonthlyInr: number;
  highlighted?: boolean;
  whatsappNumbers: number;
  seats: number;
  maxContacts: number;
  /** -1 indicates unlimited active flows. */
  activeFlows: number;
  /** Legacy alias kept for marketing/comparison cards. */
  activeAutomations: number;
  storageGb: number;
  webhooks: boolean;
  mcp: boolean;
  byoAi: boolean;
  supportTier: SupportTier;
  supportLabel: string;
  features: readonly string[];
  caveats?: readonly string[];
}

export interface ConciergeSetupAddon {
  code: "concierge_setup";
  name: string;
  amountPaise: number;
  amountInr: number;
  gstExclusive: true;
  description: string;
  freeOnAnnualPlans: readonly PlanId[];
}

export const CONCIERGE_SETUP_ADDON: ConciergeSetupAddon = {
  code: "concierge_setup",
  name: "Guided Meta Setup & Zest Switch Concierge",
  amountPaise: 249_900,
  amountInr: 2_499,
  gstExclusive: true,
  description:
    "1:1 onboarding call for Meta Business Manager setup, Cloud API registration, webhook verification, and Zest Switch contact migration.",
  freeOnAnnualPlans: ["growth", "business", "agency"],
};

/**
 * Single centralized source of truth for Zest commercial INR plans, paise amounts,
 * resource entitlements, and support tier gating.
 *
 * Notice: No ₹299 tier exists anywhere in Zest. Floor is ₹499/mo self-serve.
 */
export const PRICING_PLANS: readonly PlanEntitlements[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Self-serve launchpad for lean 2-person sales desks on Cloud API.",
    monthlyPaise: 49_900,
    annualMonthlyPaise: 39_900,
    monthlyPriceInr: 499,
    annualMonthlyInr: 399,
    whatsappNumbers: 1,
    seats: 2,
    maxContacts: 2_000,
    activeFlows: 3,
    activeAutomations: 3,
    storageGb: 2,
    webhooks: false,
    mcp: false,
    byoAi: false,
    supportTier: "self_serve_only",
    supportLabel: "Self-serve docs & video walkthroughs",
    features: [
      "1 connected WhatsApp Cloud API number (0% markup)",
      "Up to 2 team seats in shared inbox",
      "Up to 2,000 contacts with tags & custom fields",
      "Up to 3 active Flows & automations",
      "Oct-2026 Cost Guard meter & reply condenser",
      "Self-serve setup guide + 1-click full data export",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Recommended hero tier for sales & coaching teams closing deals inside Zest.",
    monthlyPaise: 99_900,
    annualMonthlyPaise: 79_900,
    monthlyPriceInr: 999,
    annualMonthlyInr: 799,
    highlighted: true,
    whatsappNumbers: 1,
    seats: 5,
    maxContacts: 10_000,
    activeFlows: 15,
    activeAutomations: 15,
    storageGb: 5,
    webhooks: true,
    mcp: false,
    byoAi: true,
    supportTier: "email_ist",
    supportLabel: "IST email support (free ₹2,499 setup on Annual)",
    features: [
      "1 connected WhatsApp Cloud API number (0% markup)",
      "Up to 5 team seats with role permissions",
      "Up to 10,000 contacts + Zest Switch CSV migration",
      "Up to 15 active Flows, Pipelines & SLA alerts",
      "Outgoing signed webhooks & REST API v1",
      "Optional BYO AI key (OpenAI/Anthropic/compatible)",
      "Concierge setup waived FREE on Annual billing",
    ],
  },
  {
    id: "business",
    name: "Business",
    tagline: "For high-volume real estate, retail & multi-number sales operations.",
    monthlyPaise: 199_900,
    annualMonthlyPaise: 159_900,
    monthlyPriceInr: 1_999,
    annualMonthlyInr: 1_599,
    whatsappNumbers: 3,
    seats: 15,
    maxContacts: 50_000,
    activeFlows: -1,
    activeAutomations: -1,
    storageGb: 15,
    webhooks: true,
    mcp: true,
    byoAi: true,
    supportTier: "priority_ist",
    supportLabel: "Priority IST support (free ₹2,499 setup on Annual)",
    features: [
      "Up to 3 WhatsApp Cloud API numbers (0% markup)",
      "Up to 15 team seats (Owner, Admin, Agent, Viewer)",
      "Up to 50,000 contacts & unlimited active Flows",
      "REST API v1, signed webhooks & MCP server access",
      "Optional BYO AI key & knowledge base search",
      "Priority IST support + free setup on Annual billing",
    ],
    caveats: [
      "Multi-WABA routing inside one workspace requires migration 076 (Module 6) before connecting numbers #2 and #3.",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    tagline: "For performance & WhatsApp agencies managing up to 10 client numbers.",
    monthlyPaise: 399_900,
    annualMonthlyPaise: 319_900,
    monthlyPriceInr: 3_999,
    annualMonthlyInr: 3_199,
    whatsappNumbers: 10,
    seats: 25,
    maxContacts: 100_000,
    activeFlows: -1,
    activeAutomations: -1,
    storageGb: 30,
    webhooks: true,
    mcp: true,
    byoAi: true,
    supportTier: "agency_dedicated",
    supportLabel: "Dedicated agency support + 20% referral share",
    features: [
      "Up to 10 WhatsApp Cloud API numbers (0% markup)",
      "Up to 25 team seats with scoped invite links",
      "Up to 100,000 contacts & unlimited active Flows",
      "Full API, outgoing webhooks & MCP server access",
      "20% recurring agency referral commission ledger",
      "Dedicated onboarding + free setup on Annual billing",
    ],
    caveats: [
      "Multi-WABA switcher inside one workspace requires migration 076 (Module 6) before connecting numbers #2–#10.",
    ],
  },
] as const;

export const PLAN_BY_ID: Record<PlanId, PlanEntitlements> = Object.fromEntries(
  PRICING_PLANS.map((plan) => [plan.id, plan]),
) as Record<PlanId, PlanEntitlements>;

export const BILLING_TRANSPARENCY = {
  summary:
    "One flat INR software subscription with 0% markup on Meta WhatsApp messages and zero prepaid wallet lock-in.",
  billingStatus:
    "14-day free trial included. Cancel renewal anytime in 1 click and export all workspace data with zero lock-in.",
  metaCharges:
    "Post-October 1, 2026: Meta gives 1,000 free monthly service replies per number; utility templates inside 24h windows and replies above 1,000 are billed directly by Meta at official rates. Zest adds 0% markup.",
  aiCharges:
    "AI reply drafting is optional and Bring-Your-Own-Key (Growth, Business, Agency). Provider usage bills directly to your OpenAI/Anthropic/compatible account.",
  taxesAndCancellation:
    "Listed prices exclude applicable GST (18%). Cancel renewal in 1 click anytime before your next billing date. Inbound webhooks, inbox reading, and full data exports stay open even if canceled or past_due.",
} as const;

export function isPlanId(value: string): value is PlanId {
  return value === "starter" || value === "growth" || value === "business" || value === "agency";
}

export function getPlanById(planId: PlanId): PlanEntitlements {
  return PLAN_BY_ID[planId];
}

export function getPlanPaise(
  plan: PlanEntitlements,
  interval: "monthly" | "annual",
): number {
  return interval === "annual" ? plan.annualMonthlyPaise : plan.monthlyPaise;
}

export function getPlanPriceInr(
  plan: PlanEntitlements,
  interval: "monthly" | "annual",
): number {
  return interval === "annual" ? plan.annualMonthlyInr : plan.monthlyPriceInr;
}

export function isConciergeSetupFree(
  planId: PlanId,
  billingCycle: "monthly" | "annual",
): boolean {
  return (
    billingCycle === "annual" &&
    CONCIERGE_SETUP_ADDON.freeOnAnnualPlans.includes(planId)
  );
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatInrFromPaise(paise: number): string {
  return formatInr(Math.round(paise / 100));
}

export function recommendPlan(input: {
  seats: number;
  contacts: number;
  wabas?: number;
}): PlanEntitlements {
  const safeSeats = Math.max(1, input.seats);
  const safeContacts = Math.max(1, input.contacts);
  const safeWabas = Math.max(1, input.wabas ?? 1);

  for (const plan of PRICING_PLANS) {
    if (
      safeSeats <= plan.seats &&
      safeContacts <= plan.maxContacts &&
      safeWabas <= plan.whatsappNumbers
    ) {
      return plan;
    }
  }

  return PRICING_PLANS[PRICING_PLANS.length - 1];
}
