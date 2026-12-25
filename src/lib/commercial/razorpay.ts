import crypto from "node:crypto";
import type { PlanId } from "./plans";

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export function getRazorpayPlanId(
  planCode: PlanId,
  billingCycle: "monthly" | "annual",
): string | null {
  const envKey = `RAZORPAY_PLAN_${planCode.toUpperCase()}_${billingCycle.toUpperCase()}`;
  const value = process.env[envKey]?.trim();
  return value || null;
}

/**
 * Constant-time HMAC-SHA256 verification of Razorpay webhook payloads
 * against the exact raw request bytes.
 */
export function verifyRazorpaySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined = process.env.RAZORPAY_WEBHOOK_SECRET,
): boolean {
  const trimmedSecret = secret?.trim();
  if (!trimmedSecret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", trimmedSecret)
    .update(rawBody)
    .digest("hex");

  const a = Buffer.from(signatureHeader.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function basicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

async function razorpayRequest<T>(
  path: string,
  init: { method: "POST" | "GET"; body?: Record<string, unknown> },
): Promise<T> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new Error("Razorpay is not configured (missing RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET)");
  }

  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method,
    headers: {
      Authorization: basicAuthHeader(creds.keyId, creds.keySecret),
      "Content-Type": "application/json",
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Razorpay API ${res.status}: ${errText.slice(0, 300)}`);
  }

  return (await res.json()) as T;
}

export async function createRazorpaySubscription(input: {
  planId: string;
  totalCount: number;
  notes: Record<string, string>;
}): Promise<{ id: string; short_url?: string; status?: string }> {
  return razorpayRequest("/subscriptions", {
    method: "POST",
    body: {
      plan_id: input.planId,
      total_count: input.totalCount,
      customer_notify: 1,
      notes: input.notes,
    },
  });
}

export async function createRazorpayOrder(input: {
  amountPaise: number;
  currency: "INR";
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  return razorpayRequest("/orders", {
    method: "POST",
    body: {
      amount: input.amountPaise,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes,
    },
  });
}

export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd = true,
): Promise<{ id: string; status: string }> {
  return razorpayRequest(`/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    body: {
      cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
    },
  });
}

/**
 * Shared timing-safe Bearer CRON_SECRET verifier used by all Module 2/4/7 workers.
 */
export function verifyCronBearerToken(
  request: Request,
  secret: string | undefined = process.env.CRON_SECRET,
): { ok: true } | { ok: false; status: 401 | 503 } {
  const expected = secret?.trim();
  if (!expected) return { ok: false, status: 503 };
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const supplied = match?.[1]?.trim() ?? "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401 };
  }
  return { ok: true };
}
