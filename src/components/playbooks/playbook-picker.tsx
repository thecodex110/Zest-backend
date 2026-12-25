"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Layers, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PLAYBOOK_DEFINITIONS, type PlaybookSlug } from "@/lib/playbooks/definitions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface InstallRow {
  id: string;
  playbook_slug: string;
  installed_at: string;
}

export function PlaybookPicker() {
  const { accountId, accountRole } = useAuth();
  const isAdmin = accountRole === "owner" || accountRole === "admin";
  const [installs, setInstalls] = useState<InstallRow[]>([]);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [previewSlug, setPreviewSlug] = useState<PlaybookSlug | null>(null);

  const loadInstalls = useCallback(async () => {
    if (!accountId) return;
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("playbook_installs")
        .select("id, playbook_slug, installed_at")
        .eq("account_id", accountId);
      setInstalls((data ?? []) as InstallRow[]);
    } catch {
      // Table pending migration 074; fail softly.
    }
  }, [accountId]);

  useEffect(() => {
    void loadInstalls();
  }, [loadInstalls]);

  async function handleInstall(slug: PlaybookSlug) {
    setBusySlug(slug);
    try {
      const res = await fetch("/api/playbooks/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbookSlug: slug }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Failed to install playbook");
        return;
      }
      if (data.status === "already_installed") {
        toast.info("This playbook is already installed.");
      } else if (data.warning) {
        toast.warning(data.warning);
      } else {
        toast.success("Playbook installed (Flow saved safely as Draft).");
      }
      await loadInstalls();
    } finally {
      setBusySlug(null);
    }
  }

  async function handleRollback(installId: string, slug: string) {
    setBusySlug(slug);
    try {
      const res = await fetch(`/api/playbooks/${encodeURIComponent(installId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Rollback blocked");
        return;
      }
      toast.success("Playbook rolled back cleanly.");
      await loadInstalls();
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {PLAYBOOK_DEFINITIONS.map((pb) => {
        const installed = installs.find((i) => i.playbook_slug === pb.slug);
        const isPreview = previewSlug === pb.slug;
        const busy = busySlug === pb.slug;

        return (
          <div
            key={pb.slug}
            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant={installed ? "default" : "outline"} className="mb-1.5">
                    {installed ? "Installed" : pb.vertical}
                  </Badge>
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {pb.name}
                  </h3>
                </div>
                {installed ? (
                  <CheckCircle2 className="size-5 shrink-0 text-status-good" aria-hidden="true" />
                ) : (
                  <Layers className="size-5 shrink-0 text-primary" aria-hidden="true" />
                )}
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">{pb.summary}</p>
              <ul className="space-y-1 text-[11px] text-text-secondary">
                <li>• {pb.stages.length}-stage pipeline ({pb.pipelineName})</li>
                <li>• {pb.tags.length} tags ({pb.tags.map((t) => t.name).slice(0, 4).join(", ")})</li>
                <li>• {pb.quickReplies.length} single-bubble Quick Replies</li>
                <li>• 1 Draft Flow (never auto-sends live)</li>
              </ul>

              {isPreview && (
                <div className="rounded-lg border border-border bg-surface-muted/60 p-3 text-[11px] space-y-1.5">
                  <p className="font-semibold text-foreground">Pipeline Stages</p>
                  <p className="text-text-secondary">
                    {pb.stages.map((s) => s.name).join(" → ")}
                  </p>
                  <p className="font-semibold text-foreground pt-1">Sample Quick Reply</p>
                  <p className="italic text-text-secondary">&ldquo;{pb.quickReplies[0].contentText}&rdquo;</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewSlug(isPreview ? null : pb.slug)}
              >
                {isPreview ? "Hide Preview" : "Preview"}
              </Button>

              {installed ? (
                isAdmin ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleRollback(installed.id, pb.slug)}
                    className="gap-1.5 border-danger/30 text-danger hover:bg-danger/10"
                  >
                    {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                    <span>Rollback</span>
                  </Button>
                ) : null
              ) : isAdmin ? (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleInstall(pb.slug)}
                  className="gap-1.5"
                >
                  {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                  <span>1-Click Install</span>
                </Button>
              ) : (
                <span className="self-center text-[11px] text-text-tertiary">Admin required</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
