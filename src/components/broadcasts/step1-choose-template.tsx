'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { MessageTemplate } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/dashboard/skeleton';
import { parseTemplatePreviewSegments } from '@/lib/broadcasts/wizard-helpers';
import { EASING, useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import {
  FileText,
  ArrowRight,
  Search,
  X,
  Image as ImageIcon,
  Video,
  File,
  Check,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

const categoryColors: Record<string, string> = {
  Marketing: 'border-[#F2C313] bg-[#FFF5CC] text-[#17181A] dark:border-yellow-500/30 dark:bg-yellow-500/15 dark:text-yellow-300',
  Utility: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
  Authentication: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25',
};

interface Step1Props {
  selectedTemplate: MessageTemplate | null;
  onSelect: (template: MessageTemplate) => void;
  onNext: () => void;
  onBack: () => void;
}

function MediaHeaderPlaceholder({ type }: { type?: MessageTemplate['header_type'] }) {
  if (!type || type === 'text') return null;
  const Icon = type === 'image' ? ImageIcon : type === 'video' ? Video : File;
  return (
    <div className="mb-2.5 flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-md border border-border/80 bg-background/60 text-muted-foreground">
      <Icon className="size-6" aria-hidden="true" />
      <span className="text-[11px] font-medium uppercase tracking-wide">{type}</span>
    </div>
  );
}

export function Step1ChooseTemplate({ selectedTemplate, onSelect, onNext, onBack }: Step1Props) {
  const t = useTranslations('Broadcasts.wizard');
  const reducedMotion = useReducedMotion();
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchTemplates() {
      try {
        const supabase = createClient();
        // Only APPROVED templates can be sent via Meta — anything else
        // would 400 at broadcast time. Hide them rather than letting
        // the user pick a template that will fail.
        const { data, error: fetchError } = await supabase
          .from('message_templates')
          .select('*')
          .eq('status', 'APPROVED')
          .order('created_at', { ascending: false });

        if (fetchError) throw fetchError;
        setTemplates(data ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('chooseTemplate.errorLoad'));
      } finally {
        setLoading(false);
      }
    }

    fetchTemplates();
  }, [t]);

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

  const bodySegments = useMemo(
    () =>
      selectedTemplate
        ? parseTemplatePreviewSegments(selectedTemplate.body_text)
        : [],
    [selectedTemplate],
  );

  function handleListKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (filteredTemplates.length === 0) return;
    const currentIdx = selectedTemplate
      ? filteredTemplates.findIndex((tpl) => tpl.id === selectedTemplate.id)
      : -1;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = filteredTemplates[(currentIdx + 1) % filteredTemplates.length];
      if (next) onSelect(next);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx =
        currentIdx <= 0 ? filteredTemplates.length - 1 : currentIdx - 1;
      const prev = filteredTemplates[prevIdx];
      if (prev) onSelect(prev);
    } else if (e.key === 'Enter' && selectedTemplate) {
      e.preventDefault();
      onNext();
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <p className="text-sm text-status-critical">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{t('chooseTemplate.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('chooseTemplate.subtitle')}
        </p>
      </div>

      {templates.length === 0 ? (
        <EmptyState
          illustration={
            <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <FileText className="size-6" aria-hidden="true" />
            </span>
          }
          title={t('chooseTemplate.noTemplates')}
          description={t('chooseTemplate.createFirst')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Left: searchable keyboard-navigable template list */}
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('chooseTemplate.searchPlaceholder')}
                aria-label={t('chooseTemplate.searchPlaceholder')}
                className="min-h-11 sm:min-h-9 pr-9 pl-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={t('chooseTemplate.clearSearch')}
                  className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {filteredTemplates.length === 0 ? (
              <EmptyState
                title={t('chooseTemplate.noMatches')}
                className="py-8"
              />
            ) : (
              <div
                role="listbox"
                aria-label={t('chooseTemplate.title')}
                tabIndex={0}
                onKeyDown={handleListKeyDown}
                className="max-h-[420px] space-y-2 overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-xl"
              >
                {filteredTemplates.map((template) => {
                  const isSelected = selectedTemplate?.id === template.id;
                  const catColor =
                    categoryColors[template.category] ?? categoryColors.Utility;

                  return (
                    <button
                      key={template.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => onSelect(template)}
                      className={cn(
                        'flex min-h-11 w-full flex-col gap-2 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        isSelected
                          ? 'border-primary bg-primary-soft/60 ring-1 ring-primary/30'
                          : 'border-border bg-surface hover:bg-surface-muted/70',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              'flex size-4 shrink-0 items-center justify-center rounded-full border text-primary-foreground',
                              isSelected
                                ? 'border-primary bg-primary'
                                : 'border-border',
                            )}
                          >
                            {isSelected && <Check className="size-2.5" aria-hidden="true" />}
                          </span>
                          <h3 className="truncate text-sm font-medium text-foreground">
                            {template.name}
                          </h3>
                        </div>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
                            catColor,
                          )}
                        >
                          {template.category}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {template.body_text}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-text-tertiary">
                        <span>{template.language ?? 'en_US'}</span>
                        {template.header_type && (
                          <span>· {template.header_type}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: live WhatsApp preview */}
          <div className="flex flex-col rounded-xl border border-border bg-card p-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-text-tertiary">
              {t('chooseTemplate.previewTitle')}
            </p>
            <div className="flex flex-1 flex-col justify-center rounded-lg border border-border/70 bg-surface-muted p-4 min-h-[260px]">
              <AnimatePresence mode="wait" initial={false}>
                {selectedTemplate ? (
                  <motion.div
                    key={selectedTemplate.id}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { duration: 0.12, ease: EASING.standard }
                    }
                    className="ml-auto w-full max-w-[92%] rounded-xl rounded-tr-sm border border-primary/15 bg-primary-soft px-3.5 py-3 shadow-soft-1"
                  >
                    <MediaHeaderPlaceholder type={selectedTemplate.header_type} />
                    {selectedTemplate.header_type === 'text' &&
                      selectedTemplate.header_content && (
                        <p className="mb-1.5 text-sm font-semibold text-foreground">
                          {selectedTemplate.header_content}
                        </p>
                      )}
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {bodySegments.map((seg, i) =>
                        seg.isVariable ? (
                          <span
                            key={i}
                            className="mx-0.5 inline-flex items-center rounded bg-primary/15 px-1.5 py-0.5 font-mono text-xs font-medium text-primary"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={i}>{seg.text}</span>
                        ),
                      )}
                    </p>
                    {selectedTemplate.footer_text && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {selectedTemplate.footer_text}
                      </p>
                    )}
                    {selectedTemplate.buttons &&
                      selectedTemplate.buttons.length > 0 && (
                        <div className="mt-3 space-y-1.5 border-t border-primary/15 pt-2.5">
                          {selectedTemplate.buttons.map((btn, idx) => (
                            <div
                              key={idx}
                              className="rounded-md border border-primary/20 bg-surface px-2.5 py-1.5 text-center text-xs font-medium text-primary"
                            >
                              {btn.text}
                            </div>
                          ))}
                        </div>
                      )}
                  </motion.div>
                ) : (
                  <motion.p
                    key="empty-preview"
                    initial={reducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center text-xs text-muted-foreground"
                  >
                    {t('chooseTemplate.previewEmpty')}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between border-t border-border bg-background/95 px-4 py-3 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:p-0 sm:pt-4">
        <Button
          variant="outline"
          onClick={onBack}
          className="min-h-11 sm:min-h-9 border-border text-muted-foreground"
        >
          {t('back')}
        </Button>
        <Button
          onClick={onNext}
          disabled={!selectedTemplate}
          className="min-h-11 sm:min-h-9 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {t('next')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
