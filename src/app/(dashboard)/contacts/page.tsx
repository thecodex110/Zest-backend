'use client';

import { Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import type { Contact, Tag, ContactTag } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/dashboard/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Search,
  Plus,
  Upload,
  MoreHorizontal,
  Pencil,
  Trash2,
  Loader2,
  Users,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Filter,
  Columns3,
  Copy,
  Check,
  MessageSquare,
  X,
} from 'lucide-react';
import { ContactForm } from '@/components/contacts/contact-form';
import { ContactDetailView } from '@/components/contacts/contact-detail-view';
import { ImportModal } from '@/components/contacts/import-modal';
import { CustomFieldsManager } from '@/components/contacts/custom-fields-manager';
import { PhoneCountrySelect } from '@/components/contacts/phone-country-select';
import { FloatingBulkBar } from '@/components/contacts/floating-bulk-bar';
import { phoneCountryLikePattern } from '@/lib/contacts/phone-country';
import { computeRangeSelection } from '@/lib/contacts/contact-ui-helpers';
import { TRANSITION, useReducedMotion } from '@/lib/motion';
import { useCan } from '@/hooks/use-can';
import { useAuth } from '@/hooks/use-auth';
import { GatedButton } from '@/components/ui/gated-button';
import { useLocale, useTranslations } from 'next-intl';
import {
  contactSearchFilter,
  contactSearchPattern,
} from '@/lib/contacts/search-filter';
import { pageAfterRangeError, pageAfterShrink } from '@/lib/contacts/page-bounds';

const PAGE_SIZE = 25;
const COLUMNS_STORAGE_KEY = 'wacrm:contacts:columns';

type OptionalColumn = 'phone' | 'email' | 'company' | 'tags' | 'createdAt';
const DEFAULT_COLUMNS: Record<OptionalColumn, boolean> = {
  phone: true,
  email: true,
  company: true,
  tags: true,
  createdAt: true,
};

interface ContactWithTags extends Contact {
  tags?: Tag[];
}

export default function ContactsPage() {
  return (
    <Suspense fallback={null}>
      <ContactsPageInner />
    </Suspense>
  );
}

