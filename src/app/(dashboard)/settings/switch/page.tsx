"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SWITCH_PRESETS, type SwitchPlatform } from "@/lib/switch/presets";
import { analyzeUtilityTemplateRisk } from "@/lib/whatsapp/template-category-guard";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";

interface SyncedTemplateWarning {
  name: string;
  status: string;
  category: string;
  warning: string | null;
}

export default function ZestSwitchPage() {
  const { accountId } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [platform, setPlatform] = useState<SwitchPlatform>("wati");
  const [duplicateRule, setDuplicateRule] = useState<"skip" | "merge_tags" | "update_empty">("skip");
  const [consentAttested, setConsentAttested] = useState(false);
  const [csvRows, setCsvRows] = useState<Array<{ phone: string; name?: string; email?: string; company?: string }>>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{
    totalRows: number;
    importedRows: number;
    skippedDupes: number;
    failedRows: number;
    failedCsv: string | null;
  } | null>(null);
  const [syncingTemplates, setSyncingTemplates] = useState(false);
  const [templateWarnings, setTemplateWarnings] = useState<SyncedTemplateWarning[]>([]);

  const preset = SWITCH_PRESETS.find((p) => p.id === platform) ?? SWITCH_PRESETS[0];

  async function handleFileUpload(file: File) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      toast.error("CSV must include a header row and at least one contact row.");
      return;
    }
    const headers = lines[0].split(",").map((h) => h.replace(/^"|"$/g, "").trim());
    const findIdx = (candidates: readonly string[]) =>
      headers.findIndex((h) => candidates.some((c) => c.toLowerCase() === h.toLowerCase()));

    const pIdx = findIdx(preset.columnMap.phone);
    const nIdx = findIdx(preset.columnMap.name);
    const eIdx = findIdx(preset.columnMap.email);
    const cIdx = findIdx(preset.columnMap.company);

    if (pIdx === -1) {
      toast.error(`Could not find a phone column (${preset.columnMap.phone.join(", ")}).`);
      return;
    }

    const parsed = lines.slice(1, 5001).map((line) => {
      const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      return {
        phone: cols[pIdx] ?? "",
        name: nIdx >= 0 ? cols[nIdx] : undefined,
        email: eIdx >= 0 ? cols[eIdx] : undefined,
        company: cIdx >= 0 ? cols[cIdx] : undefined,
      };
    });
    setCsvRows(parsed);
    setStep(3);
  }

  async function handleRunImport() {
    if (!consentAttested) {
      toast.error("Please attest DPDP Rules 2025 opt-in consent first.");
      return;
    }
    setRunning(true);
    try {
      const res = await fetch("/api/switch/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePlatform: platform,
          duplicateRule,
          consentAttested,
          rows: csvRows,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Import failed");
        return;
      }
      setResult(data);
      setStep(4);
      toast.success(`Imported ${data.importedRows} contacts!`);
    } finally {
      setRunning(false);
    }
  }

  async function handleReconcileTemplates() {
    setSyncingTemplates(true);
    try {
      const res = await fetch("/api/whatsapp/templates/sync", { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error ?? "Template sync failed");
        return;
      }
      if (accountId) {
        const supabase = createClient();
        const { data } = await supabase
          .from("message_templates")
          .select("name, status, category, body_text, header_content")
          .eq("account_id", accountId);
        const rows = (data ?? []).map((t) => {
          const risk = analyzeUtilityTemplateRisk(
            String(t.category ?? ""),
            String(t.body_text ?? ""),
            t.header_content as string | null,
          );
          return {
            name: String(t.name),
            status: String(t.status ?? "DRAFT"),
            category: String(t.category),
            warning: risk.warning,
          };
        });
        setTemplateWarnings(rows);
      }
      toast.success("Meta templates reconciled & checked for reclassification risks.");
    } finally {
      setSyncingTemplates(false);
    }
  }

  function downloadFailedCsv() {
    if (!result?.failedCsv) return;
    const blob = new Blob([result.failedCsv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zest-switch-failed-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <div className="space-y-2 border-b border-border pb-5">
        <Badge variant="default">Zest Switch Migration Hub</Badge>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Switch from WATI, Interakt, AiSensy, or WhatsApp App
        </h1>
        <p className="text-sm text-text-secondary">
          4-step migration with honest preflight disclosures, E.164 normalization, DPDP opt-in
          attestation, and Meta template category validation.
        </p>
      </div>

      {/* Stepper */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { n: 1, label: "1. Source & Checklist" },
          { n: 2, label: "2. Upload CSV" },
          { n: 3, label: "3. Map & Consent" },
          { n: 4, label: "4. Results" },
        ].map((s) => (
          <Badge key={s.n} variant={step === s.n ? "default" : "outline"}>
            {s.label}
          </Badge>
        ))}
      </div>

      {step === 1 && (
        <div className="rounded-2xl border border-border bg-surface p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {SWITCH_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatform(p.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${
                  platform === p.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-text-secondary hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-text-secondary">{preset.description}</p>
          <ul className="space-y-2 rounded-xl border border-warning/35 bg-warning/10 p-4 text-xs text-foreground">
            {preset.preflightChecklist.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Button onClick={() => setStep(2)}>Continue to CSV Upload</Button>
        </div>
      )}

      {step === 2 && (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center space-y-4">
          <Upload className="mx-auto size-8 text-primary" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            Upload your {preset.label} contact export CSV (up to 5,000 rows per run)
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileUpload(f);
            }}
            className="mx-auto block text-xs"
          />
          <Button variant="outline" size="sm" onClick={() => setStep(1)}>
            Back
          </Button>
        </div>
      )}

      {step === 3 && (
        <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <p className="text-sm font-semibold text-foreground">
            Dry-Run Preview: {csvRows.length} rows ready from {preset.label}
          </p>
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-foreground">Duplicate phone handling</p>
            <div className="flex flex-wrap gap-2">
              {(["skip", "merge_tags", "update_empty"] as const).map((rule) => (
                <button
                  key={rule}
                  type="button"
                  onClick={() => setDuplicateRule(rule)}
                  className={`rounded-lg border px-3 py-1.5 font-medium ${
                    duplicateRule === rule ? "border-primary bg-primary-soft text-primary" : "border-border"
                  }`}
                >
                  {rule}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={consentAttested}
              onChange={(e) => setConsentAttested(e.target.checked)}
              className="mt-0.5 size-4 accent-[var(--primary)]"
            />
            <span>
              <strong>Mandatory DPDP Rules 2025 Attestation:</strong> I confirm these contacts have
              given verifiable opt-in consent to receive WhatsApp communications from our business.
            </span>
          </label>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button onClick={() => void handleRunImport()} disabled={running || !consentAttested}>
              {running ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Execute 500-Row Chunked Import</span>
            </Button>
          </div>
        </div>
      )}

      {step === 4 && result && (
        <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckCircle2 className="size-4 text-status-good" />
            <span>Migration Complete</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-text-secondary">Imported</p>
              <p className="text-xl font-semibold tabular-nums">{result.importedRows}</p>
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-text-secondary">Skipped duplicates</p>
              <p className="text-xl font-semibold tabular-nums">{result.skippedDupes}</p>
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-text-secondary">Failed rows</p>
              <p className="text-xl font-semibold tabular-nums text-danger">{result.failedRows}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {result.failedCsv ? (
              <Button variant="outline" size="sm" onClick={downloadFailedCsv} className="gap-1.5">
                <Download className="size-3.5" />
                <span>Download Failed Rows CSV</span>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setStep(1)}>
              Run Another Migration
            </Button>
          </div>
        </div>
      )}

      {/* Template Parity & Category Guard */}
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Meta Template Parity &amp; 7.5x Reclassification Guard
            </h2>
            <p className="text-xs text-text-secondary">
              Sync templates from Meta and scan UTILITY templates for promotional wording.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={syncingTemplates}
            onClick={() => void handleReconcileTemplates()}
            className="gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${syncingTemplates ? "animate-spin" : ""}`} />
            <span>Reconcile Meta Templates</span>
          </Button>
        </div>

        {templateWarnings.length > 0 && (
          <ul className="divide-y divide-border text-xs">
            {templateWarnings.map((tw) => (
              <li key={tw.name} className="py-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-foreground">{tw.name}</span>
                  <Badge variant="outline">
                    {tw.category} · {tw.status}
                  </Badge>
                </div>
                {tw.warning ? (
                  <p className="text-warning">{tw.warning}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
