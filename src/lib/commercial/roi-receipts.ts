import {
  FREE_MONTHLY_SERVICE_REPLIES,
  ILLUSTRATIVE_BSP_MARKUP,
  VERIFIED_OCT2026_RATES,
} from "@/lib/whatsapp/cost-guard";
import type { QualityRating } from "@/lib/whatsapp/phone-health";

export interface MonthlyRoiMetrics {
  billingMonth: string;
  dealsWonCount: number;
  dealsWonValuePaise: number;
  totalOutboundMsgs: number;
  freeServiceUsed: number;
  ctwaFreeUsed: number;
  estimatedMetaDirectPaise: number;
  estimatedBspSavingsPaise: number;
}

export function computeMonthlyRoiMetrics(input: {
  billingMonth: string;
  dealsWonCount: number;
  dealsWonValueInr: number;
  deliveredServiceCount: number;
  ctwaFreeCount: number;
  marketingCount?: number;
  utilityCount?: number;
}): MonthlyRoiMetrics {
  const india = VERIFIED_OCT2026_RATES[0];
  const deliveredSvc = Math.max(0, Math.floor(input.deliveredServiceCount));
  const freeServiceUsed = Math.min(FREE_MONTHLY_SERVICE_REPLIES, deliveredSvc);
  const billableSvc = Math.max(0, deliveredSvc - FREE_MONTHLY_SERVICE_REPLIES);
  const mkt = Math.max(0, Math.floor(input.marketingCount ?? 0));
  const util = Math.max(0, Math.floor(input.utilityCount ?? 0));
  const ctwa = Math.max(0, Math.floor(input.ctwaFreeCount));

  const metaDirectInr =
    mkt * india.marketing_rate +
    util * india.utility_rate +
    billableSvc * india.service_rate;

  const bspMarkupInr = metaDirectInr * ILLUSTRATIVE_BSP_MARKUP;

  return {
    billingMonth: input.billingMonth,
    dealsWonCount: Math.max(0, Math.floor(input.dealsWonCount)),
    dealsWonValuePaise: Math.max(0, Math.round(input.dealsWonValueInr * 100)),
    totalOutboundMsgs: deliveredSvc + ctwa + mkt + util,
    freeServiceUsed,
    ctwaFreeUsed: ctwa,
    estimatedMetaDirectPaise: Math.round(metaDirectInr * 100),
    estimatedBspSavingsPaise: Math.round(bspMarkupInr * 100),
  };
}

export function isQualityDegradedDrop(
  previous: QualityRating | string | null | undefined,
  current: QualityRating,
): boolean {
  const prev = (previous ?? "UNKNOWN").toUpperCase();
  return prev === "GREEN" && (current === "YELLOW" || current === "RED");
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function renderRoiReceiptHtml(input: {
  accountName: string;
  metrics: MonthlyRoiMetrics;
  dashboardUrl: string;
  billingUrl: string;
}): string {
  const wonInr = Math.round(input.metrics.dealsWonValuePaise / 100).toLocaleString("en-IN");
  const metaInr = (input.metrics.estimatedMetaDirectPaise / 100).toFixed(2);
  const savingsInr = (input.metrics.estimatedBspSavingsPaise / 100).toFixed(2);

  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#17181A;line-height:1.5;">
      <h2 style="margin-bottom:4px;">Your Monthly Zest Savings Summary (${input.metrics.billingMonth})</h2>
      <p style="color:#62666D;margin-top:0;">Workspace: ${escapeHtml(input.accountName)} · 0% Zest message markup</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
        <tr><td style="padding:8px;border-bottom:1px solid #DADCE0;">Sales Won</td><td style="padding:8px;border-bottom:1px solid #DADCE0;text-align:right;"><strong>${input.metrics.dealsWonCount} (₹${wonInr})</strong></td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #DADCE0;">Free 1,000 Service Replies Used</td><td style="padding:8px;border-bottom:1px solid #DADCE0;text-align:right;">${input.metrics.freeServiceUsed}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #DADCE0;">72h Free Ad Replies</td><td style="padding:8px;border-bottom:1px solid #DADCE0;text-align:right;">${input.metrics.ctwaFreeUsed}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #E2E6ED;">Est. Meta Direct Spend</td><td style="padding:8px;border-bottom:1px solid #E2E6ED;text-align:right;">₹${metaInr}</td></tr>
        <tr><td style="padding:8px;background:#FEF9C3;"><strong>Illustrative Savings vs +25% BSP*</strong></td><td style="padding:8px;background:#FEF9C3;text-align:right;"><strong>₹${savingsInr}</strong></td></tr>
      </table>
      <p style="font-size:12px;color:#64748B;">*Illustrative comparison vs a +25% markup BSP using verified Oct 1, 2026 India Meta rates. Zest adds 0% markup and zero exit lock-in.</p>
      <p style="margin-top:16px;">
        <a href="${escapeHtml(input.dashboardUrl)}" style="color:#0369A1;font-weight:600;">Open Dashboard</a> ·
        <a href="${escapeHtml(input.billingUrl)}" style="color:#0369A1;">Manage Billing / Export Data</a>
      </p>
    </div>
  `.trim();
}