function ContactsPageInner() {
  const t = useTranslations('Contacts.page');
  const locale = useLocale();
  const tGate = useTranslations('GatedButton');
  const router = useRouter();
  const searchParams = useSearchParams();
  const wantsNew = searchParams.get('new') === '1';
  const reducedMotion = useReducedMotion();
  const supabase = createClient();
  const canEdit = useCan('send-messages');
  const canEditSettings = useCan('edit-settings');
  const { user, loading: authLoading } = useAuth();

  const [contacts, setContacts] = useState<ContactWithTags[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  // Tag filter — contacts shown must have ANY of these tags (OR).
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [countryCode, setCountryCode] = useState<string | null>(null);
  const [visibleCols, setVisibleCols] = useState<Record<OptionalColumn, boolean>>(DEFAULT_COLUMNS);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastClickedRowIdRef = useRef<string | null>(null);
  const shiftPressedRef = useRef(false);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [editContactTags, setEditContactTags] = useState<ContactTag[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailContactId, setDetailContactId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [customFieldsOpen, setCustomFieldsOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Bulk selection (page-scoped — only the loaded rows are selectable)
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // All tags for display
  const [tagsMap, setTagsMap] = useState<Record<string, Tag>>({});

  // Guards against out-of-order fetch responses: each fetchContacts run
  // claims a sequence number and only the latest is allowed to commit its
  // results. Without this, rapidly toggling tag filters could let a slower
  // earlier request resolve last and render stale rows.
  const fetchSeq = useRef(0);

  const fetchTags = useCallback(async () => {
    const { data } = await supabase.from('tags').select('*');
    if (data) {
      const map: Record<string, Tag> = {};
      data.forEach((t) => (map[t.id] = t));
      setTagsMap(map);
      // Drop any filter selections whose tag no longer exists (e.g. a tag
      // deleted elsewhere) so it can't linger invisibly in the query.
      setSelectedTagIds((prev) => {
        const pruned = prev.filter((id) => map[id]);
        return pruned.length === prev.length ? prev : pruned;
      });
    }
  }, [supabase]);

  const fetchContacts = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoading(true);
    // The visible rows are about to change — drop any selection that
    // referred to the old page/search results so the bulk bar can't
    // act on rows the user can no longer see.
    setSelected(new Set());

    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const term = search.trim();
    const phonePattern = phoneCountryLikePattern(countryCode);

    let contactRows: Contact[];
    let count: number;
    let countIsExact = true;

    if (selectedTagIds.length > 0) {
      // Tag filter active — resolve it server-side (join + distinct +
      // windowed total count + pagination) so a tag covering many
      // contacts can't silently truncate the result or overflow an IN
      // clause. See migration 025_filter_contacts_by_tags.
      const { data, error } = await supabase.rpc('filter_contacts_by_tags', {
        p_tag_ids: selectedTagIds,
        p_search: contactSearchPattern(term),
        p_phone_pattern: phonePattern,
        p_limit: PAGE_SIZE,
        p_offset: from,
      });
      if (seq !== fetchSeq.current) return; // superseded by a newer fetch
      if (error) {
        toast.error(t('toastFailedLoad'));
        setLoading(false);
        return;
      }
      const rows = (data ?? []) as { contact: Contact; total_count: number }[];
      contactRows = rows.map((r) => r.contact);
      count = rows.length > 0 ? Number(rows[0].total_count) : 0;
      countIsExact = rows.length > 0;
    } else {
      let query = supabase
        .from('contacts')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      const searchFilter = contactSearchFilter(term, { includeEmail: true });
      if (searchFilter) query = query.or(searchFilter);
      if (phonePattern) query = query.like('phone_normalized', phonePattern);

      const { data, count: exactCount, error } = await query;
      if (seq !== fetchSeq.current) return; // superseded by a newer fetch
      const pageInRange = error
        ? pageAfterRangeError(page, PAGE_SIZE, error)
        : null;
      if (pageInRange !== null && pageInRange !== page) {
        setPage(pageInRange);
        return;
      }
      if (error) {
        toast.error(t('toastFailedLoad'));
        setLoading(false);
        return;
      }
      contactRows = data ?? [];
      count = exactCount ?? 0;
    }

    setTotalCount(count);

    const boundedPage = pageAfterShrink(page, count, PAGE_SIZE, countIsExact);
    if (contactRows.length === 0 && boundedPage !== page) {
      setPage(boundedPage);
      return;
    }

    if (contactRows.length === 0) {
      setContacts([]);
      setLoading(false);
      return;
    }

    // Fetch tags for these contacts
    const contactIds = contactRows.map((c) => c.id);
    const { data: contactTags } = await supabase
      .from('contact_tags')
      .select('contact_id, tag_id')
      .in('contact_id', contactIds);
    if (seq !== fetchSeq.current) return; // superseded by a newer fetch

    const tagsByContact: Record<string, string[]> = {};
    contactTags?.forEach((ct) => {
      if (!tagsByContact[ct.contact_id]) tagsByContact[ct.contact_id] = [];
      tagsByContact[ct.contact_id].push(ct.tag_id);
    });

    const enriched: ContactWithTags[] = contactRows.map((c) => ({
      ...c,
      tags: (tagsByContact[c.id] ?? [])
        .map((tid) => tagsMap[tid])
        .filter(Boolean),
    }));

    setContacts(enriched);
    setLoading(false);
  }, [supabase, page, search, selectedTagIds, countryCode, tagsMap, t, setSelected]);

  // Load-once-on-mount-ish data fetches. Each setter inside runs
  // inside an async promise completion (Supabase await), not
  // synchronously in the effect body, so the cascade the lint rule
  // warns about doesn't apply here.
  useEffect(() => {
    if (authLoading || !user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTags();
  }, [authLoading, user, fetchTags]);

  useEffect(() => {
    if (authLoading || !user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchContacts();
  }, [authLoading, user, fetchContacts]);

  function openAddForm() {
    setEditContact(null);
    setEditContactTags([]);
    setFormOpen(true);
  }

  // Hydrate column preferences safely after mount.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(COLUMNS_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Partial<Record<OptionalColumn, boolean>>;
          setVisibleCols((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // Ignore storage restrictions.
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Wire ?new=1 from Command Palette ("New contact") then clear param.
  useEffect(() => {
    if (!wantsNew) return;
    const id = window.requestAnimationFrame(() => {
      setEditContact(null);
      setEditContactTags([]);
      setFormOpen(true);
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete('new');
      const qs = nextParams.toString();
      router.replace(qs ? `/contacts?${qs}` : '/contacts', { scroll: false });
    });
    return () => window.cancelAnimationFrame(id);
  }, [wantsNew, searchParams, router]);

  const toggleColumn = useCallback((col: OptionalColumn) => {
    setVisibleCols((prev) => {
      const next = { ...prev, [col]: !prev[col] };
      try {
        localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions.
      }
      return next;
    });
  }, []);

  async function openEditForm(contact: Contact) {
    const { data } = await supabase
      .from('contact_tags')
      .select('*')
      .eq('contact_id', contact.id);
    setEditContact(contact);
    setEditContactTags(data ?? []);
    setFormOpen(true);
  }

  function openDetail(contactId: string) {
    setDetailContactId(contactId);
    setDetailOpen(true);
  }

  function confirmDelete(contact: Contact) {
    setDeleteTarget(contact);
    setDeleteConfirmOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);

    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', deleteTarget.id);

    if (error) {
      toast.error(t('toastFailedDelete'));
    } else {
      toast.success(t('toastDeleted'));
      fetchContacts();
    }

    setDeleting(false);
    setDeleteConfirmOpen(false);
    setDeleteTarget(null);
  }

  const allOnPageSelected =
    contacts.length > 0 && contacts.every((c) => selected.has(c.id));
  const someOnPageSelected = contacts.some((c) => selected.has(c.id));

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        contacts.forEach((c) => next.delete(c.id));
      } else {
        contacts.forEach((c) => next.add(c.id));
      }
      return next;
    });
  }

  const orderedIds = useMemo(() => contacts.map((c) => c.id), [contacts]);

  function toggleSelect(id: string) {
    const shiftHeld = shiftPressedRef.current;
    const anchorId = lastClickedRowIdRef.current;
    shiftPressedRef.current = false;
    setSelected((prev) =>
      computeRangeSelection(orderedIds, prev, anchorId, id, shiftHeld),
    );
    lastClickedRowIdRef.current = id;
  }

  async function handleCopyPhone(contact: Contact) {
    try {
      await navigator.clipboard.writeText(contact.phone || contact.wa_username || '');
      setCopiedId(contact.id);
      toast.success(t('phoneCopied'));
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === contact.id ? null : curr));
      }, 1500);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  }

  async function handleBulkDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setDeleting(true);

    const { error } = await supabase.from('contacts').delete().in('id', ids);

    if (error) {
      toast.error(t('toastBulkFailedDelete'));
    } else {
      toast.success(t('toastBulkDeleted', { count: ids.length }));
      setSelected(new Set());
      fetchContacts();
    }

    setDeleting(false);
    setBulkDeleteOpen(false);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const hasNext = page < totalPages - 1;
  const hasPrev = page > 0;

  // Tag filter helpers. Every change resets to page 0 — the result set
  // shrinks/grows so page N may no longer be valid (mirrors the search box).
  const allTags = Object.values(tagsMap).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const hasActiveFilters =
    search.trim().length > 0 || selectedTagIds.length > 0 || countryCode !== null;

  function toggleTagFilter(tagId: string) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId]
    );
    setPage(0);
  }

  function clearTagFilters() {
    setSelectedTagIds([]);
    setPage(0);
  }

  const visibleColCount =
    2 + // checkbox + contact name/actions wrapper base -> wait: checkbox (1) + contact (1) + actions (1) = 3 + visible optional cols
    1 +
    (visibleCols.phone ? 1 : 0) +
    (visibleCols.email ? 1 : 0) +
    (visibleCols.company ? 1 : 0) +
    (visibleCols.tags ? 1 : 0) +
    (visibleCols.createdAt ? 1 : 0);

  return (
    <div className="space-y-5 pb-20">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
            {t('title')}
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary tabular-nums">
            {totalCount > 0 ? t('subtitle', { count: totalCount }) : t('subtitleZero')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEditSettings && (
            <Button
              variant="outline"
              onClick={() => setCustomFieldsOpen(true)}
            >
              <SlidersHorizontal className="size-4" strokeWidth={1.5} />
              {t('customFieldsBtn')}
            </Button>
          )}
          <GatedButton
            variant="outline"
            canAct={canEdit}
            gateReason={tGate('reasons.addOrImportContacts')}
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-4" strokeWidth={1.5} />
            {t('importBtn')}
          </GatedButton>
          <GatedButton
            canAct={canEdit}
            gateReason={tGate('reasons.addOrImportContacts')}
            onClick={openAddForm}
          >
            <Plus className="size-4" strokeWidth={1.5} />
            {t('addContactBtn')}
          </GatedButton>
        </div>
      </div>

      {/* Search + filters + column visibility */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-tertiary"
              strokeWidth={1.5}
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                // Reset pagination when the query changes — the result
                // set shrinks/grows, page N may no longer be valid.
                setPage(0);
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="pl-9 pr-8"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(0);
                }}
                aria-label={t('clearFilters')}
                className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-text-tertiary hover:bg-surface-muted hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Popover>
              <PopoverTrigger
                render={
                  <Button variant="outline" className="shrink-0" />
                }
              >
                <Filter className="size-4" strokeWidth={1.5} />
                {t('filterByTags')}
                {selectedTagIds.length > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold tabular-nums text-primary-foreground">
                    {selectedTagIds.length}
                  </span>
                )}
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 rounded-[10px] border-border bg-surface p-0 shadow-soft-2">
                <div className="flex items-center justify-between border-b border-border px-3 py-2">
                  <span className="text-[13px] font-medium text-foreground">
                    {t('filterByTags')}
                  </span>
                  {selectedTagIds.length > 0 && (
                    <button
                      type="button"
                      onClick={clearTagFilters}
                      className="text-xs text-text-secondary hover:text-foreground"
                    >
                      {t('clearAll')}
                    </button>
                  )}
                </div>
                {allTags.length === 0 ? (
                  <p className="px-3 py-4 text-center text-sm text-text-secondary">
                    {t('noTagsYet')}
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto py-1">
                    {allTags.map((tag) => (
                      <label
                        key={tag.id}
                        className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 hover:bg-surface-muted"
                      >
                        <Checkbox
                          checked={selectedTagIds.includes(tag.id)}
                          onCheckedChange={() => toggleTagFilter(tag.id)}
                          aria-label={t('filterByTag', { name: tag.name })}
                        />
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="truncate text-sm text-foreground">
                          {tag.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <PhoneCountrySelect
              value={countryCode}
              onChange={(next) => {
                setCountryCode(next);
                setPage(0);
              }}
              className="shrink-0"
            />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    className="hidden shrink-0 sm:inline-flex"
                    aria-label={t('columnsMenuLabel')}
                  />
                }
              >
                <Columns3 className="size-4" strokeWidth={1.5} />
                {t('columnsBtn')}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 rounded-[10px] border-border bg-surface shadow-soft-2">
                {(['phone', 'email', 'company', 'tags', 'createdAt'] as const).map((col) => (
                  <DropdownMenuCheckboxItem
                    key={col}
                    checked={visibleCols[col]}
                    onCheckedChange={() => toggleColumn(col)}
                  >
                    {t(`tableColumns.${col}`)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Active filter chips (scale + fade) */}
        <AnimatePresence>
          {(selectedTagIds.length > 0 || countryCode !== null) && (
            <motion.div
              key="contact-filter-chips"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={TRANSITION.fast}
              className="flex flex-wrap items-center gap-1.5"
            >
              {selectedTagIds.map((id) => {
                const tag = tagsMap[id];
                if (!tag) return null;
                return (
                  <motion.span
                    key={id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                    animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                    transition={TRANSITION.fast}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: tag.color + '18',
                      borderColor: tag.color + '35',
                      color: tag.color,
                    }}
                  >
                    {tag.name}
                    <button
                      type="button"
                      onClick={() => toggleTagFilter(id)}
                      aria-label={t('removeTagFilter', { name: tag.name })}
                      className="rounded-full hover:opacity-75"
                    >
                      <X className="size-3" strokeWidth={1.5} />
                    </button>
                  </motion.span>
                );
              })}
              {countryCode && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground">
                  +{countryCode}
                  <button
                    type="button"
                    onClick={() => {
                      setCountryCode(null);
                      setPage(0);
                    }}
                    aria-label={t('clearFilters')}
                    className="rounded-full text-text-secondary hover:text-foreground"
                  >
                    <X className="size-3" strokeWidth={1.5} />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  clearTagFilters();
                  setCountryCode(null);
                }}
                className="px-1.5 text-xs text-text-secondary hover:text-foreground"
              >
                {t('clearAll')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile card list (< 640px) */}
      <div className="space-y-2 sm:hidden">
        {authLoading || (Boolean(user) && loading) ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-[10px] border border-border bg-surface p-3"
              >
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
              </div>
            ))}
          </div>
        ) : contacts.length === 0 ? (
          <EmptyState
            illustration={<Users className="size-8 text-text-tertiary" strokeWidth={1.5} />}
            title={hasActiveFilters ? t('noContactsMatch') : t('noContactsYet')}
            description={hasActiveFilters ? t('emptyFilteredDesc') : t('emptyDesc')}
            action={
              hasActiveFilters ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setSelectedTagIds([]);
                    setCountryCode(null);
                    setPage(0);
                  }}
                >
                  {t('clearFilters')}
                </Button>
              ) : (
                <div className="flex flex-wrap justify-center gap-2">
                  <GatedButton
                    canAct={canEdit}
                    gateReason={tGate('reasons.addOrImportContacts')}
                    onClick={openAddForm}
                  >
                    <Plus className="size-4" strokeWidth={1.5} />
                    {t('addFirstContact')}
                  </GatedButton>
                  <GatedButton
                    variant="outline"
                    canAct={canEdit}
                    gateReason={tGate('reasons.addOrImportContacts')}
                    onClick={() => setImportOpen(true)}
                  >
                    <Upload className="size-4" strokeWidth={1.5} />
                    {t('importBtn')}
                  </GatedButton>
                </div>
              )
            }
          />
        ) : (
          contacts.map((contact) => {
            const isSelected = selected.has(contact.id);
            const displayName = contact.name || t('unnamed');
            return (
              <div
                key={contact.id}
                className={
                  isSelected
                    ? 'rounded-[10px] border border-primary/35 bg-primary-soft/50 p-3 shadow-soft-1'
                    : 'rounded-[10px] border border-border bg-surface p-3 shadow-soft-1'
                }
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center"
                    onPointerDownCapture={(e) => {
                      shiftPressedRef.current = e.shiftKey;
                    }}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(contact.id)}
                      aria-label={t('selectContact', { name: contact.name || contact.phone })}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetail(contact.id)}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <Avatar className="size-9 shrink-0">
                      {contact.avatar_url && <AvatarImage src={contact.avatar_url} alt="" />}
                      <AvatarFallback className="bg-surface-muted text-xs font-medium">
                        {displayName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {contact.name || <span className="italic text-text-secondary">{t('unnamed')}</span>}
                      </p>
                      <p className="truncate font-mono text-xs tabular-nums text-text-secondary">
                        {contact.phone}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone(contact)}
                    aria-label={t('copyPhone')}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] text-text-secondary hover:bg-surface-muted hover:text-foreground"
                  >
                    {copiedId === contact.id ? (
                      <Check className="size-4 text-primary" strokeWidth={1.5} />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
                {contact.tags && contact.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1 pl-11">
                    {contact.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: tag.color + '18',
                          color: tag.color,
                        }}
                      >
                        {tag.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Data Table (>= 640px) */}
      <div className="hidden overflow-hidden rounded-[10px] border border-border bg-surface shadow-soft-1 sm:block">
        <div className="max-h-[calc(100vh-17rem)] overflow-auto">
          <Table aria-label={t('tableAriaLabel')}>
            <TableHeader className="sticky top-0 z-10 bg-surface-muted/95 backdrop-blur-sm">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead scope="col" className="w-10">
                  <Checkbox
                    checked={allOnPageSelected}
                    indeterminate={!allOnPageSelected && someOnPageSelected}
                    onCheckedChange={toggleSelectAll}
                    disabled={contacts.length === 0}
                    aria-label={t('selectAllOnPage')}
                  />
                </TableHead>
                <TableHead scope="col" className="text-text-secondary">
                  {t('tableColumns.contact')}
                </TableHead>
                {visibleCols.phone && (
                  <TableHead scope="col" className="text-text-secondary">
                    {t('tableColumns.phone')}
                  </TableHead>
                )}
                {visibleCols.email && (
                  <TableHead scope="col" className="hidden text-text-secondary md:table-cell">
                    {t('tableColumns.email')}
                  </TableHead>
                )}
                {visibleCols.company && (
                  <TableHead scope="col" className="hidden text-text-secondary lg:table-cell">
                    {t('tableColumns.company')}
                  </TableHead>
                )}
                {visibleCols.tags && (
                  <TableHead scope="col" className="hidden text-text-secondary md:table-cell">
                    {t('tableColumns.tags')}
                  </TableHead>
                )}
                {visibleCols.createdAt && (
                  <TableHead scope="col" className="hidden text-text-secondary lg:table-cell">
                    {t('tableColumns.createdAt')}
                  </TableHead>
                )}
                <TableHead scope="col" className="w-28 text-right text-text-secondary">
                  <span className="sr-only">{t('openContact')}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {authLoading || (Boolean(user) && loading) ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i} className="h-10 border-border hover:bg-transparent">
                    <TableCell className="py-1.5">
                      <Skeleton className="size-4 rounded-[4px]" />
                    </TableCell>
                    <TableCell className="py-1.5">
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="size-7 shrink-0 rounded-full" />
                        <Skeleton className="h-3.5 w-32" />
                      </div>
                    </TableCell>
                    {visibleCols.phone && (
                      <TableCell className="py-1.5">
                        <Skeleton className="h-3.5 w-28" />
                      </TableCell>
                    )}
                    {visibleCols.email && (
                      <TableCell className="hidden py-1.5 md:table-cell">
                        <Skeleton className="h-3.5 w-36" />
                      </TableCell>
                    )}
                    {visibleCols.company && (
                      <TableCell className="hidden py-1.5 lg:table-cell">
                        <Skeleton className="h-3.5 w-24" />
                      </TableCell>
                    )}
                    {visibleCols.tags && (
                      <TableCell className="hidden py-1.5 md:table-cell">
                        <Skeleton className="h-4 w-16 rounded-full" />
                      </TableCell>
                    )}
                    {visibleCols.createdAt && (
                      <TableCell className="hidden py-1.5 lg:table-cell">
                        <Skeleton className="h-3.5 w-20" />
                      </TableCell>
                    )}
                    <TableCell className="py-1.5" />
                  </TableRow>
                ))
              ) : contacts.length === 0 ? (
                <TableRow className="border-border hover:bg-transparent">
                  <TableCell colSpan={visibleColCount} className="p-6">
                    <EmptyState
                      illustration={<Users className="size-8 text-text-tertiary" strokeWidth={1.5} />}
                      title={hasActiveFilters ? t('noContactsMatch') : t('noContactsYet')}
                      description={hasActiveFilters ? t('emptyFilteredDesc') : t('emptyDesc')}
                      className="border-dashed shadow-none"
                      action={
                        hasActiveFilters ? (
                          <Button
                            variant="outline"
                            onClick={() => {
                              setSearch('');
                              setSelectedTagIds([]);
                              setCountryCode(null);
                              setPage(0);
                            }}
                          >
                            {t('clearFilters')}
                          </Button>
                        ) : (
                          <div className="flex flex-wrap justify-center gap-2">
                            <GatedButton
                              canAct={canEdit}
                              gateReason={tGate('reasons.addOrImportContacts')}
                              onClick={openAddForm}
                            >
                              <Plus className="size-4" strokeWidth={1.5} />
                              {t('addFirstContact')}
                            </GatedButton>
                            <GatedButton
                              variant="outline"
                              canAct={canEdit}
                              gateReason={tGate('reasons.addOrImportContacts')}
                              onClick={() => setImportOpen(true)}
                            >
                              <Upload className="size-4" strokeWidth={1.5} />
                              {t('importBtn')}
                            </GatedButton>
                          </div>
                        )
                      }
                    />
                  </TableCell>
                </TableRow>
              ) : (
                contacts.map((contact) => {
                  const isSelected = selected.has(contact.id);
                  const displayName = contact.name || t('unnamed');
                  return (
                    <TableRow
                      key={contact.id}
                      data-state={isSelected ? 'selected' : undefined}
                      className="group/row h-10 cursor-pointer border-border"
                      onClick={() => openDetail(contact.id)}
                    >
                      <TableCell
                        className="py-1.5"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDownCapture={(e) => {
                          shiftPressedRef.current = e.shiftKey;
                        }}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelect(contact.id)}
                          aria-label={t('selectContact', { name: contact.name || contact.phone })}
                        />
                      </TableCell>
                      <TableCell className="py-1.5 font-medium text-foreground">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-6 shrink-0">
                            {contact.avatar_url && <AvatarImage src={contact.avatar_url} alt="" />}
                            <AvatarFallback className="bg-surface-muted text-[11px] font-medium text-text-secondary">
                              {displayName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <span className="block truncate text-[13px] font-medium text-foreground">
                              {contact.name || (
                                <span className="italic text-text-secondary">{t('unnamed')}</span>
                              )}
                            </span>
                            {!visibleCols.phone && contact.phone && (
                              <span className="block truncate font-mono text-[11px] tabular-nums text-text-secondary">
                                {contact.phone}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      {visibleCols.phone && (
                        <TableCell className="py-1.5 font-mono text-xs tabular-nums text-text-secondary">
                          {contact.phone}
                        </TableCell>
                      )}
                      {visibleCols.email && (
                        <TableCell className="hidden py-1.5 text-[13px] text-text-secondary md:table-cell">
                          {contact.email || <span className="text-text-tertiary">-</span>}
                        </TableCell>
                      )}
                      {visibleCols.company && (
                        <TableCell className="hidden py-1.5 text-[13px] text-text-secondary lg:table-cell">
                          {contact.company || <span className="text-text-tertiary">-</span>}
                        </TableCell>
                      )}
                      {visibleCols.tags && (
                        <TableCell className="hidden py-1.5 md:table-cell">
                          <div className="flex flex-wrap items-center gap-1">
                            {contact.tags && contact.tags.length > 0 ? (
                              contact.tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag.id}
                                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium"
                                  style={{
                                    backgroundColor: tag.color + '18',
                                    color: tag.color,
                                  }}
                                >
                                  {tag.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-text-tertiary">-</span>
                            )}
                            {contact.tags && contact.tags.length > 2 && (
                              <span className="text-[10px] tabular-nums text-text-tertiary">
                                +{contact.tags.length - 2}
                              </span>
                            )}
                          </div>
                        </TableCell>
                      )}
                      {visibleCols.createdAt && (
                        <TableCell className="hidden py-1.5 text-xs tabular-nums text-text-secondary lg:table-cell">
                          {new Date(contact.created_at).toLocaleDateString(locale, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </TableCell>
                      )}
                      <TableCell
                        className="py-1.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-0.5">
                          <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
                            <Link
                              href="/inbox"
                              aria-label={t('messageContact')}
                              title={t('messageContact')}
                              className="inline-flex size-7 items-center justify-center rounded-[6px] text-text-secondary transition-colors hover:bg-surface-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <MessageSquare className="size-3.5" strokeWidth={1.5} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleCopyPhone(contact)}
                              aria-label={t('copyPhone')}
                              title={t('copyPhone')}
                              className="inline-flex size-7 items-center justify-center rounded-[6px] text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {copiedId === contact.id ? (
                                <Check className="size-3.5 text-primary" strokeWidth={1.5} />
                              ) : (
                                <Copy className="size-3.5" strokeWidth={1.5} />
                              )}
                            </button>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t('editAction')}
                                  className="text-text-secondary hover:text-foreground"
                                />
                              }
                            >
                              <MoreHorizontal className="size-4" strokeWidth={1.5} />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="rounded-[10px] border-border bg-surface shadow-soft-2"
                            >
                              <DropdownMenuItem
                                onClick={() => openDetail(contact.id)}
                              >
                                <Users className="size-4" strokeWidth={1.5} />
                                {t('openContact')}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => openEditForm(contact)}
                              >
                                <Pencil className="size-4" strokeWidth={1.5} />
                                {t('editAction')}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-border" />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => confirmDelete(contact)}
                              >
                                <Trash2 className="size-4" strokeWidth={1.5} />
                                {t('deleteAction')}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Floating bulk-action bar */}
      <FloatingBulkBar
        selectedCount={selected.size}
        canDelete={canEdit}
        deleteGateReason={tGate('reasons.deleteContacts')}
        confirmOpen={bulkDeleteOpen}
        onClear={() => setSelected(new Set())}
        onDelete={() => setBulkDeleteOpen(true)}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {t('showingPagination', {
              start: page * PAGE_SIZE + 1,
              end: Math.min((page + 1) * PAGE_SIZE, totalCount),
              total: totalCount
            })}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!hasPrev}
              onClick={() => setPage((p) => p - 1)}
              className="border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-xs text-muted-foreground px-2">
              {t('pageCount', { page: page + 1, total: totalPages })}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
              className="border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Contact Form Dialog */}
      <ContactForm
        open={formOpen}
        onOpenChange={setFormOpen}
        contact={editContact}
        contactTags={editContactTags}
        onSaved={() => {
          fetchContacts();
          fetchTags();
        }}
        onViewExisting={(id) => {
          setFormOpen(false);
          openDetail(id);
        }}
      />

      {/* Contact Detail Sheet */}
      <ContactDetailView
        open={detailOpen}
        onOpenChange={setDetailOpen}
        contactId={detailContactId}
        onUpdated={fetchContacts}
      />

      {/* Import Modal */}
      <ImportModal
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={fetchContacts}
      />

      {/* Custom Fields Manager (admin+) */}
      {canEditSettings && (
        <CustomFieldsManager
          open={customFieldsOpen}
          onOpenChange={setCustomFieldsOpen}
        />
      )}

      {/* Delete Confirmation */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">{t('deleteContactTitle')}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('deleteContactDesc', { name: deleteTarget?.name || deleteTarget?.phone || '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="bg-popover border-border">
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {t('deleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">
              {t('deleteBulkTitle')}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('deleteBulkDesc', { count: selected.size })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="bg-popover border-border">
            <Button
              variant="outline"
              onClick={() => setBulkDeleteOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {t('deleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
