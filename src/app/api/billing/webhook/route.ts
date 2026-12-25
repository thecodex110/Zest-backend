import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { isConciergeSetupFree, isPlanId, type PlanId } from "@/lib/commercial/plans";
import {
  endSupersededRazorpaySubscription,
  getRazorpayCredentials,
  verifyRazorpaySignature,
} from "@/lib/commercial/razorpay";
import {
  DEFAULT_REFERRAL_COMMISSION_PCT,
  canAttributeReferral,
  computeReferralCommissionPaise,
} from "@/lib/commercial/referrals";
import type { SubscriptionStatus } from "@/lib/commercial/entitlements";

type Admin = ReturnType<typeof supabaseAdmin>;

const SUB_EVENT_STATUS: Record<string, SubscriptionStatus> = {
  "subscription.activated": "active",
  "subscription.charged": "active",
  "subscription.pending": "past_due",
  "subscription.halted": "past_due",
  "subscription.cancelled": "canceled",
  "subscription.completed": "expired",
};

interface RazorpayWebhookBody {
  event?: string;
  id?: string;
  created_at?: number;
  payload?: {
    subscription?: {
      entity?: {
        id?: string;
        customer_id?: string;
        current_end?: number;
        notes?: Record<string, string>;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        notes?: Record<string, string>;
      };
    };
  };
}

interface SubscriptionRow {
  account_id: string;
  plan_code: PlanId;
  billing_cycle: "monthly" | "annual";
  concierge_setup_unlocked: boolean;
  razorpay_subscription_id: string | null;
  razorpay_event_at: string | null;
}

const SUBSCRIPTION_COLUMNS =
  "account_id, plan_code, billing_cycle, concierge_setup_unlocked, razorpay_subscription_id, razorpay_event_at";

function unixSecondsToIso(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return new Date(value * 1000).toISOString();
}

function hasCode(err: unknown, code: string): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === code
  );
}

/** Surface a failed read or write, so the caller answers 500 and Razorpay retries. */
function assertOk(error: { message: string } | null, step: string): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function findSubscription(
  admin: Admin,
  column: "razorpay_subscription_id" | "account_id",
  value: string | undefined,
): Promise<SubscriptionRow | null> {
  if (!value) return null;
  const { data, error } = await admin
    .from("account_subscriptions")
    .select(SUBSCRIPTION_COLUMNS)
    .eq(column, value)
    .maybeSingle();
  assertOk(error, `subscription lookup by ${column}`);
  return (data as SubscriptionRow | null) ?? null;
}

/**
 * Whether a subscription event should change the account's row.
 *
 * An account can have several Razorpay subscriptions over time: a plan
 * change starts a new one and ends the old. Events for the old one keep
 * arriving, and must not cancel or downgrade the one the customer now
 * pays for. A subscription becomes the account's current one only when
 * it is actually paid.
 */
function shouldApply(
  row: SubscriptionRow | null,
  subscriptionId: string,
  status: SubscriptionStatus,
  eventAt: string | null,
): boolean {
  if (
    row?.razorpay_event_at &&
    eventAt &&
    Date.parse(eventAt) < Date.parse(row.razorpay_event_at)
  ) {
    return false;
  }
  if (row?.razorpay_subscription_id === subscriptionId) return true;
  if (row?.razorpay_subscription_id) return status === "active";
  // No subscription on record yet: an abandoned checkout that Razorpay
  // later cancels must not end the account's trial.
  return status === "active" || status === "past_due";
}

/** Agency commission on each charge. Repeat-safe: one row per billing event. */
async function creditReferralCommission(
  admin: Admin,
  input: { referredAccountId: string; billingEventId: string; amountPaise: number },
): Promise<void> {
  if (!(input.amountPaise > 0)) return;

  const { data: attribution, error: attributionErr } = await admin
    .from("referral_attributions")
    .select("referral_code_id")
    .eq("referred_account_id", input.referredAccountId)
    .maybeSingle();
  assertOk(attributionErr, "referral attribution lookup");
  if (!attribution?.referral_code_id) return;

  const { data: code, error: codeErr } = await admin
    .from("referral_codes")
    .select("referrer_account_id, commission_pct")
    .eq("id", attribution.referral_code_id)
    .maybeSingle();
  assertOk(codeErr, "referral code lookup");
  if (!code || !canAttributeReferral(code.referrer_account_id, input.referredAccountId)) {
    return;
  }

  const commissionPaise = computeReferralCommissionPaise(
    input.amountPaise,
    Number(code.commission_pct ?? DEFAULT_REFERRAL_COMMISSION_PCT),
  );
  if (commissionPaise <= 0) return;

  const { error } = await admin.from("referral_commissions").upsert(
    {
      referrer_account_id: code.referrer_account_id,
      referred_account_id: input.referredAccountId,
      billing_event_id: input.billingEventId,
      invoice_amount_paise: input.amountPaise,
      commission_paise: commissionPaise,
      status: "pending",
    },
    { onConflict: "billing_event_id", ignoreDuplicates: true },
  );
  assertOk(error, "referral commission insert");
}

