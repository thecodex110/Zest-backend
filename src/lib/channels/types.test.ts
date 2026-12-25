import { describe, expect, expectTypeOf, it } from "vitest";
import type { ContentType, MessageStatus } from "@/types";
import type {
  ChannelAdapter,
  ChannelType,
  NormalizedInboundMessage,
  NormalizedOutboundRequest,
} from "./types";

describe("channel adapter boundary types", () => {
  it("aligns normalized message types with core CRM ContentType and MessageStatus", () => {
    expectTypeOf<ChannelType>().toEqualTypeOf<"whatsapp">();
    expectTypeOf<NormalizedInboundMessage["contentType"]>().toEqualTypeOf<ContentType>();
    expectTypeOf<NormalizedOutboundRequest["contentType"]>().toEqualTypeOf<
      Exclude<ContentType, "location">
    >();
    expectTypeOf<ReturnType<ChannelAdapter["sendMessage"]>>().resolves.toMatchTypeOf<{
      externalMessageId: string;
      status: Extract<MessageStatus, "sent" | "failed">;
    }>();
  });

  it("supports a minimal stub implementation without WhatsApp schema coupling", async () => {
    const adapter: ChannelAdapter = {
      channel: "whatsapp",
      parseInbound: () => [
        {
          channel: "whatsapp",
          channelAccountId: "pn-1",
          externalMessageId: "wamid.1",
          externalSenderId: "+919999999999",
          senderType: "customer",
          contentType: "text",
          text: "Hello",
          mediaUrl: null,
          mediaMimeType: null,
          interactiveReplyId: null,
          receivedAt: "2026-12-24T00:00:00.000Z",
          channelMetadata: {},
        },
      ],
      sendMessage: async () => ({
        externalMessageId: "wamid.2",
        status: "sent",
      }),
      normalizeError: () => ({
        code: 131047,
        title: "Re-engagement window closed",
        details: null,
        retryable: false,
      }),
    };

    expect(adapter.parseInbound({})).toHaveLength(1);
    await expect(
      adapter.sendMessage("acc-1", {
        channel: "whatsapp",
        channelAccountId: "pn-1",
        recipientId: "+919999999999",
        contentType: "text",
        text: "Hi",
      }),
    ).resolves.toMatchObject({ status: "sent" });
    expect(adapter.normalizeError({}).retryable).toBe(false);
  });
});
