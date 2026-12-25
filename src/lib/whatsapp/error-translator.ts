/**
 * Plain-language translator for Meta Cloud API outbound delivery status errors.
 * Complements `meta-error-explain.ts` (which covers onboarding/config calls).
 */

import { explainMetaError } from "./meta-error-explain";

export interface DeliveryErrorTranslation {
  code: number | null;
  headline: string;
  explanation: string;
  fixAction: string;
}

const DELIVERY_ERROR_MAP: Record<
  number,
  Omit<DeliveryErrorTranslation, "code">
> = {
  131042: {
    headline: "Meta payment issue",
    explanation: "Your WhatsApp Business Account billing method failed or hit a payment hold in Meta.",
    fixAction: "Add or fix a working card/payment method in Meta Business Manager → Billing.",
  },
  131047: {
    headline: "24-hour window closed",
    explanation: "More than 24 hours passed since the customer last replied, so free-form replies are blocked.",
    fixAction: "Send an approved WhatsApp Template to re-open the conversation.",
  },
  131049: {
    headline: "Meta engagement limit",
    explanation: "Meta held back this marketing message to protect the user from too many promo blasts.",
    fixAction: "Wait 24–48 hours before retrying; avoid sending cold marketing blasts to unresponsive leads.",
  },
  131026: {
    headline: "Message undeliverable",
    explanation: "The recipient number may not be on WhatsApp, blocked your business, or uses an outdated app.",
    fixAction: "Verify the phone number has WhatsApp active before retrying.",
  },
  131056: {
    headline: "Pair rate limit hit",
    explanation: "Too many messages were sent to this same customer within a few seconds.",
    fixAction: "Wait a moment and combine consecutive replies into a single message.",
  },
  132000: {
    headline: "Template parameter mismatch",
    explanation: "The number of {{1}} variables sent didn't match what the approved template expects.",
    fixAction: "Run Sync from Meta in Templates and fill every required variable.",
  },
  132001: {
    headline: "Template missing or paused",
    explanation: "This template does not exist, isn't approved in this language, or was paused by Meta.",
    fixAction: "Check template status in Settings → Templates or switch to an Approved template.",
  },
  130429: {
    headline: "Throughput limit reached",
    explanation: "Your phone number temporarily exceeded Meta's messages-per-second throughput cap.",
    fixAction: "Slow broadcast batch pacing and retry remaining failed rows shortly.",
  },
  131031: {
    headline: "WhatsApp account locked",
    explanation: "Meta restricted or locked this WhatsApp Business Account.",
    fixAction: "Open Meta Business Manager → Account Quality immediately to appeal.",
  },
  131051: {
    headline: "Unsupported message type",
    explanation: "Meta rejected this message format for the recipient or Cloud API version.",
    fixAction: "Resend as plain text, supported media (JPG/PDF/MP4), or an approved template.",
  },
};

export function translateMetaDeliveryError(input: {
  code?: number | null;
  title?: string | null;
  details?: string | null;
}): DeliveryErrorTranslation {
  const code = typeof input.code === "number" ? input.code : null;
  if (code !== null && DELIVERY_ERROR_MAP[code]) {
    return { code, ...DELIVERY_ERROR_MAP[code] };
  }

  const fallback = explainMetaError(
    {
      message: input.details || input.title || "Delivery failed",
      code,
    },
    "verify_number",
  );

  return {
    code,
    headline: input.title?.trim() || (code ? `Meta error ${code}` : "Delivery failed"),
    explanation: fallback.summary,
    fixAction: "Check the error code in Meta WhatsApp Manager or retry once the issue resolves.",
  };
}

export function formatDeliveryErrorTooltip(input: {
  code?: number | null;
  title?: string | null;
  details?: string | null;
}): string {
  const t = translateMetaDeliveryError(input);
  const codePrefix = t.code !== null ? `[${t.code}] ` : "";
  return `${codePrefix}${t.headline}: ${t.explanation} Fix: ${t.fixAction}`;
}
