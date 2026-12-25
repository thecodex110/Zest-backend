"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Message } from "@/types";
import { useTranslations } from "next-intl";

interface ReplyQuoteProps {
  /** Sender label of the quoted message: "You" for our own messages,
   *  contact name for customer-sent messages. Caller resolves this — the
   *  quote component doesn't see the parent Message. */
  authorLabel: string;
  /** Compact text preview. Falls back to a placeholder for media types. */
  preview: string;
  /** Present → renders the composer-chip variant with an X button. Absent →
   *  renders the embedded-in-bubble variant. */
  onDismiss?: () => void;
  /** Kept for backwards compatibility with callers; outbound bubbles now use
   *  accent-soft surfaces where standard foreground/primary tokens already pass contrast. */
  onPrimary?: boolean;
  /** Optional click handler to jump to the original quoted message in the thread. */
  onClick?: () => void;
}

export function ReplyQuote({
  authorLabel,
  preview,
  onDismiss,
  onPrimary = false,
  onClick,
}: ReplyQuoteProps) {
  const t = useTranslations("Inbox.replyQuote");
  const isChip = !!onDismiss;
  const containerClass = cn(
    "flex items-start gap-2 rounded-[6px] border-l-2 border-primary px-2.5 py-1.5 text-left",
    onPrimary && "border-primary",
    isChip ? "bg-surface-muted" : "mb-1.5 bg-surface/75",
  );

  const body = (
    <span className="block min-w-0 flex-1 overflow-hidden">
      <span className="block truncate text-[11px] font-medium text-primary">
        {authorLabel}
      </span>
      {/* Wrap the preview instead of truncating to a single line.
       *  `truncate` (white-space: nowrap) forced the quote onto one
       *  impossibly-wide line and — because the parent flex chain
       *  lacked `min-w-0` at every step — pushed the entire inbox
       *  layout wider, shoving the contact sidebar off-screen.
       *  `break-words` also wraps long URLs that have no whitespace
       *  to break on. Issue #165. */}
      <span className="block whitespace-pre-wrap break-words text-xs text-text-secondary">
        {preview}
      </span>
    </span>
  );

  if (onClick && !onDismiss) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          containerClass,
          "w-full cursor-pointer transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        {body}
      </button>
    );
  }

  return (
    <div className={containerClass}>
      {body}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("cancelReply")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-secondary transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

/** Build the one-line preview text shown inside a reply quote. */
export function buildReplyPreview(message: Message, t: ReturnType<typeof useTranslations>): string {
  if (message.content_text) return message.content_text;
  switch (message.content_type) {
    case "image":
      return t("photo");
    case "video":
      return t("video");
    case "audio":
      return t("audio");
    case "document":
      return t("document");
    case "location":
      return t("location");
    case "template":
      return t("template");
    default:
      return t("message");
  }
}