async function applySubscriptionEvent(
  admin: Admin,
  body: RazorpayWebhookBody,
  eventType: string,
  status: SubscriptionStatus,
  billingEventId: string,
): Promise<void> {
  const entity = body.payload?.subscription?.entity;
  const subscriptionId = entity?.id;
  if (!subscriptionId) return;

  const notes = entity.notes;
  const row =
    (await findSubscription(admin, "razorpay_subscription_id", subscriptionId)) ??
    (await findSubscription(admin, "account_id", notes?.account_id));
  const accountId = row?.account_id ?? notes?.account_id;
  if (!accountId) return;

  const eventAt = unixSecondsToIso(body.created_at);

  if (shouldApply(row, subscriptionId, status, eventAt)) {
    const replaced =
      row?.razorpay_subscription_id && row.razorpay_subscription_id !== subscriptionId
        ? row.razorpay_subscription_id
        : null;
    // Before the row forgets the old id: if this fails, the retry still knows it.
    if (replaced && getRazorpayCredentials()) {
      await endSupersededRazorpaySubscription(replaced);
    }

    const planCode: PlanId =
      notes?.plan_code && isPlanId(notes.plan_code)
        ? notes.plan_code
        : (row?.plan_code ?? "growth");
    const billingCycle: "monthly" | "annual" =
      notes?.billing_cycle === "annual" || notes?.billing_cycle === "monthly"
        ? notes.billing_cycle
        : (row?.billing_cycle ?? "monthly");
    const periodEnd = unixSecondsToIso(entity.current_end);

    const patch: Record<string, unknown> = {
      account_id: accountId,
      plan_code: planCode,
      billing_cycle: billingCycle,
      status,
      razorpay_subscription_id: subscriptionId,
      concierge_setup_unlocked:
        Boolean(row?.concierge_setup_unlocked) ||
        (status === "active" && isConciergeSetupFree(planCode, billingCycle)),
      updated_at: new Date().toISOString(),
    };
    if (entity.customer_id) patch.razorpay_customer_id = entity.customer_id;
    if (periodEnd) patch.current_period_end = periodEnd;
    if (eventAt) patch.razorpay_event_at = eventAt;
    if (status === "canceled") patch.cancel_at_period_end = true;
    else if (row && row.razorpay_subscription_id !== subscriptionId) {
      patch.cancel_at_period_end = false;
    }

    const { error } = await admin
      .from("account_subscriptions")
      .upsert(patch, { onConflict: "account_id" });
    if (hasCode(error, "23503")) {
      // The workspace was deleted. Retrying cannot bring it back.
      console.error(`[billing/webhook] ${eventType} for a deleted account ${accountId}`);
      return;
    }
    assertOk(error, "subscription upsert");
  }

  // The charge happened whether or not the event still changes the row.
  if (eventType === "subscription.charged") {
    await creditReferralCommission(admin, {
      referredAccountId: accountId,
      billingEventId,
      amountPaise: Number(body.payload?.payment?.entity?.amount ?? 0),
    });
  }
}

/** One-time Concierge Setup add-on capture. */
async function applyAddonPayment(admin: Admin, body: RazorpayWebhookBody): Promise<void> {
  const payment = body.payload?.payment?.entity;
  if (!payment?.order_id) return;

  const { data: order, error: orderErr } = await admin
    .from("addon_orders")
    .update({
      status: "paid",
      razorpay_payment_id: payment.id ?? null,
      paid_at: new Date().toISOString(),
    })
    .eq("razorpay_order_id", payment.order_id)
    .select("account_id, addon_code")
    .maybeSingle();
  assertOk(orderErr, "add-on order update");
  // Subscription payments carry an order id too; only add-ons have a row here.
  if (!order?.account_id || order.addon_code !== "concierge_setup") return;

  const unlock = () =>
    admin
      .from("account_subscriptions")
      .update({
        concierge_setup_unlocked: true,
        updated_at: new Date().toISOString(),
      })
      .eq("account_id", order.account_id);

  if (await findSubscription(admin, "account_id", order.account_id)) {
    const { error } = await unlock();
    assertOk(error, "concierge unlock");
    return;
  }

  // Same plan an account without a row is on, so buying setup during the
  // trial does not take trial features away.
  const { error: insertErr } = await admin.from("account_subscriptions").insert({
    account_id: order.account_id,
    plan_code: "growth",
    status: "trialing",
    billing_cycle: "monthly",
    concierge_setup_unlocked: true,
  });
  if (hasCode(insertErr, "23505")) {
    const { error } = await unlock();
    assertOk(error, "concierge unlock");
    return;
  }
  assertOk(insertErr, "concierge subscription insert");
}

/**
 * Razorpay webhook receiver.
 *
 * The event is recorded as processed only after every write succeeded.
 * A failure answers 500 and Razorpay delivers the event again, so each
 * step above is safe to repeat.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpaySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventType = body.event ?? "unknown";
  const providerEventId =
    request.headers.get("x-razorpay-event-id")?.trim() ||
    body.id ||
    crypto.createHash("sha256").update(rawBody).digest("hex");

  const admin = supabaseAdmin();

  try {
    const { data: seen, error: seenErr } = await admin
      .from("billing_webhook_events")
      .select("id")
      .eq("provider_event_id", providerEventId)
      .maybeSingle();
    assertOk(seenErr, "event lookup");
    if (seen) {
      return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
    }

    const status = SUB_EVENT_STATUS[eventType];
    if (status) {
      await applySubscriptionEvent(admin, body, eventType, status, providerEventId);
    } else if (eventType === "payment.captured") {
      await applyAddonPayment(admin, body);
    }

    const { error: recordErr } = await admin.from("billing_webhook_events").insert({
      provider: "razorpay",
      provider_event_id: providerEventId,
      event_type: eventType,
      payload: body,
    });
    // A concurrent delivery of the same event may have recorded it first.
    if (!hasCode(recordErr, "23505")) assertOk(recordErr, "event record");
  } catch (err) {
    console.error(
      `[billing/webhook] ${eventType} ${providerEventId} failed, Razorpay will retry:`,
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ status: "ok", eventType }, { status: 200 });
}
