import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { isConciergeSetupFree, isPlanId, type PlanId } from "@/lib/commercial/plans";
import { verifyRazorpaySignature } from "@/lib/commercial/razorpay";
import type { SubscriptionStatus } from "@/lib/commercial/entitlements";

const SUB_EVENT_STATUS: Record<string, SubscriptionStatus> = {
  "subscription.activated": "active",
  "subscription.charged": "active",
  "subscription.pending": "past_due",
  "subscription.halted": "past_due",
  "subscription.cancelled": "canceled",
  "subscription.completed": "expired",
};

function unixSecondsToIso(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return new Date(value * 1000).toISOString();
}

interface ExistingSubRow {
  account_id: string;
  plan_code: PlanId;
  billing_cycle: "monthly" | "annual";
  concierge_setup_unlocked: boolean;
}

async function findExistingSubscription(
  admin: ReturnType<typeof supabaseAdmin>,
  subscriptionId: string | undefined,
  noteAccountId: string | undefined,
): Promise<ExistingSubRow | null> {
  if (subscriptionId) {
    const res = await admin
      .from("account_subscriptions")
      .select("account_id, plan_code, billing_cycle, concierge_setup_unlocked")
      .eq("razorpay_subscription_id", subscriptionId)
      .maybeSingle();
    if (res.data) return res.data as ExistingSubRow;
  }
  if (noteAccountId) {
    const res = await admin
      .from("account_subscriptions")
      .select("account_id, plan_code, billing_cycle, concierge_setup_unlocked")
      .eq("account_id", noteAccountId)
      .maybeSingle();
    if (res.data) return res.data as ExistingSubRow;
  }
  return null;
}
function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

/**
 * Best-effort 20% recurring agency commission crediting on subscription.charged.
 * No-ops silently before Module 5's referral tables exist or when unattributed.
 */
async function creditReferralCommissionIfEligible(
  db: ReturnType<typeof supabaseAdmin>,
  input: {
    referredAccountId: string;
    billingEventId: string;
    amountPaise: number;
  },
): Promise<void> {
  if (input.amountPaise <= 0) return;
  try {
    const { data: attr, error: attrErr } = await db
      .from("referral_attributions")
      .select("referral_code_id")
      .eq("referred_account_id", input.referredAccountId)
      .maybeSingle();
    if (attrErr || !attr?.referral_code_id) return;

    const { data: code, error: codeErr } = await db
      .from("referral_codes")
      .select("referrer_account_id, commission_pct")
      .eq("id", attr.referral_code_id)
      .maybeSingle();
    if (codeErr || !code?.referrer_account_id) return;
    if (code.referrer_account_id === input.referredAccountId) return;

    const pct = Number(code.commission_pct ?? 20);
    const commissionPaise = Math.round((input.amountPaise * pct) / 100);
    if (commissionPaise <= 0) return;

    await db.from("referral_commissions").upsert(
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
  } catch {
    // Referral tables are added in Module 5; ignore gracefully until applied.
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpaySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: {
    event?: string;
    id?: string;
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
  };

  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventType = body.event ?? "unknown";
  const headerEventId = request.headers.get("x-razorpay-event-id")?.trim();
  const providerEventId =
    headerEventId ||
    body.id ||
    crypto.createHash("sha256").update(rawBody).digest("hex");

  const admin = supabaseAdmin();

  // Deduplicate first — duplicate webhook replays return 200 without re-applying.
  const { error: dedupErr } = await admin.from("billing_webhook_events").insert({
    provider: "razorpay",
    provider_event_id: providerEventId,
    event_type: eventType,
    payload: body,
  });

  if (dedupErr) {
    if (isUniqueViolation(dedupErr)) {
      return NextResponse.json({ status: "duplicate_ignored" }, { status: 200 });
    }
    console.error("[billing/webhook] dedup insert error:", dedupErr.message);
    return NextResponse.json({ error: "Persistence failed" }, { status: 500 });
  }

  // Handle subscription lifecycle events
  const mappedStatus = SUB_EVENT_STATUS[eventType];
  if (mappedStatus) {
    const entity = body.payload?.subscription?.entity;
    const subscriptionId = entity?.id;
    const noteAccountId = entity?.notes?.account_id;
    const notePlan = entity?.notes?.plan_code;
    const noteCycle = entity?.notes?.billing_cycle;

    if (subscriptionId || noteAccountId) {
      const existing = await findExistingSubscription(
        admin,
        subscriptionId,
        noteAccountId,
      );

      const targetAccountId = existing?.account_id ?? noteAccountId;
      if (targetAccountId) {
        const planCode: PlanId =
          notePlan && isPlanId(notePlan)
            ? notePlan
            : existing?.plan_code ?? "growth";
        const billingCycle: "monthly" | "annual" =
          noteCycle === "annual" || noteCycle === "monthly"
            ? noteCycle
            : existing?.billing_cycle ?? "monthly";

        const unlockSetup =
          Boolean(existing?.concierge_setup_unlocked) ||
          (mappedStatus === "active" &&
            isConciergeSetupFree(planCode, billingCycle));

        const patch: Record<string, unknown> = {
          account_id: targetAccountId,
          plan_code: planCode,
          billing_cycle: billingCycle,
          status: mappedStatus,
          razorpay_subscription_id: subscriptionId ?? undefined,
          razorpay_customer_id: entity?.customer_id ?? undefined,
          current_period_end: unixSecondsToIso(entity?.current_end),
          concierge_setup_unlocked: unlockSetup,
          cancel_at_period_end:
            mappedStatus === "canceled" ? true : undefined,
          updated_at: new Date().toISOString(),
        };

        await admin
          .from("account_subscriptions")
          .upsert(patch, { onConflict: "account_id" });

        if (eventType === "subscription.charged") {
          const amountPaise = Number(body.payload?.payment?.entity?.amount ?? 0);
          await creditReferralCommissionIfEligible(admin, {
            referredAccountId: targetAccountId,
            billingEventId: providerEventId,
            amountPaise,
          });
        }
      }
    }
  }

  // Handle one-time ₹2,499 Concierge Setup add-on capture
  if (eventType === "payment.captured") {
    const payment = body.payload?.payment?.entity;
    const orderId = payment?.order_id;
    const paymentId = payment?.id;
    if (orderId) {
      const { data: order } = await admin
        .from("addon_orders")
        .update({
          status: "paid",
          razorpay_payment_id: paymentId ?? null,
          paid_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", orderId)
        .select("account_id, addon_code")
        .maybeSingle();

      if (order?.account_id && order.addon_code === "concierge_setup") {
        const { data: existingSub } = await admin
          .from("account_subscriptions")
          .select("account_id")
          .eq("account_id", order.account_id)
          .maybeSingle();

        if (existingSub) {
          await admin
            .from("account_subscriptions")
            .update({
              concierge_setup_unlocked: true,
              updated_at: new Date().toISOString(),
            })
            .eq("account_id", order.account_id);
        } else {
          await admin.from("account_subscriptions").insert({
            account_id: order.account_id,
            plan_code: "starter",
            status: "trialing",
            billing_cycle: "monthly",
            concierge_setup_unlocked: true,
          });
        }
      }
    }
  }

  return NextResponse.json({ status: "ok", eventType }, { status: 200 });
}
