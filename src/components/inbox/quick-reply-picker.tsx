"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageSquare, Search, X, Zap } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/dashboard/skeleton";
import { cn } from "@/lib/utils";
import type { QuickReply } from "@/types";
import { interactivePayloadPreviewText } from "@/lib/whatsapp/interactive";

interface QuickReplyPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (qr: QuickReply) => void;
}

/**
 * Lists the account's saved quick replies for insertion into the
 * composer. Text snippets fill the textarea; interactive snippets open
 * the builder pre-filled (handled by the caller's `onPick`).
 */
export function QuickReplyPicker({
  open,
  onOpenChange,
  onPick,
}: QuickReplyPickerProps) {
  const t = useTranslations("Inbox.composer");
  const [items, setItems] = useState<QuickReply[]>([]);
  const [fetchedOnce, setFetchedOnce] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/quick-replies", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setItems((data.quick_replies as QuickReply[]) ?? []);
        }
      } finally {
        if (!cancelled) setFetchedOnce(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const loading = open && !fetchedOnce;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((qr) => {
      const preview =
        qr.kind === "interactive" && qr.interactive_payload
          ? interactivePayloadPreviewText(qr.interactive_payload)
          : (qr.content_text ?? "");
      return (
        qr.title.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [items, search]);

  const clampedIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : -1;

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSearch("");
      setActiveIndex(0);
    }
    onOpenChange(next);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter" && clampedIndex >= 0) {
      e.preventDefault();
      const chosen = filtered[clampedIndex];
      if (chosen) {
        handleOpenChange(false);
        onPick(chosen);
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onKeyDown={handleKeyDown}
        className="rounded-[14px] border-border bg-surface shadow-soft-2 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{t("quickReplies")}</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-tertiary"
            strokeWidth={1.5}
          />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={t("searchQuickReplies")}
            aria-label={t("searchQuickReplies")}
            autoFocus
            className="pl-9 pr-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveIndex(0);
              }}
              aria-label={t("searchQuickReplies")}
              className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-text-tertiary hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div className="max-h-[55vh] overflow-y-auto">
          {loading ? (
            <div className="flex flex-col gap-1.5 py-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 rounded-[6px] border border-border p-2.5"
                >
                  <Skeleton className="mt-0.5 h-4 w-4 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-text-secondary">
              {t("quickRepliesEmpty")}
            </p>
          ) : (
            <ul role="listbox" className="flex flex-col gap-1">
              {filtered.map((qr, i) => {
                const active = i === clampedIndex;
                return (
                  <li key={qr.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(i)}
                      onClick={() => {
                        handleOpenChange(false);
                        onPick(qr);
                      }}
                      className={cn(
                        "flex min-h-[44px] w-full items-start gap-2.5 rounded-[6px] border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/30 bg-primary-soft"
                          : "border-border bg-surface hover:bg-surface-muted",
                      )}
                    >
                      {qr.kind === "interactive" ? (
                        <Zap
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <MessageSquare
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            active ? "text-primary" : "text-text-secondary",
                          )}
                          strokeWidth={1.5}
                        />
                      )}
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block truncate text-sm font-medium",
                            active ? "text-primary" : "text-foreground",
                          )}
                        >
                          {qr.title}
                        </span>
                        <span className="block truncate text-xs text-text-secondary">
                          {qr.kind === "interactive" && qr.interactive_payload
                            ? interactivePayloadPreviewText(
                                qr.interactive_payload,
                              )
                            : qr.content_text}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
