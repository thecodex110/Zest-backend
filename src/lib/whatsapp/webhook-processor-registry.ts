import type { WebhookSigner } from "./webhook-signature";

export type WebhookProcessorFn = (
  body: { entry?: unknown[] },
  signer: WebhookSigner,
) => Promise<void>;

let _processor: WebhookProcessorFn | null = null;

/**
 * Registers the webhook domain processor from `api/whatsapp/webhook/route.ts`
 * so `POST /api/workers/process-webhooks` can await the exact existing logic
 * without duplicating 1,200 lines or adding non-HTTP exports to `route.ts`.
 */
export function registerWebhookProcessor(fn: WebhookProcessorFn): void {
  _processor = fn;
}

export function getRegisteredWebhookProcessor(): WebhookProcessorFn | null {
  return _processor;
}
