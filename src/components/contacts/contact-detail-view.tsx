'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { addContactTag, deleteContactTag } from '@/lib/contacts/tag-api';
import { useAuth } from '@/hooks/use-auth';
import { formatCurrency } from '@/lib/currency';
import { getStaggerDelay, TRANSITION, useReducedMotion } from '@/lib/motion';
import { toast } from 'sonner';
import type { Contact, Tag, ContactNote, CustomField, Deal, MessageTemplate } from '@/types';
import {
  TemplatePicker,
  type TemplateSendValues,
} from '@/components/inbox/template-picker';
import { sendContactTemplate } from '@/lib/inbox/contact-template-send';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/dashboard/skeleton';
import {
  Phone,
  Mail,
  Building2,
  Copy,
  Check,
  Loader2,
  Plus,
  Trash2,
  Save,
  Pencil,
  MessageSquare,
  DollarSign,
  LayoutTemplate,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { planCustomValueWrites } from '@/lib/contacts/custom-value-writes';
import { contactHandle } from '@/lib/whatsapp/wa-identity';
import { parseInternationalPhone } from '@/lib/whatsapp/phone-utils';
import { ContactReferralSourceLine } from '@/components/contacts/contact-referral-source';

interface ContactDetailViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactId: string | null;
  onUpdated: () => void;
}

