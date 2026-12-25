/**
 * Channel-modularity boundary types.
 *
 * Isolates transport/provider-specific payloads behind a minimal adapter
 * interface so CRM pipelines, deals, and inbox shells can stay decoupled
 * from WhatsApp Cloud API specifics. Zero runtime or schema change today:
 * only `'whatsapp'` is implemented. Future channels (e.g., Instagram Direct
 * post-launch) can implement `ChannelAdapter` without rewriting core CRM code.
 */

import type { ContentType, MessageStatus, SenderType } from "@/types";

export type ChannelType = "whatsapp";

export interface NormalizedInboundMessage {
  channel: ChannelType;
  /** External provider account identifier (e.g., WhatsApp phone_number_id). */
  channelAccountId: string;
  /** Provider-assigned message identifier (e.g., Meta wamid). */
  externalMessageId: string;
  /** Sender identifier scoped to the channel (e.g., E.164 phone or BSUID). */
  externalSenderId: string;
  senderType: Extract<SenderType, "customer">;
  contentType: ContentType;
  text: string | null;
  mediaUrl: string | null;
  mediaMimeType: string | null;
  interactiveReplyId: string | null;
  receivedAt: string;
  /** Channel-specific metadata preserved verbatim for adapters/diagnostics. */
  channelMetadata: Record<string, unknown>;
}

export interface NormalizedOutboundRequest {
  channel: ChannelType;
  channelAccountId: string;
  recipientId: string;
  contentType: Exclude<ContentType, "location">;
  text?: string | null;
  mediaUrl?: string | null;
  filename?: string | null;
  replyToExternalId?: string | null;
  /** Channel-specific payload (e.g., WhatsApp template or interactive object). */
  channelPayload?: Record<string, unknown>;
}

export interface NormalizedSendResult {
  externalMessageId: string;
  status: Extract<MessageStatus, "sent" | "failed">;
  error?: NormalizedChannelError;
}

export interface NormalizedChannelError {
  code: string | number | null;
  title: string;
  details: string | null;
  retryable: boolean;
}

export interface ChannelAdapter {
  readonly channel: ChannelType;
  parseInbound(rawPayload: unknown): NormalizedInboundMessage[];
  sendMessage(
    accountId: string,
    request: NormalizedOutboundRequest,
  ): Promise<NormalizedSendResult>;
  normalizeError(rawError: unknown): NormalizedChannelError;
}
