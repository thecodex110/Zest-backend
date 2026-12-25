/**
 * Post-October 1, 2026 Meta WhatsApp Cost Guard helpers (pure, zero I/O).
 */

export const FREE_MONTHLY_SERVICE_REPLIES = 1_000;
export const CTWA_FREE_WINDOW_HOURS = 72;
export const INDIA_GST_RATE = 0.18;
export const ILLUSTRATIVE_BSP_MARKUP = 0.25;

export interface MetaRateCard {
  country_code: string;
  iso2: string;
  currency: "INR" | "USD";
  marketing_rate: number;
  utility_rate: number;
  auth_rate: number;
  service_rate: number;
  effective_from: string;
}

export const VERIFIED_OCT2026_RATES: readonly MetaRateCard[] = [
  {
    country_code: "+91",
    iso2: "IN",
    currency: "INR",
    marketing_rate: 0.8631,
    utility_rate: 0.115,
    auth_rate: 0.115,
    service_rate: 0.115,
    effective_from: "2026-10-01",
  },
  {
    country_code: "+1",
    iso2: "US",
    currency: "USD",
    marketing_rate: 0.025,
    utility_rate: 0.0034,
    auth_rate: 0.0034,
    service_rate: 0.0034,
    effective_from: "2026-10-01",
  },
  {
    country_code: "+44",
    iso2: "GB",
    currency: "USD",
    marketing_rate: 0.0635,
    utility_rate: 0.022,
    auth_rate: 0.022,
    service_rate: 0.022,
    effective_from: "2026-10-01",
  },
  {
    country_code: "+971",
    iso2: "AE",
    currency: "USD",
    marketing_rate: 0.0576,
    utility_rate: 0.0157,
    auth_rate: 0.0157,
    service_rate: 0.0157,
    effective_from: "2026-10-01",
  },
  {
    country_code: "+966",
    iso2: "SA",
    currency: "USD",
    marketing_rate: 0.0576,
    utility_rate: 0.0107,
    auth_rate: 0.0107,
    service_rate: 0.0107,
    effective_from: "2026-10-01",
  },
  {
    country_code: "+49",
    iso2: "DE",
    currency: "USD",
    marketing_rate: 0.1365,
    utility_rate: 0.055,
    auth_rate: 0.055,
    service_rate: 0.055,
    effective_from: "2026-10-01",
  },
] as const;

export function currentBillingMonth(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function lookupRateCard(callingCode: string | null | undefined): MetaRateCard {
  if (!callingCode) return VERIFIED_OCT2026_RATES[0];
  const normalized = callingCode.startsWith("+") ? callingCode : `+${callingCode}`;
  return (
    VERIFIED_OCT2026_RATES.find((r) => r.country_code === normalized) ??
    VERIFIED_OCT2026_RATES[0]
  );
}

export function computeServicePoolState(deliveredServiceCount: number): {
  deliveredServiceCount: number;
  freeRemaining: number;
  isPaidServiceMode: boolean;
} {
  const safeCount = Math.max(0, Math.floor(deliveredServiceCount));
  const freeRemaining = Math.max(0, FREE_MONTHLY_SERVICE_REPLIES - safeCount);
  return {
    deliveredServiceCount: safeCount,
    freeRemaining,
    isPaidServiceMode: safeCount >= FREE_MONTHLY_SERVICE_REPLIES,
  };
}

export function isCtwaWindowActive(
  freeEntryExpiresAt: string | null | undefined,
  nowMs: number = Date.now(),
): { active: boolean; remainingMs: number; hoursLeft: number; minutesLeft: number } {
  if (!freeEntryExpiresAt) {
    return { active: false, remainingMs: 0, hoursLeft: 0, minutesLeft: 0 };
  }
  const expiresMs = Date.parse(freeEntryExpiresAt);
  if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
    return { active: false, remainingMs: 0, hoursLeft: 0, minutesLeft: 0 };
  }
  const remainingMs = expiresMs - nowMs;
  return {
    active: true,
    remainingMs,
    hoursLeft: Math.floor(remainingMs / 3_600_000),
    minutesLeft: Math.floor((remainingMs % 3_600_000) / 60_000),
  };
}

export function isAdReferralPayload(referral: unknown): boolean {
  if (!referral || typeof referral !== "object" || Array.isArray(referral)) {
    return false;
  }
  const sourceType = (referral as { source_type?: unknown }).source_type;
  return typeof sourceType === "string" && sourceType.trim().toLowerCase() === "ad";
}

export function computeBroadcastEstimate(input: {
  recipientCount: number;
  category: "Marketing" | "Utility" | "Authentication";
  callingCode?: string | null;
}): {
  rateCard: MetaRateCard;
  unitRate: number;
  subtotal: number;
  gstAmount: number;
  totalWithGst: number;
  illustrativeBspTotalWithGst: number;
  illustrativeSavings: number;
  currency: "INR" | "USD";
} {
  const rateCard = lookupRateCard(input.callingCode);
  const count = Math.max(0, Math.floor(input.recipientCount));
  const unitRate =
    input.category === "Marketing"
      ? rateCard.marketing_rate
      : input.category === "Utility"
        ? rateCard.utility_rate
        : rateCard.auth_rate;

  const subtotal = round2(count * unitRate);
  const gstAmount = rateCard.currency === "INR" ? round2(subtotal * INDIA_GST_RATE) : 0;
  const totalWithGst = round2(subtotal + gstAmount);

  const bspSubtotal = round2(subtotal * (1 + ILLUSTRATIVE_BSP_MARKUP));
  const bspGst = rateCard.currency === "INR" ? round2(bspSubtotal * INDIA_GST_RATE) : 0;
  const illustrativeBspTotalWithGst = round2(bspSubtotal + bspGst);

  return {
    rateCard,
    unitRate,
    subtotal,
    gstAmount,
    totalWithGst,
    illustrativeBspTotalWithGst,
    illustrativeSavings: round2(illustrativeBspTotalWithGst - totalWithGst),
    currency: rateCard.currency,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Deterministic ₹0 message condenser joining fragmented lines into one clean bubble.
 */
export function mergeDraftIntoSingleBubble(
  previousOutboundText: string | null | undefined,
  currentDraft: string,
): string {
  const prev = (previousOutboundText ?? "").trim();
  const lines = currentDraft
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const combined = lines.join("\n");
  if (!prev) return combined;
  if (!combined) return prev;
  return `${prev}\n${combined}`;
}
