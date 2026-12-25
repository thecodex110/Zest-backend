"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function McpSetupCard({ planAllowed: initialAllowed }: { planAllowed?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [planAllowed, setPlanAllowed] = useState(initialAllowed ?? false);

  useEffect(() => {
    if (typeof initialAllowed === "boolean") return;
    let cancelled = false;
    fetch("/api/billing/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.plan) {
          setPlanAllowed(Boolean(data.plan.mcp));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialAllowed]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-zest-domain.com";

  const snippet = JSON.stringify(
    {
      mcpServers: {
        zest: {
          command: "npx",
          args: ["-y", "wacrm-mcp"],
          env: {
            ZEST_BASE_URL: origin,
            ZEST_API_KEY: "wacrm_live_your_key_here",
            ZEST_ENABLE_WRITES: "false",
          },
        },
      },
    },
    null,
    2,
  );

  function handleCopy() {
    void navigator.clipboard.writeText(snippet).then(() => {
      setCopied(true);
      toast.success("MCP JSON config copied!");
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Terminal className="size-4 text-primary" aria-hidden="true" />
          <span>MCP Server Setup (Claude / Cursor / AI Agents)</span>
        </p>
        <Badge variant={planAllowed ? "default" : "outline"}>
          {planAllowed ? "Included" : "Business / Agency plan"}
        </Badge>
      </div>
      <p className="text-xs text-text-secondary">
        Connect external AI agents to Zest safely using scoped API keys. Package name{" "}
        <code>wacrm-mcp</code>, key prefix <code>wacrm_live_</code>, and legacy{" "}
        <code>WACRM_*</code> env vars remain supported.
      </p>
      <pre className="overflow-x-auto rounded-lg bg-surface-muted p-3 text-[11px] text-foreground">
        {snippet}
      </pre>
      <Button variant="outline" size="sm" onClick={handleCopy} disabled={!planAllowed} className="gap-1.5">
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        <span>{planAllowed ? "Copy MCP JSON Config" : "Upgrade to Business for MCP"}</span>
      </Button>
    </div>
  );
}
