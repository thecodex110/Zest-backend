"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { MessageTemplate } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ChevronRight,
  LayoutTemplate,
  Search,
  X,
} from "lucide-react";
import { Skeleton } from "@/components/dashboard/skeleton";
import { cn } from "@/lib/utils";
import {
  extractTemplateVariables,
  extractVariableIndices,
} from "@/lib/whatsapp/template-validators";
import { useTranslations } from "next-intl";

export interface TemplateSendValues {
  body: string[];
  headerText?: string;
  buttonParams?: Record<number, string>;
}

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: MessageTemplate, values: TemplateSendValues) => void;
}

function renderHighlightedBody(body: string, params: string[]) {
  const keys = extractTemplateVariables(body);
  const parts = body.split(/(\{\{[A-Za-z0-9_]+\}\})/g);
  return parts.map((part, idx) => {
    const match = /^\{\{([A-Za-z0-9_]+)\}\}$/.exec(part);
    if (!match) return <span key={idx}>{part}</span>;
    const key = match[1];
    const value = params[keys.indexOf(key)];
    const display = value && value.trim().length > 0 ? value : part;
    return (
      <span
        key={idx}
        className="inline-block rounded-[4px] bg-primary-soft px-1 font-medium text-primary"
      >
        {display}
      </span>
    );
  });
}

interface UrlButtonSlot {
  index: number;
  text: string;
  url: string;
}

/**
 * Templates may need values for: body variables, a text-header
 * variable, and per-URL-button suffixes. Collect them all so the
 * send-message path doesn't 400 on missing parameters.
 */
function collectVariableSlots(template: MessageTemplate): {
  bodyVars: string[];
  headerVar: string | null;
  urlButtonSlots: UrlButtonSlot[];
} {
  // Positional ({{1}}) or named ({{customer_name}}) — see
  // extractTemplateVariables. Missing a named variable here means the
  // send goes out with no parameters and Meta rejects it (#132000).
  const bodyVars = extractTemplateVariables(template.body_text);
  const headerVar =
    template.header_type === "text" && template.header_content
      ? (extractTemplateVariables(template.header_content)[0] ?? null)
      : null;
  const urlButtonSlots: UrlButtonSlot[] = [];
  (template.buttons ?? []).forEach((b, i) => {
    if (b.type === "URL" && extractVariableIndices(b.url).length > 0) {
      urlButtonSlots.push({ index: i, text: b.text, url: b.url });
    }
  });
  return { bodyVars, headerVar, urlButtonSlots };
}