export function ContactDetailView({
  open,
  onOpenChange,
  contactId,
  onUpdated,
}: ContactDetailViewProps) {
  const t = useTranslations('Contacts.detailView');
  const locale = useLocale();
  const reducedMotion = useReducedMotion();
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();

  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [inlineEditingField, setInlineEditingField] = useState<string | null>(null);
  const [savedIndicatorKey, setSavedIndicatorKey] = useState<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const flashSavedIndicator = useCallback((key: string) => {
    setSavedIndicatorKey(key);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      setSavedIndicatorKey((prev) => (prev === key ? null : prev));
    }, 1200);
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  // Send template — lets the business initiate (or re-open) a conversation
  // with this contact by sending an approved template. The send route
  // find-or-creates the conversation, so no inbound message is required.
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);

  // Details tab
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  // Tags tab
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [contactTagIds, setContactTagIds] = useState<string[]>([]);
  const [savingTags, setSavingTags] = useState(false);

  // Notes tab
  const [notes, setNotes] = useState<ContactNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);

  // Custom fields tab
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [savingCustom, setSavingCustom] = useState(false);
  const [loadingCustom, setLoadingCustom] = useState(false);

  // Deals tab
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loadingDeals, setLoadingDeals] = useState(false);

  const fetchContact = useCallback(async () => {
    if (!contactId) return;
    setLoading(true);

    const { data } = await supabase
      .from('contacts')
      .select('*')
      .eq('id', contactId)
      .single();

    if (data) {
      setContact(data);
      setEditName(data.name ?? '');
      setEditPhone(data.phone);
      setEditEmail(data.email ?? '');
      setEditCompany(data.company ?? '');
    }
    setLoading(false);
  }, [contactId, supabase]);

  const fetchTags = useCallback(async () => {
    if (!contactId) return;

    const [tagsRes, contactTagsRes] = await Promise.all([
      supabase.from('tags').select('*').order('name'),
      supabase.from('contact_tags').select('tag_id').eq('contact_id', contactId),
    ]);

    if (tagsRes.data) setAllTags(tagsRes.data);
    if (contactTagsRes.data) {
      setContactTagIds(contactTagsRes.data.map((ct) => ct.tag_id));
    }
  }, [contactId, supabase]);

  const fetchNotes = useCallback(async () => {
    if (!contactId) return;
    setLoadingNotes(true);

    const { data } = await supabase
      .from('contact_notes')
      .select('*')
      .eq('contact_id', contactId)
      .order('created_at', { ascending: false });

    if (data) setNotes(data);
    setLoadingNotes(false);
  }, [contactId, supabase]);

  const fetchCustomFields = useCallback(async () => {
    if (!contactId) return;
    setLoadingCustom(true);

    const [fieldsRes, valuesRes] = await Promise.all([
      supabase.from('custom_fields').select('*').order('field_name'),
      supabase
        .from('contact_custom_values')
        .select('*')
        .eq('contact_id', contactId),
    ]);

    if (fieldsRes.data) setCustomFields(fieldsRes.data);
    if (valuesRes.data) {
      const map: Record<string, string> = {};
      valuesRes.data.forEach((v) => {
        map[v.custom_field_id] = v.value ?? '';
      });
      setCustomValues(map);
    }
    setLoadingCustom(false);
  }, [contactId, supabase]);

  const fetchDeals = useCallback(async () => {
    if (!contactId) return;
    setLoadingDeals(true);
    const { data } = await supabase
      .from('deals')
      .select('*, stage:pipeline_stages(*)')
      .eq('contact_id', contactId)
      .order('created_at', { ascending: false });
    setDeals((data ?? []) as Deal[]);
    setLoadingDeals(false);
  }, [contactId, supabase]);

  useEffect(() => {
    if (open && contactId) {
      fetchContact();
      fetchTags();
      fetchNotes();
      fetchCustomFields();
      fetchDeals();
    }
  }, [open, contactId, fetchContact, fetchTags, fetchNotes, fetchCustomFields, fetchDeals]);

  async function copyPhone() {
    if (!contact) return;
    await navigator.clipboard.writeText(contactHandle(contact));
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  }

  async function saveDetails() {
    if (!contactId || !editPhone.trim()) {
      toast.error(t('toastPhoneRequired'));
      return;
    }

    // Same rule as the create form: a changed number must start with `+`
    // and a country code (issue #586). Unchanged numbers — including the
    // digits-only form the inbound webhook stores — are left alone so a
    // name/email edit is never blocked by the phone field.
    const phoneChanged = editPhone.trim() !== (contact?.phone ?? '');
    if (phoneChanged && !parseInternationalPhone(editPhone)) {
      toast.error(t('toastPhoneNeedsCountryCode'));
      return;
    }

    setSavingDetails(true);
    const { error } = await supabase
      .from('contacts')
      .update({
        name: editName.trim() || null,
        phone: editPhone.trim(),
        email: editEmail.trim() || null,
        company: editCompany.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', contactId);

    if (error) {
      toast.error(t('toastUpdateFailed'));
    } else {
      toast.success(t('toastUpdated'));
      flashSavedIndicator('details');
      fetchContact();
      onUpdated();
    }
    setSavingDetails(false);
    setInlineEditingField(null);
  }

  async function toggleTag(tagId: string) {
    if (!contactId) return;
    setSavingTags(true);

    const isSelected = contactTagIds.includes(tagId);

    try {
      if (isSelected) {
        await deleteContactTag(contactId, tagId);
        setContactTagIds((prev) => prev.filter((id) => id !== tagId));
      } else {
        await addContactTag(contactId, tagId);
        setContactTagIds((prev) => [...prev, tagId]);
      }
      onUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('toastUpdateFailed'));
    }
    setSavingTags(false);
  }

  async function addNote() {
    if (!contactId || !newNote.trim()) return;
    setSavingNote(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user || !accountId) {
      toast.error(t('toastNotAuthenticated'));
      setSavingNote(false);
      return;
    }

    const { error } = await supabase.from('contact_notes').insert({
      contact_id: contactId,
      account_id: accountId,
      user_id: user.id,
      note_text: newNote.trim(),
    });

    if (error) {
      toast.error(t('toastNoteAddFailed'));
    } else {
      setNewNote('');
      fetchNotes();
      toast.success(t('toastNoteAdded'));
    }
    setSavingNote(false);
  }

  async function deleteNote(noteId: string) {
    const { error } = await supabase
      .from('contact_notes')
      .delete()
      .eq('id', noteId);

    if (error) {
      toast.error(t('toastNoteDeleteFailed'));
    } else {
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      toast.success(t('toastNoteDeleted'));
    }
  }

  async function saveCustomFields() {
    if (!contactId) return;
    setSavingCustom(true);

    try {
      const { upserts, clearedFieldIds } = planCustomValueWrites(
        contactId,
        customValues
      );

      if (upserts.length > 0) {
        const { error } = await supabase
          .from('contact_custom_values')
          .upsert(upserts, { onConflict: 'contact_id,custom_field_id' });
        if (error) throw error;
      }

      if (clearedFieldIds.length > 0) {
        const { error } = await supabase
          .from('contact_custom_values')
          .delete()
          .eq('contact_id', contactId)
          .in('custom_field_id', clearedFieldIds);
        if (error) throw error;
      }

      toast.success(t('toastCustomFieldsSaved'));
      flashSavedIndicator(inlineEditingField ?? 'custom');
    } catch {
      toast.error(t('toastCustomFieldsFailed'));
    }
    setSavingCustom(false);
    setInlineEditingField(null);
  }

  async function handleSendTemplate(
    template: MessageTemplate,
    values: TemplateSendValues,
  ) {
    if (!contactId) return;
    setSendingTemplate(true);
    try {
      const result = await sendContactTemplate(contactId, template, values);
      if (!result.ok) {
        toast.error(t('toastTemplateFailed', { reason: result.reason }));
        return;
      }

      toast.success(t('toastTemplateSent', { name: template.name }));
    } catch (err) {
      const reason = err instanceof Error ? err.message : t('networkError');
      toast.error(t('toastTemplateFailed', { reason }));
    } finally {
      setSendingTemplate(false);
    }
  }

  function getInitials(name?: string | null) {
    if (!name) return '?';
    return name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full border-border bg-surface p-0 text-foreground sm:max-w-2xl"
      >
        {loading || !contact ? (
          <div className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <Skeleton className="h-8 w-full rounded-[6px]" />
            <Skeleton className="h-24 w-full rounded-[10px]" />
            <Skeleton className="h-24 w-full rounded-[10px]" />
          </div>
        ) : (
          <div className="flex h-full flex-col">
            {/* Header */}
            <SheetHeader className="border-b border-border bg-surface px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-12 border border-border bg-surface-muted">
                    <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
                      {getInitials(contact.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-base font-semibold tracking-[-0.01em] text-foreground">
                      {contact.name || t('unnamed')}
                    </SheetTitle>
                    <SheetDescription className="mt-0.5 text-xs text-text-secondary">
                      {t('contactDetailsDesc')}
                    </SheetDescription>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                      <button
                        type="button"
                        onClick={copyPhone}
                        className="inline-flex cursor-pointer items-center gap-1 font-mono tabular-nums transition-colors hover:text-primary"
                      >
                        <Phone className="size-3" strokeWidth={1.5} />
                        {contactHandle(contact)}
                        {copiedPhone ? (
                          <Check className="size-3 text-primary" strokeWidth={1.5} />
                        ) : (
                          <Copy className="size-3" strokeWidth={1.5} />
                        )}
                      </button>
                      {contact.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3" strokeWidth={1.5} />
                          {contact.email}
                        </span>
                      )}
                      {contact.company && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="size-3" strokeWidth={1.5} />
                          {contact.company}
                        </span>
                      )}
                    </div>
                    <ContactReferralSourceLine
                      referralSource={contact.referral_source}
                      receivedAt={contact.referral_received_at}
                    />
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href="/inbox"
                    className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <MessageSquare className="size-3.5" strokeWidth={1.5} />
                    {t('actions.message')}
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveTab('details');
                      setInlineEditingField('name');
                    }}
                  >
                    <Pencil className="size-3.5" strokeWidth={1.5} />
                    {t('actions.edit')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setTemplatePickerOpen(true)}
                    disabled={sendingTemplate}
                  >
                    {sendingTemplate ? (
                      <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <LayoutTemplate className="size-3.5" strokeWidth={1.5} />
                    )}
                    {t('sendTemplateBtn')}
                  </Button>
                </div>
              </div>

              {contactTagIds.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {allTags
                    .filter((tag) => contactTagIds.includes(tag.id))
                    .map((tag) => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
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
            </SheetHeader>

            {/* Body: two columns on desktop (Overview + Tabbed Workspace), single column on mobile */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[240px_1fr]">
              {/* Desktop Summary Rail */}
              <aside className="hidden overflow-y-auto border-r border-border bg-background/50 p-4 lg:block">
                <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-text-tertiary">
                  {t('overview')}
                </p>
                <dl className="space-y-3 text-xs">
                  <div>
                    <dt className="text-text-tertiary">{t('phone')}</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-foreground">
                      {contact.phone || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-tertiary">{t('email')}</dt>
                    <dd className="mt-0.5 truncate text-foreground">
                      {contact.email || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-tertiary">{t('company')}</dt>
                    <dd className="mt-0.5 truncate text-foreground">
                      {contact.company || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-tertiary">{t('createdAt')}</dt>
                    <dd className="mt-0.5 tabular-nums text-foreground">
                      {new Date(contact.created_at).toLocaleDateString(locale, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </dd>
                  </div>
                </dl>
              </aside>

              {/* Tabs */}
              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="flex min-h-0 flex-1 flex-col"
              >
                <TabsList
                  variant="line"
                  className="mx-4 mt-3 w-auto justify-start overflow-x-auto border-b border-border pb-1"
                >
                  <TabsTrigger value="details">{t('tabs.details')}</TabsTrigger>
                  <TabsTrigger value="tags">{t('tabs.tags')}</TabsTrigger>
                  <TabsTrigger value="notes">{t('tabs.notes')}</TabsTrigger>
                  <TabsTrigger value="custom">{t('tabs.custom')}</TabsTrigger>
                  <TabsTrigger value="deals">{t('tabs.deals')}</TabsTrigger>
                </TabsList>

                {/* Details Tab (inline-editable on click; Enter saves, Esc cancels) */}
                <TabsContent value="details" className="flex-1 overflow-y-auto px-4 py-3">
                  <div className="space-y-3">
                    {(
                      [
                        { key: 'name', label: t('name'), value: editName, setter: setEditName, required: false },
                        { key: 'phone', label: t('phone'), value: editPhone, setter: setEditPhone, required: true },
                        { key: 'email', label: t('email'), value: editEmail, setter: setEditEmail, required: false },
                        { key: 'company', label: t('company'), value: editCompany, setter: setEditCompany, required: false },
                      ] as const
                    ).map((field) => {
                      const isEditing = inlineEditingField === field.key;
                      return (
                        <div key={field.key} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs text-text-secondary">
                              {field.label}
                              {field.required && <span className="ml-0.5 text-danger">*</span>}
                            </Label>
                            {savedIndicatorKey === 'details' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                                <Check className="size-3" strokeWidth={1.5} />
                                {t('inlineSaveHint')}
                              </span>
                            )}
                          </div>
                          {isEditing ? (
                            <Input
                              autoFocus
                              value={field.value}
                              onChange={(e) => field.setter(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void saveDetails();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setEditName(contact.name ?? '');
                                  setEditPhone(contact.phone);
                                  setEditEmail(contact.email ?? '');
                                  setEditCompany(contact.company ?? '');
                                  setInlineEditingField(null);
                                }
                              }}
                              onBlur={() => setInlineEditingField(null)}
                              className="h-8 text-sm"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setInlineEditingField(field.key)}
                              title={t('clickToEdit')}
                              className="flex h-8 w-full items-center justify-between rounded-[6px] border border-transparent bg-surface-muted/60 px-2.5 text-left text-sm text-foreground transition-colors hover:border-border hover:bg-surface-muted"
                            >
                              <span className="truncate">
                                {field.value || (
                                  <span className="text-xs text-text-tertiary">{t('clickToEdit')}</span>
                                )}
                              </span>
                              <Pencil className="size-3 shrink-0 text-text-tertiary opacity-60" strokeWidth={1.5} />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <Button
                      onClick={saveDetails}
                      disabled={savingDetails}
                      className="w-full"
                      size="sm"
                    >
                      {savingDetails ? (
                        <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <Save className="size-3.5" strokeWidth={1.5} />
                      )}
                      {t('saveChangesBtn')}
                    </Button>
                  </div>
                </TabsContent>

                {/* Tags Tab */}
                <TabsContent value="tags" className="flex-1 overflow-y-auto px-4 py-3">
                  <div className="space-y-3">
                    <p className="text-xs text-text-secondary">
                      {t('tagsTab.clickTagDesc')}
                    </p>
                    {allTags.length === 0 ? (
                      <p className="text-sm text-text-secondary">
                        {t('tagsTab.noTagsAvailable')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {allTags.map((tag) => {
                          const selected = contactTagIds.includes(tag.id);
                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => toggleTag(tag.id)}
                              disabled={savingTags}
                              className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                                selected
                                  ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface'
                                  : 'opacity-60 hover:opacity-100'
                              }`}
                              style={{
                                backgroundColor: tag.color + '18',
                                borderColor: tag.color + '40',
                                color: tag.color,
                              }}
                            >
                              {selected && <Check className="mr-1 size-3" strokeWidth={1.5} />}
                              {tag.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Notes / Timeline Tab */}
                <TabsContent value="notes" className="flex min-h-0 flex-1 flex-col px-4 py-3">
                  <div className="mb-3 space-y-2">
                    <Textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder={t('notesTab.placeholder')}
                      className="min-h-[64px] resize-none text-sm"
                    />
                    <Button
                      onClick={addNote}
                      disabled={!newNote.trim() || savingNote}
                      size="sm"
                    >
                      {savingNote ? (
                        <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <Plus className="size-3.5" strokeWidth={1.5} />
                      )}
                      {t('notesTab.save')}
                    </Button>
                  </div>

                  <div className="flex-1 space-y-2 overflow-y-auto">
                    {loadingNotes ? (
                      <div className="space-y-2">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <Skeleton key={i} className="h-16 w-full rounded-[10px]" />
                        ))}
                      </div>
                    ) : notes.length === 0 ? (
                      <p className="py-8 text-center text-sm text-text-secondary">
                        {t('notesTab.noNotes')}
                      </p>
                    ) : (
                      notes.map((note, idx) => (
                        <motion.div
                          key={note.id}
                          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            ...TRANSITION.base,
                            delay: getStaggerDelay(idx, reducedMotion),
                          }}
                          className="group rounded-[10px] border border-border bg-surface-muted/60 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="flex-1 whitespace-pre-wrap text-sm text-foreground">
                              {note.note_text}
                            </p>
                            <button
                              type="button"
                              onClick={() => deleteNote(note.id)}
                              aria-label={t('actions.delete')}
                              className="shrink-0 cursor-pointer text-text-tertiary opacity-0 transition-all hover:text-danger group-hover:opacity-100 group-focus-within:opacity-100"
                            >
                              <Trash2 className="size-3.5" strokeWidth={1.5} />
                            </button>
                          </div>
                          <p className="mt-1.5 text-xs tabular-nums text-text-secondary">
                            {new Date(note.created_at).toLocaleDateString(locale, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </motion.div>
                      ))
                    )}
                  </div>
                </TabsContent>

                {/* Custom Fields Tab (inline-editable, Enter saves, Esc cancels, 1.2s check) */}
                <TabsContent value="custom" className="flex-1 overflow-y-auto px-4 py-3">
                  {loadingCustom ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full rounded-[6px]" />
                      ))}
                    </div>
                  ) : customFields.length === 0 ? (
                    <p className="py-8 text-center text-sm text-text-secondary">
                      {t('noCustomFields')}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {customFields.map((field) => {
                        const isEditing = inlineEditingField === field.id;
                        const justSaved = savedIndicatorKey === field.id;
                        return (
                          <div key={field.id} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs capitalize text-text-secondary">
                                {field.field_name}
                              </Label>
                              {justSaved && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                                  <Check className="size-3" strokeWidth={1.5} />
                                  {t('inlineSaveHint')}
                                </span>
                              )}
                            </div>
                            {isEditing ? (
                              <Input
                                autoFocus
                                value={customValues[field.id] ?? ''}
                                onChange={(e) =>
                                  setCustomValues((prev) => ({
                                    ...prev,
                                    [field.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void saveCustomFields();
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setInlineEditingField(null);
                                  }
                                }}
                                onBlur={() => setInlineEditingField(null)}
                                placeholder={t('enterCustomField', { name: field.field_name })}
                                className="h-8 text-sm"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setInlineEditingField(field.id)}
                                className="flex h-8 w-full items-center justify-between rounded-[6px] border border-transparent bg-surface-muted/60 px-2.5 text-left text-sm text-foreground transition-colors hover:border-border hover:bg-surface-muted"
                              >
                                <span className="truncate">
                                  {customValues[field.id] || (
                                    <span className="text-xs text-text-tertiary">
                                      {t('enterCustomField', { name: field.field_name })}
                                    </span>
                                  )}
                                </span>
                                <Pencil className="size-3 shrink-0 text-text-tertiary opacity-60" strokeWidth={1.5} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      <Button
                        onClick={saveCustomFields}
                        disabled={savingCustom}
                        className="w-full"
                        size="sm"
                      >
                        {savingCustom ? (
                          <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
                        ) : (
                          <Save className="size-3.5" strokeWidth={1.5} />
                        )}
                        {t('saveCustomFieldsBtn')}
                      </Button>
                    </div>
                  )}
                </TabsContent>

                {/* Deals Tab */}
                <TabsContent value="deals" className="flex-1 overflow-y-auto px-4 py-3">
                  {loadingDeals ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full rounded-[10px]" />
                      ))}
                    </div>
                  ) : deals.length === 0 ? (
                    <p className="py-8 text-center text-xs text-text-secondary">
                      {t('dealsTab.noDeals')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {deals.map((deal, idx) => (
                        <motion.div
                          key={deal.id}
                          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            ...TRANSITION.base,
                            delay: getStaggerDelay(idx, reducedMotion),
                          }}
                          className="rounded-[10px] border border-border bg-surface-muted/60 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-foreground">
                              {deal.title}
                            </p>
                            {deal.stage && (
                              <span
                                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                                style={{
                                  backgroundColor: `${deal.stage.color}18`,
                                  color: deal.stage.color,
                                }}
                              >
                                {deal.stage.name}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums text-text-secondary">
                            <span className="flex items-center gap-1 font-medium text-primary">
                              <DollarSign className="size-3" strokeWidth={1.5} />
                              {formatCurrency(
                                deal.value ?? 0,
                                deal.currency || defaultCurrency,
                              )}
                            </span>
                            {deal.status && deal.status !== 'open' && (
                              <span
                                className={
                                  deal.status === 'won'
                                    ? 'font-medium text-success'
                                    : 'font-medium text-danger'
                                }
                              >
                                {deal.status}
                              </span>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
    <TemplatePicker
      open={templatePickerOpen}
      onOpenChange={setTemplatePickerOpen}
      onSelect={handleSendTemplate}
    />
    </>
  );
}
