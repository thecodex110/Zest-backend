"use client";

import { memo, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { LayoutGroup, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import {
  CONVERSATION_SELECT,
  matchesContactFilters,
  normalizeConversations,
} from "@/lib/inbox/conversations";
import { applyInboxFilter, type InboxFilter } from "@/lib/inbox/inbox-filters";
import { cn } from "@/lib/utils";
import type { Conversation, ConversationStatus, Profile, Tag } from "@/types";
import { Search, ChevronDown, X, SquarePen, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { getDateLocale } from "@/i18n/date-locale";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/dashboard/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GatedButton } from "@/components/ui/gated-button";
import { useCan } from "@/hooks/use-can";
import { useAuth } from "@/hooks/use-auth";
import { SPRING, STAGGER, TRANSITION, useReducedMotion } from "@/lib/motion";

const MAX_LAYOUT_ANIMATED_ROWS = 30;

interface ConversationListProps {
  activeConversationId: string | null;
  onSelect: (conversation: Conversation) => void;
  conversations: Conversation[];
  onConversationsLoaded: (conversations: Conversation[]) => void;
  resyncToken?: number;
  initialFilter?: InboxFilter;
  onNewConversation?: () => void;
}

const STATUS_DOTS: Record<ConversationStatus, string> = {
  open: "bg-success",
  pending: "bg-warning",
  closed: "bg-text-tertiary",
};

export function ConversationList({
  activeConversationId,
  onSelect,
  conversations,
  onConversationsLoaded,
  resyncToken = 0,
  initialFilter = "all",
  onNewConversation,
}: ConversationListProps) {
  const t = useTranslations("Inbox.conversationList");
  const tGate = useTranslations("GatedButton");
  const canSend = useCan("send-messages");
  const { user, loading: authLoading } = useAuth();
  const reducedMotion = useReducedMotion();

  const FILTER_OPTIONS: { label: string; value: InboxFilter }[] = useMemo(
    () => [
      { label: t("filterAll"), value: "all" },
      { label: t("filterUnread"), value: "unread" },
      { label: t("filterWaiting"), value: "waiting" },
      { label: t("filterUnassigned"), value: "unassigned" },
      { label: t("filterExpiring"), value: "expiring" },
      { label: t("filterOpen"), value: "open" },
      { label: t("filterPending"), value: "pending" },
      { label: t("filterClosed"), value: "closed" },
    ],
    [t],
  );

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<InboxFilter>(initialFilter);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [tags, setTags] = useState<Tag[]>([]);
  const [profilesByUserId, setProfilesByUserId] = useState<Map<string, Profile>>(
    () => new Map(),
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);

  const listboxRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hasLoadedOnceRef = useRef(false);
  const prevOrderRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const onConversationsLoadedRef = useRef(onConversationsLoaded);
  useEffect(() => {
    onConversationsLoadedRef.current = onConversationsLoaded;
  });

  useEffect(() => {
    if (authLoading || !user) return;
    const supabase = createClient();
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select(CONVERSATION_SELECT)
        .order("last_message_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        console.error("Failed to fetch conversations:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        setLoading(false);
        return;
      }

      hasLoadedOnceRef.current = true;
      onConversationsLoadedRef.current(normalizeConversations(data ?? []));
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, resyncToken]);

  useEffect(() => {
    if (authLoading || !user) return;
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const [tagsRes, profilesRes] = await Promise.all([
        supabase.from("tags").select("*").order("name"),
        supabase.from("profiles").select("*"),
      ]);
      if (cancelled) return;
      if (tagsRes.data) setTags(tagsRes.data as Tag[]);
      if (profilesRes.data) {
        const map = new Map<string, Profile>();
        for (const p of profilesRes.data as Profile[]) {
          map.set(p.user_id, p);
        }
        setProfilesByUserId(map);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  const companies = useMemo(() => {
    const set = new Set<string>();
    for (const c of conversations) {
      const co = c.contact?.company?.trim();
      if (co) set.add(co);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [conversations]);

  const tagsById = useMemo(() => {
    const map = new Map<string, Tag>();
    for (const tag of tags) map.set(tag.id, tag);
    return map;
  }, [tags]);

  const filtered = useMemo(() => {
    const sorted = [...conversations].sort((a, b) => {
      const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
      const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
      return tb - ta;
    });
    return applyInboxFilter(sorted, filter, now).filter((conv) => {
      if (
        !matchesContactFilters(conv, {
          tagIds: selectedTagIds,
          company: selectedCompany,
        })
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const name = conv.contact?.name?.toLowerCase() ?? "";
        const phone = conv.contact?.phone?.toLowerCase() ?? "";
        const username = conv.contact?.wa_username?.toLowerCase() ?? "";
        const preview = conv.last_message_text?.toLowerCase() ?? "";
        if (
          !name.includes(q) &&
          !phone.includes(q) &&
          !username.includes(q) &&
          !preview.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [conversations, filter, search, selectedTagIds, selectedCompany, now]);

  // Track which top-30 rows actually shifted position so we only apply
  // layout animation to rows whose index changed.
  const [movedIds, setMovedIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const prev = prevOrderRef.current;
    const next = new Map<string, number>();
    const changed = new Set<string>();

    filtered.forEach((conv, idx) => {
      next.set(conv.id, idx);
      if (idx < MAX_LAYOUT_ANIMATED_ROWS && prev.size > 0) {
        const prevIdx = prev.get(conv.id);
        if (prevIdx !== undefined && prevIdx !== idx) {
          changed.add(conv.id);
        } else if (prevIdx === undefined && idx === 0) {
          changed.add(conv.id);
        }
      }
    });

    prevOrderRef.current = next;
    if (changed.size > 0) {
      const id = window.requestAnimationFrame(() => setMovedIds(changed));
      return () => window.cancelAnimationFrame(id);
    }
  }, [filtered]);

  const toggleTag = useCallback((tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  }, []);

  const clearContactFilters = useCallback(() => {
    setSelectedTagIds([]);
    setSelectedCompany(null);
  }, []);

  const hasContactFilters =
    selectedTagIds.length > 0 || selectedCompany !== null;

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
    },
    [],
  );

  const handleSelect = useCallback(
    (conv: Conversation) => {
      onSelect(conv);
    },
    [onSelect],
  );

  const handleListKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!filtered.length) return;
      let nextIdx: number | null = null;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        nextIdx = Math.min(filtered.length - 1, focusedIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        nextIdx = Math.max(0, focusedIndex - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        nextIdx = 0;
      } else if (e.key === "End") {
        e.preventDefault();
        nextIdx = filtered.length - 1;
      }

      if (nextIdx !== null) {
        setFocusedIndex(nextIdx);
        const targetConv = filtered[nextIdx];
        if (targetConv) {
          itemRefs.current.get(targetConv.id)?.focus();
        }
      }
    },
    [filtered, focusedIndex],
  );

  const isLoading = authLoading || (Boolean(user) && loading);

  return (
    <div className="flex h-full min-h-0 w-full flex-col border-r border-border bg-surface md:w-[360px]">
      {/* Search + Filter header */}
      <div className="shrink-0 space-y-2 border-b border-border p-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-tertiary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={handleSearchChange}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-9 pr-8 pl-8 md:h-8"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("clearSearch")}
                className="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-text-tertiary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
              >
                <X className="size-3.5" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
          {onNewConversation && (
            <GatedButton
              variant="outline"
              size="icon"
              canAct={canSend}
              gateReason={tGate("reasons.sendMessages")}
              title={t("newMessage")}
              aria-label={t("newMessage")}
              onClick={onNewConversation}
              className="size-11 shrink-0 md:size-8"
            >
              <SquarePen className="size-4" strokeWidth={1.5} />
            </GatedButton>
          )}
        </div>

        {/* Filter tabs with sliding indicator */}
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as InboxFilter)}
          className="w-full"
        >
          <div className="-mx-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsList className="w-max min-w-full justify-start">
              {FILTER_OPTIONS.map((opt) => (
                <TabsTrigger
                  key={opt.value}
                  value={opt.value}
                  className="flex-none px-2.5 text-xs"
                >
                  {opt.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>

        {/* Secondary contact filters (Tags, Company) */}
        {(tags.length > 0 || companies.length > 0 || hasContactFilters) && (
          <div className="flex flex-wrap items-center gap-1">
            {tags.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    "inline-flex h-7 items-center justify-center gap-1 rounded-sm px-2 text-xs transition-colors hover:bg-surface-muted",
                    selectedTagIds.length > 0
                      ? "bg-primary-soft text-primary"
                      : "text-text-secondary hover:text-foreground",
                  )}
                >
                  {t("tags")}
                  {selectedTagIds.length > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
                      {selectedTagIds.length}
                    </span>
                  )}
                  <ChevronDown className="size-3" strokeWidth={1.5} />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="max-h-64 w-56 border-border bg-popover shadow-soft-2"
                >
                  {tags.map((tag) => (
                    <DropdownMenuCheckboxItem
                      key={tag.id}
                      checked={selectedTagIds.includes(tag.id)}
                      onCheckedChange={() => toggleTag(tag.id)}
                      className="text-sm text-popover-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="truncate">{tag.name}</span>
                      </span>
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {companies.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    "inline-flex h-7 max-w-40 items-center justify-center gap-1 rounded-sm px-2 text-xs transition-colors hover:bg-surface-muted",
                    selectedCompany
                      ? "bg-primary-soft text-primary"
                      : "text-text-secondary hover:text-foreground",
                  )}
                >
                  <span className="truncate">
                    {selectedCompany ?? t("company")}
                  </span>
                  <ChevronDown className="size-3 shrink-0" strokeWidth={1.5} />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="max-h-64 w-56 border-border bg-popover shadow-soft-2"
                >
                  <DropdownMenuItem
                    onClick={() => setSelectedCompany(null)}
                    className={cn(
                      "text-sm",
                      selectedCompany === null
                        ? "text-primary"
                        : "text-popover-foreground",
                    )}
                  >
                    {t("allCompanies")}
                  </DropdownMenuItem>
                  {companies.map((co) => (
                    <DropdownMenuItem
                      key={co}
                      onClick={() => setSelectedCompany(co)}
                      className={cn(
                        "text-sm",
                        selectedCompany === co
                          ? "text-primary"
                          : "text-popover-foreground",
                      )}
                    >
                      <span className="truncate">{co}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {hasContactFilters && (
              <div className="flex flex-wrap items-center gap-1">
                {selectedTagIds.map((id) => {
                  const tag = tagsById.get(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleTag(id)}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-foreground hover:bg-border/60"
                    >
                      <span
                        className="size-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: tag?.color ?? "var(--text-tertiary)",
                        }}
                      />
                      <span className="max-w-24 truncate">
                        {tag?.name ?? t("tags")}
                      </span>
                      <X className="size-3" strokeWidth={1.5} />
                    </button>
                  );
                })}
                {selectedCompany && (
                  <button
                    type="button"
                    onClick={() => setSelectedCompany(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-foreground hover:bg-border/60"
                  >
                    <span className="max-w-24 truncate">{selectedCompany}</span>
                    <X className="size-3" strokeWidth={1.5} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearContactFilters}
                  className="px-1 text-[11px] text-text-secondary hover:text-foreground"
                >
                  {t("clearAll")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Conversation list body */}
      <ScrollArea className="min-h-0 flex-1">
        {isLoading ? (
          <div className="space-y-1 p-2" aria-busy="true">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-sm px-2.5 py-2.5">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-2.5 w-10" />
                  </div>
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              illustration={
                <MessageSquare
                  className="size-8 text-text-tertiary"
                  strokeWidth={1.5}
                />
              }
              title={t("noConversations")}
              description={t("emptyHint")}
              className="border-dashed py-10 shadow-none"
            />
          </div>
        ) : (
          <LayoutGroup id="inbox-conversation-list">
            <div
              ref={listboxRef}
              role="listbox"
              aria-label={t("searchPlaceholder")}
              onKeyDown={handleListKeyDown}
              className="flex flex-col divide-y divide-border/50"
            >
              {filtered.map((conv, idx) => {
                const assignee = conv.assigned_agent_id
                  ? profilesByUserId.get(conv.assigned_agent_id) ?? null
                  : null;
                const shouldAnimateLayout =
                  !reducedMotion &&
                  idx < MAX_LAYOUT_ANIMATED_ROWS &&
                  movedIds.has(conv.id);

                return (
                  <ConversationItem
                    key={conv.id}
                    conversation={conv}
                    index={idx}
                    isActive={conv.id === activeConversationId}
                    isMoved={shouldAnimateLayout}
                    animateInitial={!reducedMotion && idx < STAGGER.maxItems}
                    assignee={assignee}
                    onSelect={handleSelect}
                    onFocus={() => setFocusedIndex(idx)}
                    itemRef={(el) => {
                      if (el) itemRefs.current.set(conv.id, el);
                      else itemRefs.current.delete(conv.id);
                    }}
                    reducedMotion={reducedMotion}
                    t={t}
                  />
                );
              })}
            </div>
          </LayoutGroup>
        )}
      </ScrollArea>
    </div>
  );
}

interface ConversationItemProps {
  conversation: Conversation;
  index: number;
  isActive: boolean;
  isMoved: boolean;
  animateInitial: boolean;
  assignee: Profile | null;
  onSelect: (conversation: Conversation) => void;
  onFocus: () => void;
  itemRef: (el: HTMLButtonElement | null) => void;
  reducedMotion: boolean;
  t: ReturnType<typeof useTranslations>;
}

const ConversationItem = memo(function ConversationItem({
  conversation,
  index,
  isActive,
  isMoved,
  animateInitial,
  assignee,
  onSelect,
  onFocus,
  itemRef,
  reducedMotion,
  t,
}: ConversationItemProps) {
  const dateLocale = getDateLocale(useLocale());
  const contact = conversation.contact;
  const displayName = contact?.name || contact?.phone || t("unknown");
  const initials = displayName.charAt(0).toUpperCase();
  const isUnread = conversation.unread_count > 0;

  const timeAgo = conversation.last_message_at
    ? formatDistanceToNow(new Date(conversation.last_message_at), {
        locale: dateLocale,
        addSuffix: false,
      })
    : "";

  const assigneeInitial =
    assignee?.full_name?.charAt(0)?.toUpperCase() ??
    assignee?.email?.charAt(0)?.toUpperCase() ??
    null;

  return (
    <motion.button
      ref={itemRef}
      type="button"
      role="option"
      aria-selected={isActive}
      aria-current={isActive ? "true" : undefined}
      layout={isMoved ? "position" : false}
      initial={
        isMoved
          ? { opacity: 0, y: -12 }
          : animateInitial
            ? { opacity: 0 }
            : false
      }
      animate={{ opacity: 1, y: 0 }}
      transition={
        isMoved
          ? TRANSITION.fast
          : animateInitial
            ? { duration: 0.15, delay: Math.min(index, STAGGER.maxItems) * STAGGER.delay }
            : { duration: 0 }
      }
      onFocus={onFocus}
      onClick={() => onSelect(conversation)}
      className={cn(
        "relative flex min-h-[58px] w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none focus-visible:ring-inset",
        isActive
          ? "bg-primary-soft"
          : "bg-transparent hover:bg-surface-muted",
      )}
    >
      {/* 2px left accent bar animated across active selection */}
      {isActive ? (
        <motion.span
          layoutId={reducedMotion ? undefined : "conv-selected-bar"}
          transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-0.5 bg-primary"
        />
      ) : null}

      <Avatar className="mt-0.5 size-9 shrink-0">
        {contact?.avatar_url ? (
          <AvatarImage src={contact.avatar_url} alt={displayName} />
        ) : null}
        <AvatarFallback className="bg-surface-muted text-xs font-medium text-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate text-[0.8125rem] text-foreground",
              isUnread ? "font-semibold" : "font-medium",
            )}
          >
            {displayName}
          </span>
          <span
            className={cn(
              "shrink-0 text-[11px] tabular-nums",
              isUnread ? "font-medium text-primary" : "text-text-tertiary",
            )}
          >
            {timeAgo}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="truncate text-xs text-text-secondary">
            {conversation.last_message_text || t("noMessagesYet")}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            {isUnread && (
              <motion.span
                key={conversation.unread_count}
                initial={reducedMotion ? false : { scale: 0.72, opacity: 0.8 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING.snappy}
                className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground"
              >
                {conversation.unread_count > 99
                  ? "99+"
                  : conversation.unread_count}
              </motion.span>
            )}
            {assignee && assigneeInitial ? (
              <Avatar className="size-4" title={assignee.full_name}>
                {assignee.avatar_url ? (
                  <AvatarImage
                    src={assignee.avatar_url}
                    alt={assignee.full_name}
                  />
                ) : null}
                <AvatarFallback className="bg-surface-muted text-[9px] font-semibold text-text-secondary">
                  {assigneeInitial}
                </AvatarFallback>
              </Avatar>
            ) : null}
            <span
              className={cn(
                "size-2 shrink-0 rounded-full",
                STATUS_DOTS[conversation.status],
              )}
              title={conversation.status}
              aria-label={conversation.status}
            />
          </div>
        </div>
      </div>
    </motion.button>
  );
});
