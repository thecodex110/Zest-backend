'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import {
  dedupeByPhone,
  isUniqueViolation,
  normalizeKey,
} from '@/lib/contacts/dedupe';
import {
  parseContactCsv,
  type ParsedContactRow,
} from '@/lib/contacts/parse-contact-csv';
import {
  assignImportedContactTags,
  resolveImportTagIds,
  type ContactTagAssignment,
} from '@/lib/contacts/resolve-import-tags';
import {
  extractCsvMappingPreview,
  formatCsvByteSize,
  getCsvWizardStepMeta,
  type CsvHeaderPreviewItem,
  type CsvWizardStep,
} from '@/lib/contacts/contact-ui-helpers';
import { NumberTicker } from '@/components/ui/number-ticker';
import { TRANSITION, useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Tag,
  X,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

const DEFAULT_TAG_COLOR = '#3b82f6';
const PREVIEW_LIMIT = 5;

function truncateFilename(name: string, max = 48): string {
  if (name.length <= max) return name;
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
  const base = name.slice(0, name.length - ext.length);
  const keep = max - ext.length - 1;
  return `${base.slice(0, Math.max(keep, 12))}…${ext}`;
}

function PreviewCell({
  value,
  mono,
  maxWidth = 'max-w-[9rem]',
}: {
  value: string;
  mono?: boolean;
  maxWidth?: string;
}) {
  return (
    <span
      className={cn(
        'block truncate',
        maxWidth,
        mono && 'font-mono text-[11px]'
      )}
      title={value}
    >
      {value}
    </span>
  );
}

function ImportPreviewTags({
  tagNames,
  tagColorByKey,
}: {
  tagNames: string[];
  tagColorByKey: Map<string, string>;
}) {
  const t = useTranslations('Contacts.importModal');

  if (tagNames.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="flex min-w-[4.5rem] flex-wrap gap-1">
      {tagNames.map((name) => {
        const color =
          tagColorByKey.get(name.trim().toLowerCase()) ?? DEFAULT_TAG_COLOR;
        const isKnown = tagColorByKey.has(name.trim().toLowerCase());
        return (
          <span
            key={name}
            className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[10px] leading-none font-medium"
            style={{
              backgroundColor: `${color}18`,
              color,
              border: `1px solid ${color}${isKnown ? '55' : '30'}`,
            }}
            title={isKnown ? name : t('willBeCreated', { name })}
          >
            <span
              className="size-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="truncate">{name}</span>
          </span>
        );
      })}
    </div>
  );
}

interface ImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function ImportModal({
  open,
  onOpenChange,
  onImported,
}: ImportModalProps) {
  const t = useTranslations('Contacts.importModal');
  const reducedMotion = useReducedMotion();
  const supabase = createClient();
  const { accountId, canEditSettings } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<CsvWizardStep>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isDragActive, setIsDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedContactRow[]>([]);
  const [mappingPreview, setMappingPreview] = useState<CsvHeaderPreviewItem[]>([]);
  const [missingPhoneHeader, setMissingPhoneHeader] = useState(false);
  const [hasTagsColumn, setHasTagsColumn] = useState(false);
  const [hasCompanyColumn, setHasCompanyColumn] = useState(false);
  const [tagColorByKey, setTagColorByKey] = useState<Map<string, string>>(
    new Map()
  );
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ processed: 0, total: 0 });
  const [confirmAbortOpen, setConfirmAbortOpen] = useState(false);
  const [showFailedDetails, setShowFailedDetails] = useState(true);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
    invalidPhone: number;
    failed: number;
    failedDetails: { phone: string; name?: string; reason: string }[];
    tagsAssigned: number;
  } | null>(null);

  function goToStep(next: CsvWizardStep) {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  }

  function reset() {
    setStep(0);
    setDirection(1);
    setIsDragActive(false);
    setFile(null);
    setParsedRows([]);
    setMappingPreview([]);
    setMissingPhoneHeader(false);
    setHasTagsColumn(false);
    setHasCompanyColumn(false);
    setTagColorByKey(new Map());
    setImportProgress({ processed: 0, total: 0 });
    setConfirmAbortOpen(false);
    setShowFailedDetails(true);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleOpenChange(next: boolean) {
    if (!next && importing) {
      setConfirmAbortOpen(true);
      return;
    }
    if (!next) reset();
    onOpenChange(next);
  }

  async function processFile(selected: File) {
    setFile(selected);
    setResult(null);
    setConfirmAbortOpen(false);

    const text = await selected.text();
    const {
      rows,
      hasPhoneColumn,
      hasTagsColumn: csvHasTags,
      hasCompanyColumn: csvHasCompany,
    } = parseContactCsv(text);

    setMappingPreview(extractCsvMappingPreview(text));
    setMissingPhoneHeader(!hasPhoneColumn);

    if (rows.length === 0) {
      toast.error(t('toastNoValidRows'));
      setParsedRows([]);
      setHasTagsColumn(false);
      setHasCompanyColumn(false);
      setTagColorByKey(new Map());
      return;
    }

    setParsedRows(rows);
    setHasTagsColumn(csvHasTags);
    setHasCompanyColumn(csvHasCompany);

    if (csvHasTags && accountId) {
      const { data: tags } = await supabase
        .from('tags')
        .select('name, color')
        .eq('account_id', accountId);

      const colors = new Map<string, string>();
      for (const tag of tags ?? []) {
        const key = tag.name.trim().toLowerCase();
        if (!colors.has(key)) colors.set(key, tag.color);
      }
      setTagColorByKey(colors);
    } else {
      setTagColorByKey(new Map());
    }

    setDirection(1);
    setStep(1);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    await processFile(selected);
  }

  async function handleImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error(t('notAuthenticated'));
      if (!accountId)
        throw new Error(t('notLinkedToAccount'));

      let imported = 0;
      let skipped = 0;
      let failed = 0;
      const failedDetails: { phone: string; name?: string; reason: string }[] =
        [];

      // 1) De-dupe within the file by normalized phone (keep first).
      //    Rows with no usable phone at all are counted separately —
      //    they never duplicated anything, so lumping them into
      //    `skipped` would misreport them as dupes (see dedupeByPhone).
      const {
        unique,
        duplicates: inFileDupes,
        invalid: invalidPhone,
      } = dedupeByPhone(parsedRows);
      skipped += inFileDupes;

      // 2) Skip numbers already in this account. One read of the
      //    generated `phone_normalized` column (migration 022) → Set.
      const { data: existingRows } = await supabase
        .from('contacts')
        .select('phone_normalized')
        .eq('account_id', accountId);
      const existing = new Set(
        (existingRows ?? [])
          .map(
            (r) => (r as { phone_normalized: string | null }).phone_normalized
          )
          .filter((p): p is string => !!p)
      );

      const toInsert = unique.filter((row) => {
        if (existing.has(normalizeKey(row.phone))) {
          skipped++;
          return false;
        }
        return true;
      });

      // 3) Resolve tag names → ids (admin+ may auto-create missing tags).
      //    Skip the round-trip when the import carries no tag names.
      const allTagNames = toInsert.flatMap((row) => row.tagNames);
      let tagIdByKey = new Map<string, string>();
      let skippedNames: string[] = [];
      if (allTagNames.length > 0) {
        ({ tagIdByKey, skippedNames } = await resolveImportTagIds(supabase, {
          accountId,
          userId: user.id,
          tagNames: allTagNames,
          canCreateTags: canEditSettings,
        }));
      }

      const tagAssignments: ContactTagAssignment[] = [];

      // 4) Batch insert the genuinely-new rows in chunks of 50. The DB
      //    unique index is the backstop: a 23505 (race, or a format
      //    that normalizes equal) counts as skipped, not failed.
      const chunkSize = 50;
      setImportProgress({ processed: 0, total: toInsert.length });

      for (let i = 0; i < toInsert.length; i += chunkSize) {
        const chunk = toInsert.slice(i, i + chunkSize);
        const rows = chunk.map((row) => ({
          user_id: user.id,
          account_id: accountId,
          phone: row.phone,
          name: row.name || null,
          email: row.email || null,
          company: row.company || null,
        }));

        const { data, error } = await supabase
          .from('contacts')
          .insert(rows)
          .select('id');

        if (error) {
          // Retry individually so one bad/duplicate row doesn't sink
          // the whole chunk.
          for (let j = 0; j < rows.length; j++) {
            const row = rows[j];
            const source = chunk[j];
            const { data: singleData, error: singleErr } = await supabase
              .from('contacts')
              .insert(row)
              .select('id')
              .single();

            if (!singleErr && singleData) {
              imported++;
              if (source.tagNames.length > 0) {
                tagAssignments.push({
                  contactId: singleData.id,
                  tagNames: source.tagNames,
                });
              }
            } else if (isUniqueViolation(singleErr)) {
              skipped++;
            } else {
              failed++;
              // Keep the actual DB error instead of discarding it —
              // "N contacts failed" with no reason attached left no
              // way to tell an RLS/constraint failure from a fluke,
              // let alone which contact it was.
              console.error(
                '[contacts import] insert failed for',
                row.phone,
                singleErr
              );
              failedDetails.push({
                phone: row.phone,
                name: row.name ?? undefined,
                reason:
                  (singleErr as { message?: string } | null)?.message ||
                  t('unknownReason'),
              });
            }
          }
        } else {
          const inserted = data ?? [];
          imported += inserted.length;
          // inserted[j] ↔ chunk[j] only holds because a single INSERT
          // preserves RETURNING order. If this path is ever split into
          // parallel inserts, zip by phone or returned id instead.
          for (let j = 0; j < inserted.length; j++) {
            const source = chunk[j];
            if (!source || source.tagNames.length === 0) continue;
            tagAssignments.push({
              contactId: inserted[j].id,
              tagNames: source.tagNames,
            });
          }
        }
        setImportProgress({
          processed: Math.min(i + chunk.length, toInsert.length),
          total: toInsert.length,
        });
      }

      // 5) Wire tags onto the contacts we just created. Failure here must
      //    not mask a successful contact import.
      let tagsAssigned = 0;
      try {
        tagsAssigned = await assignImportedContactTags(
          supabase,
          tagAssignments,
          tagIdByKey
        );
      } catch {
        toast.warning(t('toastTagsWarning'));
      }

      setResult({
        imported,
        skipped,
        invalidPhone,
        failed,
        failedDetails,
        tagsAssigned,
      });
      if (imported > 0) {
        toast.success(t('toastImported', { count: imported }));
        onImported();
      }
      if (tagsAssigned > 0) {
        toast.success(t('toastTagsAssigned', { count: tagsAssigned }));
      }
      if (skippedNames.length > 0) {
        const sample = skippedNames.slice(0, 3).join(', ');
        const more =
          skippedNames.length > 3 ? t('toastTagsSkippedMore', { count: skippedNames.length - 3 }) : '';
        toast.info(t('toastTagsSkipped', { sample, more }));
      }
      if (skipped > 0) {
        toast.info(t('toastSkipped', { count: skipped }));
      }
      if (invalidPhone > 0) {
        toast.warning(t('toastInvalidPhone', { count: invalidPhone }));
      }
      if (failed > 0) {
        toast.error(t('toastFailed', { count: failed }));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('toastError');
      toast.error(message);
    } finally {
      setImporting(false);
    }
  }

  const preview = parsedRows.slice(0, PREVIEW_LIMIT);
  // Tags: OR — show when the CSV declares a column or preview rows carry
  // values, so an all-empty tags column still renders for validation.
  const previewHasTags =
    hasTagsColumn || preview.some((row) => row.tagNames.length > 0);
  // Company: AND — hide unless the CSV declares it and preview has data,
  // avoiding an all-dash column that wastes horizontal space.
  const previewHasCompany =
    hasCompanyColumn && preview.some((row) => row.company?.trim());

  const tagStats = useMemo(() => {
    const names = new Set<string>();
    let rowsWithTags = 0;
    for (const row of parsedRows) {
      if (row.tagNames.length === 0) continue;
      rowsWithTags++;
      for (const name of row.tagNames) names.add(name.trim().toLowerCase());
    }
    return { unique: names.size, rowsWithTags };
  }, [parsedRows]);

  const preImportDedupe = useMemo(
    () => dedupeByPhone(parsedRows),
    [parsedRows],
  );
  const wizardMeta = getCsvWizardStepMeta(step);
  const stepLabels = [t('steps.upload'), t('steps.map'), t('steps.review')] as const;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[min(90vh,740px)] flex-col gap-0 overflow-hidden rounded-[14px] border-border bg-surface p-0 text-foreground shadow-soft-2 sm:max-w-2xl">
        <div className="shrink-0 space-y-4 border-b border-border px-6 pt-6 pb-4">
          <DialogHeader className="gap-1.5">
            <DialogTitle className="text-lg font-semibold text-foreground">
              {t('title')}
            </DialogTitle>
            <DialogDescription
              className="text-[13px] leading-relaxed text-text-secondary"
              dangerouslySetInnerHTML={{
                __html: t.markup('desc', {
                  phoneCode: (chunks) =>
                    `<code class="rounded bg-surface-muted px-1 py-0.5 text-[11px] text-foreground">${chunks}</code>`,
                  nameCode: (chunks) =>
                    `<code class="rounded bg-surface-muted px-1 py-0.5 text-[11px] text-foreground">${chunks}</code>`,
                  emailCode: (chunks) =>
                    `<code class="rounded bg-surface-muted px-1 py-0.5 text-[11px] text-foreground">${chunks}</code>`,
                  companyCode: (chunks) =>
                    `<code class="rounded bg-surface-muted px-1 py-0.5 text-[11px] text-foreground">${chunks}</code>`,
                  tagsCode: (chunks) =>
                    `<code class="rounded bg-surface-muted px-1 py-0.5 text-[11px] text-foreground">${chunks}</code>`,
                }),
              }}
            />
          </DialogHeader>

          {/* 3-Step Animated Stepper */}
          <div className="relative pt-1">
            <div className="absolute top-[15px] right-8 left-8 h-[2px] rounded-full bg-border">
              <motion.div
                className="h-full origin-left rounded-full bg-primary"
                initial={false}
                animate={{ scaleX: wizardMeta.progressScaleX }}
                transition={reducedMotion ? TRANSITION.instant : TRANSITION.base}
              />
            </div>
            <ol className="relative z-10 flex items-center justify-between">
              {stepLabels.map((label, idx) => {
                const st = wizardMeta.statuses[idx];
                const isCompleted = st === 'completed';
                const isCurrent = st === 'current';
                return (
                  <li key={label} className="flex flex-col items-center gap-1.5">
                    <span
                      className={cn(
                        'flex size-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors',
                        isCompleted
                          ? 'border-primary bg-primary text-primary-foreground'
                          : isCurrent
                            ? 'border-primary bg-surface text-primary shadow-soft-1'
                            : 'border-border bg-surface text-text-tertiary',
                      )}
                    >
                      {isCompleted ? (
                        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
                          <motion.path
                            d="M3.5 8.5L6.5 11.5L12.5 5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={reducedMotion ? false : { pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 0.2 }}
                          />
                        </svg>
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span
                      className={cn(
                        'text-[11px] font-medium',
                        isCurrent || isCompleted ? 'text-foreground' : 'text-text-tertiary',
                      )}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {confirmAbortOpen && importing && (
            <div
              role="alertdialog"
              className="mb-4 rounded-[10px] border border-warning/40 bg-warning/10 p-3.5"
            >
              <p className="text-sm font-semibold text-foreground">
                {t('cancelImportTitle')}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                {t('cancelImportDesc')}
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setConfirmAbortOpen(false)}
                >
                  {t('continueImport')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    setConfirmAbortOpen(false);
                    reset();
                    onOpenChange(false);
                  }}
                >
                  {t('discardImport')}
                </Button>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {step === 0 && (
              <motion.div
                key="csv-step-0"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 16 }}
                transition={TRANSITION.base}
                className="space-y-4"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragActive(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragActive(false);
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) void processFile(dropped);
                  }}
                  className={cn(
                    'group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed p-8 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isDragActive
                      ? 'border-primary bg-primary-soft/60'
                      : file
                        ? 'border-primary/40 bg-primary-soft/30'
                        : 'border-border bg-surface-muted/40 hover:border-primary/40 hover:bg-surface-muted/70',
                  )}
                >
                  <div className="flex size-10 items-center justify-center rounded-[10px] border border-border bg-surface shadow-soft-1">
                    <Upload className="size-5 text-primary" strokeWidth={1.5} />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {isDragActive ? t('dragActiveDropzone') : t('uploadDropzone')}
                  </p>
                  <p className="text-xs text-text-secondary">{t('uploadHint')}</p>
                </div>

                {file && (
                  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface-muted/60 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="size-4 shrink-0 text-primary" strokeWidth={1.5} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground" title={file.name}>
                          {truncateFilename(file.name)}
                        </p>
                        <p className="text-xs tabular-nums text-text-secondary">
                          {formatCsvByteSize(file.size)} · {t('rowsReady', { count: parsedRows.length })}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        reset();
                      }}
                      aria-label={t('removeFile')}
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </Button>
                  </div>
                )}

                {missingPhoneHeader && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[10px] border border-danger/35 bg-danger/10 p-3 text-xs text-danger"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
                    <span>{t('missingPhoneColumnError')}</span>
                  </div>
                )}
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="csv-step-1"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 16 }}
                transition={TRANSITION.base}
                className="space-y-4"
              >
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    {t('mappingHeading')}
                  </h4>
                  <p className="text-xs text-text-secondary">{t('mappingDesc')}</p>
                </div>

                {mappingPreview.length > 0 && (
                  <div className="overflow-hidden rounded-[10px] border border-border">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surface-muted/70 text-text-secondary">
                          <th scope="col" className="px-3 py-2 text-left font-medium">
                            {t('csvColumn')}
                          </th>
                          <th scope="col" className="px-3 py-2 text-left font-medium">
                            {t('mapsTo')}
                          </th>
                          <th scope="col" className="px-3 py-2 text-left font-medium">
                            {t('sampleValue')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {mappingPreview.map((col, idx) => (
                          <tr key={`${col.header}-${idx}`} className="bg-surface">
                            <td className="px-3 py-2 font-mono font-medium text-foreground">
                              {col.header}
                            </td>
                            <td className="px-3 py-2">
                              {col.matchedField ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                                  {t(`columns.${col.matchedField}`)} · {t('autoMatched')}
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-text-tertiary">
                                  {t('unmatchedColumn')}
                                </span>
                              )}
                            </td>
                            <td className="max-w-[12rem] truncate px-3 py-2 font-mono text-text-secondary">
                              {col.sample || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {preview.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold tracking-wider text-text-tertiary uppercase">
                        {t('preview', { count: preview.length })}
                      </p>
                      {tagStats.rowsWithTags > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-[6px] bg-surface-muted px-2 py-0.5 text-[11px] text-text-secondary">
                          <Tag className="size-3 text-primary" strokeWidth={1.5} />
                          {t('previewTags', { tags: tagStats.unique, contacts: tagStats.rowsWithTags })}
                        </span>
                      )}
                    </div>

                    <div className="overflow-hidden rounded-[10px] border border-border">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[32rem] text-xs">
                          <thead>
                            <tr className="border-b border-border bg-surface-muted/70 text-text-secondary">
                              <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t('columns.phone')}
                              </th>
                              <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t('columns.name')}
                              </th>
                              <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t('columns.email')}
                              </th>
                              {previewHasCompany && (
                                <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                  {t('columns.company')}
                                </th>
                              )}
                              {previewHasTags && (
                                <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                  {t('columns.tags')}
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {preview.map((row, i) => (
                              <tr key={i} className="bg-surface hover:bg-surface-muted/50">
                                <td className="px-3 py-2 whitespace-nowrap text-text-secondary">
                                  <PreviewCell value={row.phone} mono maxWidth="max-w-[7.5rem]" />
                                </td>
                                <td className="px-3 py-2 text-foreground">
                                  <PreviewCell value={row.name || '—'} maxWidth="max-w-[8.5rem]" />
                                </td>
                                <td className="px-3 py-2 text-text-secondary">
                                  <PreviewCell value={row.email || '—'} maxWidth="max-w-[10rem]" />
                                </td>
                                {previewHasCompany && (
                                  <td className="px-3 py-2 text-text-secondary">
                                    <PreviewCell value={row.company || '—'} maxWidth="max-w-[7rem]" />
                                  </td>
                                )}
                                {previewHasTags && (
                                  <td className="px-3 py-2 align-top">
                                    <ImportPreviewTags
                                      tagNames={row.tagNames}
                                      tagColorByKey={tagColorByKey}
                                    />
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {parsedRows.length > PREVIEW_LIMIT && (
                      <p className="text-center text-[11px] tabular-nums text-text-secondary">
                        {t('moreRows', { count: parsedRows.length - PREVIEW_LIMIT })}
                      </p>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="csv-step-2"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -direction * 16 }}
                transition={TRANSITION.base}
                className="space-y-4"
              >
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-[10px] border border-border bg-surface-muted/60 p-3">
                    <p className="text-[11px] font-medium text-text-secondary">
                      {t('summaryReady')}
                    </p>
                    <p className="mt-1 text-xl font-semibold text-primary tabular-nums">
                      <NumberTicker
                        value={result ? result.imported : preImportDedupe.unique.length}
                        fromZero
                        duration={0.5}
                      />
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-border bg-surface-muted/60 p-3">
                    <p className="text-[11px] font-medium text-text-secondary">
                      {t('summaryDuplicates')}
                    </p>
                    <p className="mt-1 text-xl font-semibold text-warning tabular-nums">
                      <NumberTicker
                        value={result ? result.skipped : preImportDedupe.duplicates}
                        fromZero
                        duration={0.5}
                      />
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-border bg-surface-muted/60 p-3">
                    <p className="text-[11px] font-medium text-text-secondary">
                      {t('summaryInvalid')}
                    </p>
                    <p className="mt-1 text-xl font-semibold text-danger tabular-nums">
                      <NumberTicker
                        value={result ? result.invalidPhone : preImportDedupe.invalid}
                        fromZero
                        duration={0.5}
                      />
                    </p>
                  </div>
                </div>

                {importing && (
                  <div className="space-y-1.5 rounded-[10px] border border-border bg-surface-muted/60 p-3">
                    <div className="flex items-center justify-between text-xs text-text-secondary">
                      <span>
                        {t('importingProgress', {
                          pct:
                            importProgress.total > 0
                              ? Math.round((importProgress.processed / importProgress.total) * 100)
                              : 0,
                        })}
                      </span>
                      <span className="tabular-nums font-medium text-foreground">
                        {importProgress.processed} / {importProgress.total}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-200"
                        style={{
                          width: `${
                            importProgress.total > 0
                              ? Math.min(100, (importProgress.processed / importProgress.total) * 100)
                              : 15
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {result && (
                  <div className="rounded-[10px] border border-border bg-surface-muted/50 p-4">
                    <p className="text-sm font-semibold text-foreground">{t('importComplete')}</p>
                    <div className="mt-3 flex flex-wrap gap-3 tabular-nums">
                      {result.imported > 0 && (
                        <div className="flex items-center gap-1.5 text-sm text-primary">
                          <CheckCircle className="size-4 shrink-0" strokeWidth={1.5} />
                          {t('resultImported', { count: result.imported })}
                        </div>
                      )}
                      {result.tagsAssigned > 0 && (
                        <div className="flex items-center gap-1.5 text-sm text-info">
                          <CheckCircle className="size-4 shrink-0" strokeWidth={1.5} />
                          {t('resultTags', { count: result.tagsAssigned })}
                        </div>
                      )}
                      {result.skipped > 0 && (
                        <div className="flex items-center gap-1.5 text-sm text-warning">
                          <AlertTriangle className="size-4 shrink-0" strokeWidth={1.5} />
                          {t('resultSkipped', { count: result.skipped })}
                        </div>
                      )}
                      {result.invalidPhone > 0 && (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-sm text-warning">
                            <AlertTriangle className="size-4 shrink-0" strokeWidth={1.5} />
                            {t('resultInvalidPhone', { count: result.invalidPhone })}
                          </div>
                          <p className="pl-[1.375rem] text-xs text-text-secondary">
                            {t('invalidPhoneHint')}
                          </p>
                        </div>
                      )}
                      {result.failed > 0 && (
                        <div className="flex items-center gap-1.5 text-sm text-danger">
                          <XCircle className="size-4 shrink-0" strokeWidth={1.5} />
                          {t('resultFailed', { count: result.failed })}
                        </div>
                      )}
                    </div>

                    {result.failedDetails.length > 0 && (
                      <div className="mt-3 border-t border-border pt-3">
                        <button
                          type="button"
                          onClick={() => setShowFailedDetails((v) => !v)}
                          className="flex w-full items-center justify-between text-left text-xs font-medium text-foreground"
                        >
                          <span>
                            {showFailedDetails
                              ? t('hideFailedRows', { count: result.failedDetails.length })
                              : t('showFailedRows', { count: result.failedDetails.length })}
                          </span>
                          {showFailedDetails ? (
                            <ChevronUp className="size-3.5" strokeWidth={1.5} />
                          ) : (
                            <ChevronDown className="size-3.5" strokeWidth={1.5} />
                          )}
                        </button>
                        {showFailedDetails && (
                          <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs">
                            {result.failedDetails.map((row, i) => (
                              <li key={i} className="flex items-baseline gap-2 text-text-secondary">
                                <span className="shrink-0 font-mono text-foreground">
                                  {row.name ? `${row.name} (${row.phone})` : row.phone}
                                </span>
                                <span className="truncate">{row.reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DialogFooter className="mt-0 shrink-0 gap-2 border-t border-border bg-surface-muted/40 px-6 py-4 sm:justify-between">
          <div>
            {step > 0 && !result && !importing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep((step - 1) as CsvWizardStep)}
              >
                <ArrowLeft className="size-4" strokeWidth={1.5} />
                {t('back')}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              {result ? t('close') : t('cancel')}
            </Button>
            {step === 0 && (
              <Button
                type="button"
                disabled={parsedRows.length === 0 || missingPhoneHeader}
                onClick={() => goToStep(1)}
              >
                {t('continue')}
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Button>
            )}
            {step === 1 && (
              <Button
                type="button"
                disabled={parsedRows.length === 0 || missingPhoneHeader}
                onClick={() => goToStep(2)}
              >
                {t('continue')}
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Button>
            )}
            {step === 2 && !result && (
              <Button
                type="button"
                disabled={parsedRows.length === 0 || importing}
                onClick={handleImport}
              >
                {importing && <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />}
                {t('importBtn', { count: preImportDedupe.unique.length })}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
