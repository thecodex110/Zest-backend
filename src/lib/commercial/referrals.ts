import crypto from "node:crypto";

export const DEFAULT_REFERRAL_COMMISSION_PCT = 20;

export function generateReferralCode(accountId: string): string {
  const short = accountId.replaceAll("-", "").slice(0, 6).toUpperCase();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `ZEST-${short}-${suffix}`;
}

export function isValidReferralCode(code: string | null | undefined): boolean {
  if (!code) return false;
  return /^[A-Z0-9_-]{4,32}$/.test(code.trim().toUpperCase());
}

export function computeReferralCommissionPaise(
  invoiceAmountPaise: number,
  commissionPct: number = DEFAULT_REFERRAL_COMMISSION_PCT,
): number {
  if (!Number.isFinite(invoiceAmountPaise) || invoiceAmountPaise <= 0) return 0;
  if (!Number.isFinite(commissionPct) || commissionPct <= 0 || commissionPct > 50) {
    return 0;
  }
  return Math.round((invoiceAmountPaise * commissionPct) / 100);
}

export function canAttributeReferral(
  referrerAccountId: string,
  referredAccountId: string,
): boolean {
  return Boolean(referrerAccountId && referredAccountId && referrerAccountId !== referredAccountId);
}
