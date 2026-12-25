import {
  COMPETITOR_BENCHMARKS,
  OCT2026_INDIA_META_RATES,
  type CompetitorSlug,
} from "./competitor-benchmarks";
import { getPlanPriceInr, recommendPlan, type PlanEntitlements } from "./plans";

export interface TcoInput {
  seats: number;
  wabas: number;
  marketingMsgs: number;
  utilityMsgs: number;
  serviceReplies: number;
  chatbot: boolean;
  billingCycle?: "monthly" | "annual";
}

export interface VendorTcoResult {
  slug: CompetitorSlug | "zest";
  name: string;
  platformFeeInr: number;
  messagingCostInr: number;
  flatFeeInr: number;
  gstInr: number;
  monthlyTotalInr: number;
  annualTotalInr: number;
  monthlySavingsVsVendorInr: number;
  annualSavingsVsVendorInr: number;
}

export interface TcoCalculationResult {
  recommendedPlan: PlanEntitlements;
  billableServiceReplies: number;
  zest: VendorTcoResult;
  competitors: VendorTcoResult[];
}

function roundInr(n: number): number {
  return Math.round(n);
}

export function calculateTco(input: TcoInput): TcoCalculationResult {
  const seats = Math.min(25, Math.max(1, Math.floor(input.seats)));
  const wabas = Math.min(10, Math.max(1, Math.floor(input.wabas)));
  const marketing = Math.max(0, Math.floor(input.marketingMsgs));
  const utility = Math.max(0, Math.floor(input.utilityMsgs));
  const service = Math.max(0, Math.floor(input.serviceReplies));
  const cycle = input.billingCycle ?? "monthly";

  const billableServiceReplies = Math.max(
    0,
    service - OCT2026_INDIA_META_RATES.freeServicePerNumber * wabas,
  );

  const recommendedPlan = recommendPlan({ seats, contacts: 2_000, wabas });
  const zestPlatform = getPlanPriceInr(recommendedPlan, cycle);
  const zestMessaging =
    marketing * OCT2026_INDIA_META_RATES.marketingInr +
    utility * OCT2026_INDIA_META_RATES.utilityInr +
    billableServiceReplies * OCT2026_INDIA_META_RATES.serviceInr;
  const zestSubtotal = zestPlatform + zestMessaging;
  const zestGst = zestSubtotal * OCT2026_INDIA_META_RATES.gstRate;
  const zestMonthly = roundInr(zestSubtotal + zestGst);

  const zest: VendorTcoResult = {
    slug: "zest",
    name: `Zest ${recommendedPlan.name}`,
    platformFeeInr: roundInr(zestPlatform),
    messagingCostInr: roundInr(zestMessaging),
    flatFeeInr: 0,
    gstInr: roundInr(zestGst),
    monthlyTotalInr: zestMonthly,
    annualTotalInr: zestMonthly * 12,
    monthlySavingsVsVendorInr: 0,
    annualSavingsVsVendorInr: 0,
  };

  const competitors: VendorTcoResult[] = COMPETITOR_BENCHMARKS.map((comp) => {
    const platform = comp.platformFeeInr({ seats, wabas, chatbot: input.chatbot });
    const messaging =
      marketing * comp.marketingRateInr +
      utility * comp.utilityRateInr +
      billableServiceReplies * comp.serviceRateInr;
    const flatFee =
      (marketing + utility + billableServiceReplies) * comp.flatPerMessageFeeInr;
    const subtotal = platform + messaging + flatFee;
    const gst = subtotal * OCT2026_INDIA_META_RATES.gstRate;
    const monthlyTotal = roundInr(subtotal + gst);
    const monthlySavings = monthlyTotal - zestMonthly;

    return {
      slug: comp.slug,
      name: comp.name,
      platformFeeInr: roundInr(platform),
      messagingCostInr: roundInr(messaging),
      flatFeeInr: roundInr(flatFee),
      gstInr: roundInr(gst),
      monthlyTotalInr: monthlyTotal,
      annualTotalInr: monthlyTotal * 12,
      monthlySavingsVsVendorInr: monthlySavings,
      annualSavingsVsVendorInr: monthlySavings * 12,
    };
  });

  return {
    recommendedPlan,
    billableServiceReplies,
    zest,
    competitors,
  };
}
