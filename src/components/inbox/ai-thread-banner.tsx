"use client";

import { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, Hand, Undo2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAuth } from "@/hooks/use-auth";
import { fetchAiAccountStatus } from "@/lib/ai/account-status-cache";
import { TRANSITION, useReducedMotion } from "@/lib/motion";
import { Button } from "@/components/ui/button";

interface AiThreadBannerProps {
  conversationId: string;
  disabled: boolean;
  handoffSummary?: string | null;
  assignedAgentId?: string | null;
  currentUserId?: string | null;
  onChange?: (patch: {
    ai_autoreply_disabled: boolean;
    assigned_agent_id?: string | null;
  }) => void;
}

/**
 * Calm AI auto-reply status strip above the composer with "Take over" / "Resume AI".
 */
export function AiThreadBanner({
  conversationId,
  disabled,
  handoffSummary,
  assignedAgentId,
  currentUserId,
  onChange,
}: AiThreadBannerProps) {
  const t = useTranslations("Inbox.aiBanner");
  const reducedMotion = useReducedMotion();
  const { accountId } = useAuth();
  const [autoReplyOn, setAutoReplyOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(disabled);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setPaused(disabled));
    return () => window.cancelAnimationFrame(id);
  }, [conversationId, disabled]);

  useEffect(() => {
    if (!accountId) return;
    let alive = true;
    fetchAiAccountStatus(accountId).then(
      (s) => alive && setAutoReplyOn(s.autoReplyOn),
    );
    return () => {
      alive = false;
    };
  }, [accountId]);

  const toggle = useCallback(
    async (nextPaused: boolean) => {
      setBusy(true);
      try {
        const res = await fetch(`/api/ai/autoreply/${conversationId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paused: nextPaused, assign_to_me: nextPaused }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          toast.error(j?.error ?? t("updateError"));
          return;
        }
        setPaused(nextPaused);
        onChange?.({
          ai_autoreply_disabled: nextPaused,
          ...(nextPaused
            ? currentUserId
              ? { assigned_agent_id: currentUserId }
              : {}
            : { assigned_agent_id: null }),
        });
        toast.success(nextPaused ? t("tookOver") : t("resumed"));
      } catch {
        toast.error(t("networkError"));
      } finally {
        setBusy(false);
      }
    },
    [conversationId, currentUserId, onChange, t],
  );

  const showPaused = Boolean(autoReplyOn) && paused;
  const showActive = Boolean(autoReplyOn) && !paused && !assignedAgentId;

  return (
    <AnimatePresence initial={false}>
      {showPaused ? (
        <Banner key="paused" tone="muted" reducedMotion={reducedMotion}>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{t("pausedTitle")}</p>
            {handoffSummary && (
              <p
                className="truncate text-text-secondary"
                title={handoffSummary}
              >
                {handoffSummary}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => toggle(false)}
            disabled={busy}
            className="h-7 shrink-0 gap-1.5 text-xs"
          >
            {busy ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Undo2 className="size-3" strokeWidth={1.5} />
            )}
            {t("resume")}
          </Button>
        </Banner>
      ) : showActive ? (
        <Banner key="active" tone="primary" reducedMotion={reducedMotion}>
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Sparkles
              className="size-3.5 shrink-0 text-primary"
              strokeWidth={1.5}
            />
            <span className="truncate font-medium text-foreground">
              {t("activeText")}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => toggle(true)}
            disabled={busy}
            className="h-7 shrink-0 gap-1.5 text-xs"
          >
            {busy ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Hand className="size-3" strokeWidth={1.5} />
            )}
            {t("takeOver")}
          </Button>
        </Banner>
      ) : null}
    </AnimatePresence>
  );
}

function Banner({
  tone,
  reducedMotion,
  children,
}: {
  tone: "primary" | "muted";
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={TRANSITION.fast}
      className={cn(
        "flex items-center gap-3 border-t px-3 py-2 text-xs sm:px-4",
        tone === "primary"
          ? "border-primary/20 bg-primary-soft/60"
          : "border-border bg-surface-muted/70",
      )}
    >
      {children}
    </motion.div>
  );
}