export function TemplatePicker({
  open,
  onOpenChange,
  onSelect,
}: TemplatePickerProps) {
  const t = useTranslations("Inbox.templatePicker");
  const tComposer = useTranslations("Inbox.composer");

  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [fetchedOnce, setFetchedOnce] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [selected, setSelected] = useState<MessageTemplate | null>(null);
  const [params, setParams] = useState<string[]>([]);
  const [headerText, setHeaderText] = useState<string>("");
  const [buttonParams, setButtonParams] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    void (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (!cancelled) {
          setTemplates([]);
          setFetchedOnce(true);
        }
        return;
      }

      // Scope by RLS (message_templates_select → is_account_member), NOT by
      // user_id. Templates are account-owned, so filtering on the caller's
      // user_id hid templates that a teammate created — leaving them unable
      // to send approved templates in a shared account.
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .eq("status", "APPROVED")
        .order("created_at", { ascending: false });

      if (cancelled) return;
      if (error) {
        console.error("Failed to fetch templates:", error);
        setTemplates([]);
      } else {
        setTemplates((data as MessageTemplate[]) ?? []);
      }
      setFetchedOnce(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  const loading = open && !fetchedOnce;

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.body_text.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q),
    );
  }, [templates, search]);

  const clampedIndex =
    filteredTemplates.length > 0
      ? Math.min(activeIndex, filteredTemplates.length - 1)
      : -1;

  function resetSelection() {
    setSelected(null);
    setParams([]);
    setHeaderText("");
    setButtonParams({});
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      resetSelection();
      setSearch("");
      setActiveIndex(0);
    }
    onOpenChange(next);
  }

  function handleListKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (selected || filteredTemplates.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredTemplates.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + filteredTemplates.length) % filteredTemplates.length,
      );
    } else if (e.key === "Enter" && clampedIndex >= 0) {
      e.preventDefault();
      const target = filteredTemplates[clampedIndex];
      if (target) pickTemplate(target);
    }
  }

  function pickTemplate(template: MessageTemplate) {
    const slots = collectVariableSlots(template);
    const noInputsNeeded =
      slots.bodyVars.length === 0 &&
      slots.headerVar === null &&
      slots.urlButtonSlots.length === 0;
    if (noInputsNeeded) {
      onSelect(template, { body: [] });
      handleOpenChange(false);
      return;
    }
    setSelected(template);
    setParams(new Array(slots.bodyVars.length).fill(""));
    setHeaderText("");
    setButtonParams({});
  }

  function confirm() {
    if (!selected) return;
    const values: TemplateSendValues = { body: params };
    if (headerText.trim()) values.headerText = headerText.trim();
    if (Object.keys(buttonParams).length > 0) {
      values.buttonParams = Object.fromEntries(
        Object.entries(buttonParams).map(([k, v]) => [Number(k), v.trim()]),
      );
    }
    onSelect(selected, values);
    handleOpenChange(false);
  }

  const slots = useMemo(
    () => (selected ? collectVariableSlots(selected) : null),
    [selected],
  );
  const canConfirm =
    !!selected &&
    !!slots &&
    slots.bodyVars.every((_, i) => (params[i] ?? "").trim().length > 0) &&
    (slots.headerVar === null || headerText.trim().length > 0) &&
    slots.urlButtonSlots.every(
      (s) => (buttonParams[s.index] ?? "").trim().length > 0,
    );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onKeyDown={handleListKeyDown}
        className="rounded-[14px] border-border bg-surface shadow-soft-2 sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <LayoutTemplate className="h-4 w-4 text-primary" strokeWidth={1.5} />
            {selected ? selected.name : t("sendTemplate")}
          </DialogTitle>
          <DialogDescription className="text-text-secondary">
            {selected
              ? t("fillPlaceholders")
              : t("pickTemplate")}
          </DialogDescription>
        </DialogHeader>

        {!selected ? (
          <div className="space-y-3">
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
                placeholder={tComposer("searchTemplates")}
                aria-label={tComposer("searchTemplates")}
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
                  aria-label={tComposer("searchTemplates")}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-text-tertiary hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="max-h-[52vh] space-y-2 overflow-y-auto">
              {loading ? (
                <div className="space-y-2 py-1">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="space-y-2 rounded-[10px] border border-border p-3"
                    >
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-4 w-16 rounded-full" />
                      </div>
                      <Skeleton className="h-3.5 w-4/5" />
                    </div>
                  ))}
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="rounded-[10px] border border-border bg-surface-muted/60 p-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {t("noApprovedTemplates")}
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {t("noApprovedTemplatesHint")}
                  </p>
                </div>
              ) : (
                <ul role="listbox" className="space-y-2">
                  {filteredTemplates.map((tpl, i) => {
                    const active = i === clampedIndex;
                    return (
                      <li key={tpl.id} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(i)}
                          onClick={() => pickTemplate(tpl)}
                          className={cn(
                            "min-h-[44px] w-full rounded-[10px] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "border-primary/35 bg-primary-soft"
                              : "border-border bg-surface hover:bg-surface-muted",
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p
                                  className={cn(
                                    "truncate text-sm font-medium",
                                    active ? "text-primary" : "text-foreground",
                                  )}
                                >
                                  {tpl.name}
                                </p>
                                <Badge className="border border-primary/30 bg-primary-soft text-[10px] text-primary">
                                  {tpl.category}
                                </Badge>
                                {tpl.language && (
                                  <span className="text-[10px] uppercase text-text-tertiary">
                                    {tpl.language}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                                {renderHighlightedBody(tpl.body_text, [])}
                              </p>
                            </div>
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-text-tertiary"
                              strokeWidth={1.5}
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-[10px] border border-border bg-surface-muted p-3">
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-text-tertiary">
                {t("preview")}
              </p>
              <div className="rounded-[10px] border border-primary/20 bg-primary-soft/60 p-3">
                {selected.header_type === "text" && selected.header_content && (
                  <p className="mb-1 text-xs font-semibold text-foreground">
                    {renderHighlightedBody(
                      selected.header_content,
                      headerText ? [headerText] : [],
                    )}
                  </p>
                )}
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {renderHighlightedBody(selected.body_text, params)}
                </p>
                {selected.footer_text && (
                  <p className="mt-2 text-xs text-text-secondary">
                    {selected.footer_text}
                  </p>
                )}
              </div>
            </div>
            {slots?.headerVar && (
              <div className="space-y-1">
                <Label className="text-xs text-foreground">
                  {t("headerVarLabel", { var: `{{${slots.headerVar}}}` })}
                </Label>
                <Input
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder={t("headerValuePlaceholder")}
                />
              </div>
            )}
            {slots?.bodyVars.map((v, i) => (
              <div key={v} className="space-y-1">
                <Label className="text-xs text-foreground">
                  {t("bodyVarLabel", { var: `{{${v}}}` })}
                </Label>
                <Input
                  value={params[i] ?? ""}
                  onChange={(e) => {
                    const next = [...params];
                    next[i] = e.target.value;
                    setParams(next);
                  }}
                  placeholder={t("bodyValuePlaceholder", { val: `{{${v}}}` })}
                />
              </div>
            ))}
            {slots?.urlButtonSlots.map((slot) => (
              <div key={slot.index} className="space-y-1">
                <Label className="text-xs text-foreground">
                  {t("urlButtonVarLabel", { text: slot.text, var: "{{1}}" })}
                </Label>
                <Input
                  value={buttonParams[slot.index] ?? ""}
                  onChange={(e) =>
                    setButtonParams((prev) => ({
                      ...prev,
                      [slot.index]: e.target.value,
                    }))
                  }
                  placeholder={t("urlSuffixValuePlaceholder")}
                />
                <p className="break-all text-[10px] text-text-secondary">
                  {t("finalUrl", {
                    url: slot.url.replace(
                      /\{\{1\}\}/g,
                      buttonParams[slot.index] || "{{1}}",
                    ),
                  })}
                </p>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="gap-2">
          {selected ? (
            <>
              <Button
                variant="outline"
                onClick={resetSelection}
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                {t("back")}
              </Button>
              <Button
                disabled={!canConfirm}
                onClick={confirm}
              >
                {t("send")}
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              {t("cancel")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
