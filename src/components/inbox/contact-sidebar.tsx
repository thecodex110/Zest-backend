"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { canSendMessages } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import type {
  Contact,
  ContactNote,
  CustomField,
  Deal,
  Tag,
} from "@/types";
import {
  Phone,
  Mail,
  Copy,
  Check,
  ChevronDown,
  Tag as TagIcon,
  DollarSign,
  StickyNote,
  Plus,
  X,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { getDateLocale } from "@/i18n/date-locale";
import { contactHandle } from "@/lib/whatsapp/wa-identity";
import { addContactTag, deleteContactTag } from "@/lib/contacts/tag-api";
import { planCustomValueWrites } from "@/lib/contacts/custom-value-writes";

interface ContactSidebarProps {
  contact: Contact | null;
  onClose?: () => void;
}

export function ContactSidebar({ contact, onClose }: ContactSidebarProps) {
  const tSidebar = useTranslations("Inbox.sidebar");
  const dateLocale = getDateLocale(useLocale());
  const tThread = useTranslations("Inbox.messageThread");

  const { accountId, accountRole } = useAuth();
  const canEditContact = accountRole ? canSendMessages(accountRole) : false;

  const [copied, setCopied] = useState(false);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [notes, setNotes] = useState<ContactNote[]>([]);
  const [tags, setTags] = useState<(Tag & { contact_tag_id: string })[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [savedFieldId, setSavedFieldId] = useState<string | null>(null);
  const [savingTags, setSavingTags] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  // Default open: details, tags, deals. Others (custom fields, notes) closed.
  const [openSections, setOpenSections] = useState({
    details: true,
    tags: true,
    deals: true,
    customFields: false,
    notes: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fetchContactData = useCallback(async () => {
    if (!contact) return;

    const supabase = createClient();

    const [
      dealsRes,
      notesRes,
      tagsRes,
      allTagsRes,
      fieldsRes,
      customValuesRes,
    ] = await Promise.all([
      supabase
        .from("deals")
        .select("*, stage:pipeline_stages(*)")
        .eq("contact_id", contact.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("contact_notes")
        .select("*")
        .eq("contact_id", contact.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("contact_tags")
        .select("id, tag_id, tags(*)")
        .eq("contact_id", contact.id),
      supabase.from("tags").select("*").order("name"),
      supabase.from("custom_fields").select("*").order("field_name"),
      supabase
        .from("contact_custom_values")
        .select("*")
        .eq("contact_id", contact.id),
    ]);

    if (dealsRes.data) setDeals(dealsRes.data);
    if (notesRes.data) setNotes(notesRes.data);
    if (allTagsRes.data) setAllTags(allTagsRes.data as Tag[]);
    if (tagsRes.data) {
      const mapped = tagsRes.data
        .filter((ct: Record<string, unknown>) => ct.tags)
        .map((ct: Record<string, unknown>) => ({
          ...(ct.tags as Tag),
          contact_tag_id: ct.id as string,
        }));
      setTags(mapped);
    }
    if (fieldsRes.data) setCustomFields(fieldsRes.data as CustomField[]);
    if (customValuesRes.data) {
      const map: Record<string, string> = {};
      for (const row of customValuesRes.data as {
        custom_field_id: string;
        value: string | null;
      }[]) {
        map[row.custom_field_id] = row.value ?? "";
      }
      setCustomValues(map);
    }
  }, [contact]);

  useEffect(() => {
    let active = true;
    if (!contact) return;
    const id = window.requestAnimationFrame(() => {
      if (active) {
        setEditingFieldId(null);
        void fetchContactData();
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(id);
    };
  }, [contact, fetchContactData]);

  const handleToggleTag = useCallback(
    async (tagId: string) => {
      if (!contact || savingTags) return;
      const assignedTag = tags.find((tag) => tag.id === tagId);
      setSavingTags(true);
      try {
        if (assignedTag) await deleteContactTag(contact.id, tagId);
        else await addContactTag(contact.id, tagId);
        await fetchContactData();
      } catch (error) {
        console.error("Failed to update contact tags from inbox:", error);
        toast.error(
          error instanceof Error ? error.message : tSidebar("tagUpdateFailed"),
        );
      } finally {
        setSavingTags(false);
      }
    },
    [contact, fetchContactData, savingTags, tags, tSidebar],
  );

  const handleCopyPhone = useCallback(async () => {
    const handle = contact ? contactHandle(contact) : "";
    if (!handle) return;
    await navigator.clipboard.writeText(handle);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [contact]);

  const handleSaveCustomField = useCallback(
    async (fieldId: string, rawValue: string) => {
      if (!contact || !canEditContact) return;
      const nextMap = { ...customValues, [fieldId]: rawValue };
      const { upserts, clearedFieldIds } = planCustomValueWrites(contact.id, {
        [fieldId]: rawValue,
      });

      const supabase = createClient();
      try {
        if (upserts.length > 0) {
          const { error } = await supabase
            .from("contact_custom_values")
            .upsert(upserts, { onConflict: "contact_id,custom_field_id" });
          if (error) throw error;
        }
        if (clearedFieldIds.length > 0) {
          const { error } = await supabase
            .from("contact_custom_values")
            .delete()
            .eq("contact_id", contact.id)
            .in("custom_field_id", clearedFieldIds);
          if (error) throw error;
        }

        setCustomValues(nextMap);
        setEditingFieldId(null);
        setSavedFieldId(fieldId);
        window.setTimeout(() => {
          setSavedFieldId((curr) => (curr === fieldId ? null : curr));
        }, 1200);
      } catch {
        toast.error(tSidebar("saveFieldFailed"));
      }
    },
    [canEditContact, contact, customValues, tSidebar],
  );

  const handleAddNote = useCallback(async () => {
    if (!contact || !newNote.trim() || !accountId) return;
    setAddingNote(true);

    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;

    const { data, error } = await supabase
      .from("contact_notes")
      .insert({
        contact_id: contact.id,
        account_id: accountId,
        user_id: user?.id,
        note_text: newNote.trim(),
      })
      .select()
      .single();

    if (!error && data) {
      setNotes((prev) => [data, ...prev]);
      setNewNote("");
    }
    setAddingNote(false);
  }, [contact, newNote, accountId]);

  if (!contact) {
    return (
      <div className="flex h-full w-full items-center justify-center border-l border-border bg-surface px-4 xl:w-[320px]">
        <p className="text-center text-xs text-text-secondary">
          {tThread("selectConversation")}
        </p>
      </div>
    );
  }

  const displayName = contact.name || contactHandle(contact);
  const initials = displayName.charAt(0).toUpperCase();

  return (
    <div className="flex h-full min-h-0 w-full flex-col border-l border-border bg-surface xl:w-[320px]">
      {onClose && (
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <span className="text-sm font-semibold text-foreground">
            {tSidebar("contactInfo")}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={tSidebar("closePanel")}
            className="inline-flex size-10 items-center justify-center rounded-sm text-text-secondary hover:bg-surface-muted hover:text-foreground"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="divide-y divide-border p-4">
          {/* Header Avatar & Name */}
          <div className="flex flex-col items-center pb-4 text-center">
            <Avatar className="size-14">
              {contact.avatar_url ? (
                <AvatarImage src={contact.avatar_url} alt={displayName} />
              ) : null}
              <AvatarFallback className="bg-surface-muted text-base font-semibold text-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            <h3 className="mt-2.5 text-sm font-semibold tracking-[-0.01em] text-foreground">
              {displayName}
            </h3>
            {contact.company && (
              <p className="mt-0.5 text-xs text-text-secondary">
                {contact.company}
              </p>
            )}
          </div>

          {/* Details (default open) */}
          <CollapsibleSection
            title={tSidebar("details")}
            icon={User}
            open={openSections.details}
            onToggle={() => toggleSection("details")}
          >
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={handleCopyPhone}
                className="flex min-h-[36px] w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <Phone className="size-3.5 shrink-0" strokeWidth={1.5} />
                <span className="flex-1 truncate text-left tabular-nums">
                  {contactHandle(contact)}
                </span>
                {copied ? (
                  <Check className="size-3.5 text-primary" strokeWidth={1.75} />
                ) : (
                  <Copy className="size-3.5 text-text-tertiary" strokeWidth={1.5} />
                )}
              </button>

              {contact.email && (
                <div className="flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text-secondary">
                  <Mail className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{contact.email}</span>
                </div>
              )}
            </div>
          </CollapsibleSection>

          {/* Tags (default open) */}
          <CollapsibleSection
            title={tSidebar("tags")}
            icon={TagIcon}
            open={openSections.tags}
            onToggle={() => toggleSection("tags")}
            action={
              canEditContact ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    disabled={savingTags}
                    className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium text-primary transition-colors hover:bg-primary-soft disabled:opacity-50"
                  >
                    <Plus className="size-3" strokeWidth={1.5} />
                    {tSidebar("addTags")}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-56 border-border bg-popover shadow-soft-2"
                  >
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="text-xs text-text-secondary">
                        {tSidebar("availableTags")}
                      </DropdownMenuLabel>
                      {allTags.length === 0 ? (
                        <DropdownMenuItem
                          disabled
                          className="text-xs text-text-secondary"
                        >
                          {tSidebar("noAvailableTags")}
                        </DropdownMenuItem>
                      ) : (
                        allTags.map((tag) => (
                          <DropdownMenuCheckboxItem
                            key={tag.id}
                            checked={tags.some((a) => a.id === tag.id)}
                            onCheckedChange={() => void handleToggleTag(tag.id)}
                            disabled={savingTags}
                            className="text-sm text-popover-foreground"
                          >
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: tag.color }}
                            />
                            <span className="truncate">{tag.name}</span>
                          </DropdownMenuCheckboxItem>
                        ))
                      )}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null
            }
          >
            <div className="flex flex-wrap gap-1.5">
              {tags.length === 0 ? (
                <p className="text-xs text-text-secondary">
                  {tSidebar("noTags")}
                </p>
              ) : (
                tags.map((tag) => (
                  <span
                    key={tag.contact_tag_id}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: `${tag.color}18`,
                      borderColor: `${tag.color}38`,
                      color: tag.color,
                    }}
                  >
                    <span>{tag.name}</span>
                    {canEditContact && (
                      <button
                        type="button"
                        aria-label={tSidebar("removeTag", { tag: tag.name })}
                        onClick={() => void handleToggleTag(tag.id)}
                        disabled={savingTags}
                        className="rounded-full opacity-75 transition-opacity hover:opacity-100"
                      >
                        <X className="size-3" strokeWidth={1.5} />
                      </button>
                    )}
                  </span>
                ))
              )}
            </div>
          </CollapsibleSection>

          {/* Deals (default open) */}
          <CollapsibleSection
            title={tSidebar("deals")}
            icon={DollarSign}
            open={openSections.deals}
            onToggle={() => toggleSection("deals")}
          >
            <div className="space-y-2">
              {deals.length === 0 ? (
                <p className="text-xs text-text-secondary">
                  {tSidebar("noDeals")}
                </p>
              ) : (
                deals.map((deal) => (
                  <div
                    key={deal.id}
                    className="rounded-sm border border-border bg-surface-muted/70 px-3 py-2"
                  >
                    <p className="text-xs font-medium text-foreground">
                      {deal.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-text-secondary">
                      <span className="tabular-nums font-medium">
                        {deal.currency ?? "$"}
                        {deal.value.toLocaleString()}
                      </span>
                      {deal.stage && (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: `${deal.stage.color}20`,
                            color: deal.stage.color,
                          }}
                        >
                          {deal.stage.name}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CollapsibleSection>

          {/* Custom fields (closed by default, inline-editable) */}
          <CollapsibleSection
            title={tSidebar("customFields")}
            icon={SlidersHorizontal}
            open={openSections.customFields}
            onToggle={() => toggleSection("customFields")}
          >
            {customFields.length === 0 ? (
              <p className="text-xs text-text-secondary">
                {tSidebar("noCustomFields")}
              </p>
            ) : (
              <div className="space-y-2">
                {customFields.map((field) => {
                  const currentVal = customValues[field.id] ?? "";
                  const isEditing = editingFieldId === field.id;
                  const justSaved = savedFieldId === field.id;

                  return (
                    <div key={field.id} className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-text-secondary">
                          {field.field_name}
                        </span>
                        {justSaved && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-success transition-opacity duration-300">
                            <Check className="size-3" strokeWidth={1.75} />
                            {tSidebar("savedField")}
                          </span>
                        )}
                      </div>
                      {isEditing ? (
                        <Input
                          autoFocus
                          value={editingDraft}
                          onChange={(e) => setEditingDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveCustomField(field.id, editingDraft);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingFieldId(null);
                            }
                          }}
                          onBlur={() => setEditingFieldId(null)}
                          className="h-7 text-xs"
                        />
                      ) : (
                        <button
                          type="button"
                          disabled={!canEditContact}
                          onClick={() => {
                            setEditingFieldId(field.id);
                            setEditingDraft(currentVal);
                          }}
                          className="flex min-h-[28px] w-full items-center rounded-sm px-2 py-1 text-left text-xs text-foreground transition-colors hover:bg-surface-muted disabled:cursor-default disabled:hover:bg-transparent"
                        >
                          <span
                            className={cn(
                              "truncate",
                              !currentVal && "text-text-tertiary italic",
                            )}
                          >
                            {currentVal || tSidebar("emptyField")}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CollapsibleSection>

          {/* Notes (closed by default) */}
          <CollapsibleSection
            title={tSidebar("notes")}
            icon={StickyNote}
            open={openSections.notes}
            onToggle={() => toggleSection("notes")}
          >
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder={tSidebar("addNotePlaceholder")}
                  rows={2}
                  className="flex-1 resize-none rounded-sm border border-input bg-surface-muted px-2.5 py-1.5 text-xs text-foreground placeholder:text-text-tertiary outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
                />
                <Button
                  size="icon"
                  className="size-9 shrink-0"
                  onClick={handleAddNote}
                  disabled={!newNote.trim() || addingNote}
                  loading={addingNote}
                  aria-label={tSidebar("notes")}
                >
                  <Plus className="size-3.5" strokeWidth={1.5} />
                </Button>
              </div>

              <div className="space-y-1.5">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-sm border border-border bg-surface-muted/70 px-2.5 py-2"
                  >
                    <p className="whitespace-pre-wrap text-xs text-foreground">
                      {note.note_text}
                    </p>
                    <p className="mt-1 text-[10px] tabular-nums text-text-tertiary">
                      {format(new Date(note.created_at), "PP HH:mm", {
                        locale: dateLocale,
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </CollapsibleSection>
        </div>
      </ScrollArea>
    </div>
  );
}

function CollapsibleSection({
  title,
  icon: Icon,
  open,
  onToggle,
  action,
  children,
}: {
  title: string;
  icon: typeof User;
  open: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex flex-1 items-center gap-1.5 py-1 text-left text-[11px] font-medium tracking-wider text-text-secondary uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
        >
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
              open ? "rotate-0" : "-rotate-90",
            )}
            strokeWidth={1.5}
          />
          <Icon className="size-3 shrink-0" strokeWidth={1.5} />
          <span>{title}</span>
        </button>
        {action}
      </div>

      {/* Smooth CSS grid-rows collapse without height:auto jank */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="pt-2">{children}</div>
        </div>
      </div>
    </div>
  );
}
