"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DeadLetterRow {
  id: string;
  event_type: string;
  phone_number_id: string | null;
  status: string;
  attempts: number;
  last_error: string | null;
  received_at: string;
}

export function WebhookHealthCard() {
  const [events, setEvents] = useState<DeadLetterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/whatsapp/webhook/dead-letters", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setEvents(Array.isArray(data.events) ? data.events : []);
      }
    } catch {
      // Fail quietly if queue migration isn't pushed yet.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRetry(id: string) {
    setRetryingId(id);
    try {
      const res = await fetch(`/api/whatsapp/webhook/dead-letters/${encodeURIComponent(id)}/retry`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Failed to retry event");
        return;
      }
      toast.success("Event queued for retry");
      await load();
    } finally {
      setRetryingId(null);
    }
  }

  const deadLetters = events.filter((e) => e.status === "dead_letter");

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {deadLetters.length > 0 ? (
            <AlertCircle className="size-4 text-danger" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4 text-status-good" aria-hidden="true" />
          )}
          <p className="text-sm font-semibold text-foreground">
            Webhook Health &amp; Dead-Letter Queue
          </p>
          <Badge variant="outline" className="tabular-nums">
            {deadLetters.length} failed
          </Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {deadLetters.length === 0 ? (
        <p className="text-xs text-text-secondary">
          No failed webhook deliveries in your account queue.
        </p>
      ) : (
        <ul className="divide-y divide-border text-xs">
          {deadLetters.map((evt) => (
            <li key={evt.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-mono font-medium text-foreground">
                  {evt.event_type} · {evt.attempts} attempts
                </p>
                {evt.last_error ? (
                  <p className="truncate text-danger">{evt.last_error}</p>
                ) : null}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={retryingId === evt.id}
                onClick={() => void handleRetry(evt.id)}
              >
                {retryingId === evt.id ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <RotateCcw className="size-3" />
                )}
                <span>Retry</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
