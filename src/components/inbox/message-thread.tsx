"use client";

import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePresence } from "@/hooks/use-presence";
import { PresenceDot } from "@/components/presence/presence-dot";
import { presenceLabel } from "@/lib/presence";
import { cn } from "@/lib/utils";
import type {
  Conversation,
  Message,
  MessageReaction,
  Contact,
  ConversationStatus,
  MessageTemplate,
  Profile,
  InteractiveMessagePayload,
} from "@/types";
import {
  MessageSquare,
  ChevronDown,
  UserPlus,
  Check,
  ArrowLeft,
  ArrowDown,
  RefreshCw,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/dashboard/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MessageBubble } from "./message-bubble";
import { MessageActions } from "./message-actions";
import { MediaLightbox } from "./media-lightbox";
import { collectMediaGallery } from "@/lib/media/gallery";
import {
  MessageComposer,
  CHAT_MEDIA_BUCKET,
  type SendMediaPayload,
} from "./message-composer";
import { SessionWindowBar } from "./session-window-bar";
import { TemplatePicker } from "./template-picker";
import { AiThreadBanner } from "./ai-thread-banner";
import { buildReplyPreview } from "./reply-quote";
import {
  renderTemplateBody,
  templateHeaderMediaUrl,
} from "@/lib/whatsapp/template-body";
import {
  matchMessageTemplate,
  templateNamesInMessages,
} from "@/lib/whatsapp/template-message-view";
import { contactHandle } from "@/lib/whatsapp/wa-identity";
import { resolveAssignmentResult } from "@/lib/inbox/assignment";
import { fetchOlderMessagePage } from "@/lib/inbox/message-history";
import {
  businessReactionOn,
  withBusinessReaction,
} from "@/lib/inbox/business-reaction";
import {
  getDaySeparatorKind,
  groupMessagesByDayAndSender,
} from "@/lib/inbox/thread-helpers";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  confirmedSendUpdate,
  isTempMessage,
  newTempMessageId,
} from "@/lib/inbox/optimistic-messages";
import { deleteAccountMedia } from "@/lib/storage/upload-media";
import { EASING, TRANSITION, useReducedMotion } from "@/lib/motion";

const MESSAGE_PAGE_SIZE = 200;

interface ReplyDraft {
  id: string;
  authorLabel: string;
  preview: string;
}

interface MessageThreadProps {
  conversation: Conversation | null;
  contact: Contact | null;
  messages: Message[];
  onMessagesLoaded: (messages: Message[], conversationId: string) => void;
  onOlderMessagesLoaded?: (messages: Message[]) => void;
  onNewMessage: (message: Message) => void;
  onUpdateMessage: (id: string, updates: Partial<Message>) => void;
  onStatusChange: (conversationId: string, status: ConversationStatus) => void;
  onAssignChange: (
    conversationId: string,
    assignedAgentId: string | null,
  ) => void;
  onBack?: () => void;
  resyncToken?: number;
  onRefresh?: () => void;
  contactPanelOpen?: boolean;
  onToggleContactPanel?: () => void;
}

function formatDateSeparator(
  dateStr: string,
  t: ReturnType<typeof useTranslations>,
  locale: string,
): string {
  const date = new Date(dateStr);
  const { kind } = getDaySeparatorKind(date);
  if (kind === "today") return t("today");
  if (kind === "yesterday") return t("yesterday");
  return date.toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

import { useLocale, useTranslations } from "next-intl";

const STATUS_OPTIONS: {
  label: string;
  value: ConversationStatus;
  dotClass: string;
  textClass: string;
}[] = [
  { label: "Open", value: "open", dotClass: "bg-success", textClass: "text-success" },
  { label: "Pending", value: "pending", dotClass: "bg-warning", textClass: "text-warning" },
  { label: "Closed", value: "closed", dotClass: "bg-text-tertiary", textClass: "text-text-secondary" },
];

export function MessageThread({
  conversation,
  contact,
  messages,
  onMessagesLoaded,
  onOlderMessagesLoaded,
  onNewMessage,
  onUpdateMessage,
  onStatusChange,
  onAssignChange,
  onBack,
  resyncToken = 0,
  onRefresh,
  contactPanelOpen,
  onToggleContactPanel,
}: MessageThreadProps) {
  const t = useTranslations("Inbox.messageThread");
  const locale = useLocale();
  const tQuote = useTranslations("Inbox.replyQuote");
  const reducedMotion = useReducedMotion();

  const { user } = useAuth();
  const { getPresence, getRow, now } = usePresence();
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAnchorRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(
    null,
  );
  const isAtBottomRef = useRef(true);
  const [unseenCount, setUnseenCount] = useState(0);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [olderPages, setOlderPages] = useState<{
    conversationId: string;
    hasOlder: boolean;
  } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [isPaidServiceMode, setIsPaidServiceMode] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesVersion, setProfilesVersion] = useState(0);
  const [reactions, setReactions] = useState<MessageReaction[]>([]);
  const [sentTemplates, setSentTemplates] = useState<MessageTemplate[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyDraft | null>(null);
  const [openMedia, setOpenMedia] = useState<{
    conversationId: string;
    messageId: string;
  } | null>(null);

  // Track which message IDs arrived AFTER the initial load of this conversation.
  // Never animate initial history load or conversation switch.
  const loadedConvIdRef = useRef<string | null>(null);
  const knownMessageIdsRef = useRef<Set<string>>(new Set());
  const [animatedNewIds, setAnimatedNewIds] = useState<Set<string>>(() => new Set());

  const sentTemplateNames = useMemo(
    () => templateNamesInMessages(messages).join("\n"),
    [messages],
  );

  useEffect(() => {
    if (!user || !sentTemplateNames) return;

    const supabase = createClient();
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .in("name", sentTemplateNames.split("\n"));

      if (cancelled) return;
      if (error) {
        console.error("Failed to fetch sent templates:", error);
        return;
      }
      setSentTemplates((data as MessageTemplate[]) ?? []);
    })();

    return () => {
      cancelled = true;
    };
  }, [user, sentTemplateNames]);

  const handleRefreshClick = useCallback(() => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    onRefresh();
    setTimeout(() => setIsRefreshing(false), 600);
  }, [onRefresh]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const supabase = createClient();
    supabase
      .from("profiles")
      .select("*")
      .order("full_name")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Failed to fetch profiles:", error);
          return;
        }
        setProfiles((data as Profile[]) ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [user, profilesVersion]);

  const lastCustomerMessageAt = useMemo(() => {
    const last = [...messages]
      .reverse()
      .find((m) => m.sender_type === "customer");
    return last?.created_at ?? null;
  }, [messages]);

  const lastOutboundMessage = useMemo(() => {
    return (
      [...messages]
        .reverse()
        .find((m) => m.sender_type === "agent" || m.sender_type === "bot") ??
      null
    );
  }, [messages]);

  const sessionExpired = useMemo(() => {
    if (!lastCustomerMessageAt) return true;
    return Date.now() - new Date(lastCustomerMessageAt).getTime() >= 24 * 3600_000;
  }, [lastCustomerMessageAt]);

  const onMessagesLoadedRef = useRef(onMessagesLoaded);
  useEffect(() => {
    onMessagesLoadedRef.current = onMessagesLoaded;
  });

  const conversationId = conversation?.id;
  const hasUnread = (conversation?.unread_count ?? 0) > 0;
  const hasOlderMessages =
    !!olderPages &&
    olderPages.conversationId === conversationId &&
    olderPages.hasOlder;

  const mediaMessageId =
    openMedia && openMedia.conversationId === conversationId
      ? openMedia.messageId
      : null;
  const handleMediaChange = useCallback(
    (messageId: string | null) => {
      setOpenMedia(
        messageId && conversationId ? { conversationId, messageId } : null,
      );
    },
    [conversationId],
  );

  // Reset per-conversation tracking on conversation switch
  useEffect(() => {
    loadedConvIdRef.current = null;
    knownMessageIdsRef.current = new Set();
    isAtBottomRef.current = true;
    const id = window.requestAnimationFrame(() => {
      setReplyTo(null);
      setUnseenCount(0);
      setAnimatedNewIds(new Set());
    });
    return () => window.cancelAnimationFrame(id);
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;

    const supabase = createClient();
    let cancelled = false;

    (async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(MESSAGE_PAGE_SIZE);

      if (cancelled) return;

      if (error) {
        console.error("Failed to fetch messages:", error);
      } else {
        const newestPage = ((data ?? []) as Message[]).slice().reverse();
        if (loadedConvIdRef.current !== conversationId) {
          loadedConvIdRef.current = conversationId;
          knownMessageIdsRef.current = new Set(newestPage.map((m) => m.id));
        }
        setOlderPages({
          conversationId,
          hasOlder: newestPage.length === MESSAGE_PAGE_SIZE,
        });
        onMessagesLoadedRef.current(newestPage, conversationId);
      }

      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [conversationId, resyncToken]);

  const loadOlderMessages = useCallback(async () => {
    const oldest = messages.find((m) => !isTempMessage(m));
    if (!conversationId || !oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const { data, error } = await fetchOlderMessagePage(
        createClient(),
        conversationId,
        oldest,
        MESSAGE_PAGE_SIZE,
      );
      if (error) {
        console.error("Failed to fetch older messages:", error);
        toast.error(t("loadOlderFailed"));
        return;
      }
      const olderPage = ((data ?? []) as Message[]).slice().reverse();
      olderPage.forEach((m) => knownMessageIdsRef.current.add(m.id));
      setOlderPages({
        conversationId,
        hasOlder: olderPage.length === MESSAGE_PAGE_SIZE,
      });
      const knownIds = new Set(messages.map((m) => m.id));
      const el = scrollRef.current;
      if (el && olderPage.some((m) => !knownIds.has(m.id))) {
        scrollAnchorRef.current = {
          scrollHeight: el.scrollHeight,
          scrollTop: el.scrollTop,
        };
      }
      onOlderMessagesLoaded?.(olderPage);
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, loadingOlder, messages, onOlderMessagesLoaded, t]);

  useEffect(() => {
    if (!conversationId) {
      const id = window.requestAnimationFrame(() => setReactions([]));
      return () => window.cancelAnimationFrame(id);
    }
    const supabase = createClient();
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("message_reactions")
        .select("*")
        .eq("conversation_id", conversationId);
      if (cancelled) return;
      if (error) {
        console.error("Failed to fetch reactions:", error);
        return;
      }
      setReactions((data as MessageReaction[]) ?? []);
    })();

    return () => {
      cancelled = true;
    };
  }, [conversationId, resyncToken]);

  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`reactions:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "message_reactions",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as MessageReaction;
          setReactions((prev) => {
            if (prev.some((r) => r.id === row.id)) return prev;
            const tempIdx = prev.findIndex(
              (r) =>
                r.id.startsWith("temp-") &&
                r.message_id === row.message_id &&
                r.actor_type === row.actor_type &&
                r.actor_id === row.actor_id,
            );
            if (tempIdx >= 0) {
              const copy = prev.slice();
              copy[tempIdx] = row;
              return copy;
            }
            return [...prev, row];
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "message_reactions",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as MessageReaction;
          setReactions((prev) => prev.map((r) => (r.id === row.id ? row : r)));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "message_reactions",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const old = payload.old as Partial<MessageReaction>;
          if (!old?.id) return;
          setReactions((prev) => prev.filter((r) => r.id !== old.id));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !hasUnread) return;
    const supabase = createClient();
    supabase
      .from("conversations")
      .update({ unread_count: 0 })
      .eq("id", conversationId)
      .then(({ error }) => {
        if (error) console.error("Failed to reset unread_count:", error);
      });
  }, [conversationId, hasUnread]);

  // Detect newly arrived messages after initial load + manage smart scroll.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const anchor = scrollAnchorRef.current;
    scrollAnchorRef.current = null;
    if (anchor) {
      el.scrollTop = el.scrollHeight - anchor.scrollHeight + anchor.scrollTop;
      return;
    }

    if (
      conversationId &&
      loadedConvIdRef.current === conversationId &&
      messages.length > 0
    ) {
      const newlyArrived: Message[] = [];
      for (const m of messages) {
        if (!knownMessageIdsRef.current.has(m.id)) {
          knownMessageIdsRef.current.add(m.id);
          newlyArrived.push(m);
        }
      }

      if (newlyArrived.length > 0) {
        const hasOwnSend = newlyArrived.some((m) => isTempMessage(m));
        const rafId = window.requestAnimationFrame(() => {
          setAnimatedNewIds((prev) => {
            const next = new Set(prev);
            for (const m of newlyArrived) next.add(m.id);
            return next;
          });
          if (!isAtBottomRef.current && !hasOwnSend) {
            setUnseenCount((n) => n + newlyArrived.length);
          }
        });

        if (isAtBottomRef.current || hasOwnSend) {
          el.scrollTop = el.scrollHeight;
        }
        return () => window.cancelAnimationFrame(rafId);
      }
    }

    if (isAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, conversationId]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    isAtBottomRef.current = atBottom;
    if (atBottom && unseenCount > 0) {
      setUnseenCount(0);
    }
  }, [unseenCount]);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    isAtBottomRef.current = true;
    setUnseenCount(0);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion]);

  const handleJumpToReply = useCallback(
    (targetId: string) => {
      const node = document.getElementById(`msg-${targetId}`);
      if (!node) return;
      node.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
      });
      setHighlightedId(targetId);
      window.setTimeout(() => {
        setHighlightedId((curr) => (curr === targetId ? null : curr));
      }, 600);
    },
    [reducedMotion],
  );

  const handleSend = useCallback(
    async (text: string, replyToId?: string) => {
      if (!conversation) return;

      const tempId = newTempMessageId();
      const optimisticMsg: Message = {
        id: tempId,
        conversation_id: conversation.id,
        sender_type: "agent",
        content_type: "text",
        content_text: text,
        status: "sending",
        created_at: new Date().toISOString(),
        reply_to_message_id: replyToId,
      };
      onNewMessage(optimisticMsg);
      setReplyTo(null);

      try {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversation.id,
            message_type: "text",
            content_text: text,
            reply_to_message_id: replyToId,
          }),
        });

        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          const reason = payload?.error || `HTTP ${res.status}`;
          console.error("Failed to send message:", reason);
          toast.error(t("sendFailed", { reason }));
          onUpdateMessage(tempId, { status: "failed" });
          return;
        }

        onUpdateMessage(tempId, confirmedSendUpdate(payload));
      } catch (err) {
        console.error("Failed to send message:", err);
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("sendFailed", { reason }));
        onUpdateMessage(tempId, { status: "failed" });
      }
    },
    [conversation, onNewMessage, onUpdateMessage, t],
  );

  const handleRetryMessage = useCallback(
    async (failedMsg: Message) => {
      if (!conversation || failedMsg.content_type !== "text" || !failedMsg.content_text) {
        return;
      }
      onUpdateMessage(failedMsg.id, {
        status: "sending",
        error_title: undefined,
        error_details: undefined,
      });

      try {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversation.id,
            message_type: "text",
            content_text: failedMsg.content_text,
            reply_to_message_id: failedMsg.reply_to_message_id,
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          const reason = payload?.error || `HTTP ${res.status}`;
          toast.error(t("sendFailed", { reason }));
          onUpdateMessage(failedMsg.id, { status: "failed" });
          return;
        }
        onUpdateMessage(failedMsg.id, confirmedSendUpdate(payload));
      } catch (err) {
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("sendFailed", { reason }));
        onUpdateMessage(failedMsg.id, { status: "failed" });
      }
    },
    [conversation, onUpdateMessage, t],
  );

  const handleSendMedia = useCallback(
    async (payload: SendMediaPayload) => {
      if (!conversation) return;

      const contentText =
        payload.kind === "document"
          ? payload.caption || payload.filename || t("documentFallback")
          : payload.caption;

      const tempId = newTempMessageId();
      const optimisticMsg: Message = {
        id: tempId,
        conversation_id: conversation.id,
        sender_type: "agent",
        content_type: payload.kind,
        content_text: contentText,
        media_url: payload.mediaUrl,
        status: "sending",
        created_at: new Date().toISOString(),
        reply_to_message_id: payload.replyToId,
      };
      onNewMessage(optimisticMsg);
      setReplyTo(null);

      try {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversation.id,
            message_type: payload.kind,
            media_url: payload.mediaUrl,
            content_text: contentText,
            filename: payload.filename,
            reply_to_message_id: payload.replyToId,
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const reason = data?.error || `HTTP ${res.status}`;
          console.error("Failed to send media:", reason);
          toast.error(t("sendFailed", { reason }));
          onUpdateMessage(tempId, { status: "failed" });
          void deleteAccountMedia(CHAT_MEDIA_BUCKET, payload.path).catch(() => {});
          return;
        }

        onUpdateMessage(tempId, confirmedSendUpdate(data));
      } catch (err) {
        console.error("Failed to send media:", err);
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("sendFailed", { reason }));
        onUpdateMessage(tempId, { status: "failed" });
        void deleteAccountMedia(CHAT_MEDIA_BUCKET, payload.path).catch(() => {});
      }
    },
    [conversation, onNewMessage, onUpdateMessage, t],
  );

  const handleSendInteractive = useCallback(
    async (payload: InteractiveMessagePayload, replyToId?: string) => {
      if (!conversation) return;

      const tempId = newTempMessageId();
      const optimisticMsg: Message = {
        id: tempId,
        conversation_id: conversation.id,
        sender_type: "agent",
        content_type: "interactive",
        content_text: payload.body,
        interactive_payload: payload,
        status: "sending",
        created_at: new Date().toISOString(),
        reply_to_message_id: replyToId,
      };
      onNewMessage(optimisticMsg);

      try {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversation.id,
            message_type: "interactive",
            interactive_payload: payload,
            reply_to_message_id: replyToId,
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const reason = data?.error || `HTTP ${res.status}`;
          console.error("Failed to send interactive message:", reason);
          toast.error(t("sendFailed", { reason }));
          onUpdateMessage(tempId, { status: "failed" });
          return;
        }

        onUpdateMessage(tempId, confirmedSendUpdate(data));
      } catch (err) {
        console.error("Failed to send interactive message:", err);
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("sendFailed", { reason }));
        onUpdateMessage(tempId, { status: "failed" });
      }
    },
    [conversation, onNewMessage, onUpdateMessage, t],
  );

  const handleStatusChange = useCallback(
    async (status: ConversationStatus) => {
      if (!conversation) return;

      const supabase = createClient();
      await supabase
        .from("conversations")
        .update({ status })
        .eq("id", conversation.id);

      onStatusChange(conversation.id, status);
    },
    [conversation, onStatusChange],
  );

  const handleOpenTemplates = useCallback(() => {
    setTemplateModalOpen(true);
  }, []);

  const handleSendTemplate = useCallback(
    async (
      template: MessageTemplate,
      values: {
        body: string[];
        headerText?: string;
        buttonParams?: Record<number, string>;
      },
    ) => {
      if (!conversation) return;

      const renderedBody = renderTemplateBody(template.body_text, values.body);
      const tempId = newTempMessageId();

      const optimisticMsg: Message = {
        id: tempId,
        conversation_id: conversation.id,
        sender_type: "agent",
        content_type: "template",
        content_text: renderedBody,
        media_url: templateHeaderMediaUrl(template) ?? undefined,
        template_name: template.name,
        status: "sending",
        created_at: new Date().toISOString(),
      };
      onNewMessage(optimisticMsg);

      try {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: conversation.id,
            message_type: "template",
            template_name: template.name,
            template_language: template.language,
            template_message_params: {
              body: values.body,
              headerText: values.headerText,
              buttonParams: values.buttonParams,
            },
            template_params: values.body,
            content_text: renderedBody,
          }),
        });

        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          const reason = payload?.error || `HTTP ${res.status}`;
          console.error("Failed to send template:", reason);
          toast.error(t("sendTemplateFailed", { reason }));
          onUpdateMessage(tempId, { status: "failed" });
          return;
        }

        onUpdateMessage(tempId, confirmedSendUpdate(payload));
      } catch (err) {
        console.error("Failed to send template:", err);
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("sendTemplateFailed", { reason }));
        onUpdateMessage(tempId, { status: "failed" });
      }
    },
    [conversation, onNewMessage, onUpdateMessage, t],
  );

  const messagesById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const mediaGallery = useMemo(() => collectMediaGallery(messages), [messages]);

  const reactionsByMessageId = useMemo(() => {
    const map = new Map<string, MessageReaction[]>();
    for (const r of reactions) {
      const bucket = map.get(r.message_id);
      if (bucket) bucket.push(r);
      else map.set(r.message_id, [r]);
    }
    return map;
  }, [reactions]);

  const contactDisplayName =
    contact?.name || (contact ? contactHandle(contact) : "") || t("customer");

  const authorLabelFor = useCallback(
    (m: Message): string => {
      const isAgentMsg = m.sender_type === "agent" || m.sender_type === "bot";
      return isAgentMsg ? t("you") : contactDisplayName;
    },
    [contactDisplayName, t],
  );

  const handleStartReply = useCallback(
    (msg: Message) => {
      setReplyTo({
        id: msg.id,
        authorLabel: authorLabelFor(msg),
        preview: buildReplyPreview(msg, tQuote),
      });
    },
    [authorLabelFor, tQuote],
  );

  const postReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!user?.id || !conversation) {
        console.warn("[reactions] missing user or conversation");
        return;
      }
      if (messageId.startsWith("temp-")) {
        toast.error(t("waitForSending"));
        return;
      }

      const convId = conversation.id;
      const userId = user.id;
      let snapshot: MessageReaction[] = [];

      setReactions((prev) => {
        snapshot = prev;
        return withBusinessReaction(prev, {
          messageId,
          conversationId: convId,
          userId,
          emoji,
          now: new Date(),
        });
      });

      try {
        const res = await fetch("/api/whatsapp/react", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message_id: messageId, emoji }),
        });
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error(payload?.error || `HTTP ${res.status}`);
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : t("networkError");
        toast.error(t("reactionFailed", { reason }));
        setReactions(snapshot);
      }
    },
    [conversation, user?.id, t],
  );

  const handleAssignChange = useCallback(
    async (agentId: string | null) => {
      if (!conversation) return;

      const supabase = createClient();
      const { data, error } = await supabase
        .from("conversations")
        .update({ assigned_agent_id: agentId })
        .eq("id", conversation.id)
        .select("assigned_agent_id")
        .single();

      if (error) {
        console.error("Failed to update assignment:", error);
        toast.error(t("assignmentUpdateFailed"));
        return;
      }

      const { assignedAgentId, rejected } = resolveAssignmentResult(
        agentId,
        data?.assigned_agent_id,
      );
      if (rejected) {
        toast.error(t("assigneeNoLongerMember"));
        setProfilesVersion((v) => v + 1);
      }

      onAssignChange(conversation.id, assignedAgentId);
    },
    [conversation, onAssignChange, t],
  );

  const messageGroups = useMemo(
    () => groupMessagesByDayAndSender(messages),
    [messages],
  );

  if (!conversation || !contact) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <EmptyState
          illustration={
            <MessageSquare
              className="size-9 text-text-tertiary"
              strokeWidth={1.5}
            />
          }
          title={t("selectConversation")}
          description={t("selectConversationHint")}
          className="max-w-md border-dashed shadow-none"
        />
      </div>
    );
  }

  const displayName = contact.name || contactHandle(contact);
  const currentStatus = STATUS_OPTIONS.find(
    (s) => s.value === conversation.status,
  );
  const assignedAgentId = conversation.assigned_agent_id ?? null;
  const currentAssignee = profiles.find((p) => p.user_id === assignedAgentId);
  const assignLabel = assignedAgentId
    ? currentAssignee?.full_name ?? t("assigned")
    : t("assign");

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      {/* Thread Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t("backToConversations")}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:hidden"
            >
              <ArrowLeft className="size-5" strokeWidth={1.5} />
            </button>
          )}
          <Avatar className="size-8 shrink-0">
            {contact.avatar_url ? (
              <AvatarImage src={contact.avatar_url} alt={displayName} />
            ) : null}
            <AvatarFallback className="bg-surface-muted text-xs font-medium text-foreground">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground">
              {displayName}
            </h2>
            <p className="truncate text-xs tabular-nums text-text-secondary">
              {contactHandle(contact)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onRefresh && (
            <button
              type="button"
              onClick={handleRefreshClick}
              disabled={isRefreshing}
              aria-label={t("refreshConversation")}
              title={t("refresh")}
              className="inline-flex size-11 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none disabled:opacity-60 md:size-8"
            >
              <RefreshCw
                className={cn("size-4", isRefreshing && "animate-spin")}
                strokeWidth={1.5}
              />
            </button>
          )}

          {/* Status popover */}
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                "inline-flex h-11 items-center justify-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:h-8",
                currentStatus?.textClass ?? "text-text-secondary",
              )}
            >
              {currentStatus && (
                <span
                  className={cn("size-1.5 rounded-full", currentStatus.dotClass)}
                  aria-hidden="true"
                />
              )}
              <span>
                {currentStatus ? t(`status${currentStatus.label}`) : t("status")}
              </span>
              <ChevronDown className="size-3" strokeWidth={1.5} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="border-border bg-popover shadow-soft-2"
            >
              {STATUS_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={() => handleStatusChange(opt.value)}
                  className={cn("text-sm", opt.textClass)}
                >
                  <span
                    className={cn("mr-2 size-1.5 rounded-full", opt.dotClass)}
                  />
                  {t(`status${opt.label}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Assign popover */}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={assignLabel}
              className={cn(
                "inline-flex h-11 items-center justify-center gap-1.5 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:h-8",
                assignedAgentId ? "text-primary" : "text-text-secondary",
              )}
            >
              <UserPlus className="size-3.5" strokeWidth={1.5} />
              <span className="hidden max-w-24 truncate sm:inline">
                {assignLabel}
              </span>
              <ChevronDown className="size-3" strokeWidth={1.5} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-48 border-border bg-popover shadow-soft-2"
            >
              {profiles.length === 0 ? (
                <DropdownMenuItem
                  disabled
                  className="text-sm text-text-secondary"
                >
                  {t("noTeammates")}
                </DropdownMenuItem>
              ) : (
                profiles.map((p) => {
                  const isSelected = p.user_id === assignedAgentId;
                  const presence = getPresence(p.user_id);
                  return (
                    <DropdownMenuItem
                      key={p.id}
                      onClick={() => handleAssignChange(p.user_id)}
                      className={cn(
                        "text-sm",
                        isSelected ? "text-primary" : "text-popover-foreground",
                      )}
                    >
                      <PresenceDot
                        status={presence}
                        label={presenceLabel(
                          presence,
                          getRow(p.user_id)?.last_seen_at ?? null,
                          now,
                        )}
                        className="mr-2"
                      />
                      <span className="flex-1 truncate">
                        {p.full_name}
                        {p.user_id === user?.id ? t("me") : ""}
                      </span>
                      {isSelected && <Check className="ml-2 size-3.5" strokeWidth={1.5} />}
                    </DropdownMenuItem>
                  );
                })
              )}
              {assignedAgentId && (
                <>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuItem
                    onClick={() => handleAssignChange(null)}
                    className="text-sm text-text-secondary"
                  >
                    {t("unassign")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {onToggleContactPanel && (
            <button
              type="button"
              onClick={onToggleContactPanel}
              aria-label={
                contactPanelOpen ? t("hideContactPanel") : t("showContactPanel")
              }
              title={contactPanelOpen ? t("hideContact") : t("showContact")}
              aria-pressed={contactPanelOpen}
              className={cn(
                "inline-flex size-11 items-center justify-center rounded-sm transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none md:size-8",
                contactPanelOpen ? "text-primary" : "text-text-secondary",
              )}
            >
              {contactPanelOpen ? (
                <PanelRightClose className="size-4" strokeWidth={1.5} />
              ) : (
                <PanelRightOpen className="size-4" strokeWidth={1.5} />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {loading ? (
          <div className="space-y-4 py-2" aria-busy="true">
            <div className="flex justify-start">
              <Skeleton className="h-12 w-56 rounded-[14px]" />
            </div>
            <div className="flex justify-end">
              <Skeleton className="h-10 w-44 rounded-[14px]" />
            </div>
            <div className="flex justify-start">
              <Skeleton className="h-16 w-64 rounded-[14px]" />
            </div>
            <div className="flex justify-end">
              <Skeleton className="h-12 w-52 rounded-[14px]" />
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center py-8">
            <EmptyState
              illustration={
                <MessageSquare
                  className="size-8 text-text-tertiary"
                  strokeWidth={1.5}
                />
              }
              title={t("noMessagesYet")}
              description={t("sendTemplateHint")}
              className="max-w-sm border-dashed shadow-none"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {hasOlderMessages && onOlderMessagesLoaded && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  loading={loadingOlder}
                  onClick={() => void loadOlderMessages()}
                  disabled={loadingOlder}
                >
                  {loadingOlder ? t("loadingOlder") : t("loadOlder")}
                </Button>
              </div>
            )}

            {messageGroups.map((dayGroup) => (
              <div key={dayGroup.dayKey}>
                {/* Sticky day separator */}
                <div className="sticky top-1 z-10 mb-3 flex items-center justify-center">
                  <span className="rounded-full border border-border bg-surface/90 px-3 py-0.5 text-[11px] font-medium text-text-secondary shadow-soft-1 backdrop-blur-xs">
                    {formatDateSeparator(dayGroup.dateIso, t, locale)}
                  </span>
                </div>

                <div>
                  {dayGroup.items.map((meta) => {
                    const msg = meta.message;
                    const parent = msg.reply_to_message_id
                      ? messagesById.get(msg.reply_to_message_id)
                      : null;
                    const reply = parent
                      ? {
                          id: parent.id,
                          authorLabel:
                            parent.sender_type === "agent" ||
                            parent.sender_type === "bot"
                              ? t("you")
                              : contact?.name || contact?.phone || t("unknown"),
                          preview: buildReplyPreview(parent, tQuote),
                        }
                      : null;
                    const msgReactions = reactionsByMessageId.get(msg.id);
                    const handlePillToggle = (emoji: string) => {
                      const current = businessReactionOn(msgReactions, msg.id);
                      const next = current?.emoji === emoji ? "" : emoji;
                      void postReaction(msg.id, next);
                    };
                    const isNewArrival = animatedNewIds.has(msg.id);
                    const isHighlighted = highlightedId === msg.id;

                    return (
                      <motion.div
                        key={msg.id}
                        id={`msg-${msg.id}`}
                        initial={
                          isNewArrival && !reducedMotion
                            ? { opacity: 0, y: 8 }
                            : false
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          isNewArrival && !reducedMotion
                            ? { duration: 0.18, ease: EASING.emphasizedOut }
                            : { duration: 0 }
                        }
                        className={cn(
                          "rounded-lg transition-colors duration-300",
                          meta.isFirstInGroup ? "mt-3 first:mt-0" : "mt-0.5",
                          isHighlighted && "bg-primary-soft/75",
                        )}
                      >
                        <MessageActions
                          message={msg}
                          onReply={() => handleStartReply(msg)}
                          onReact={(emoji) => {
                            if (emoji) void postReaction(msg.id, emoji);
                          }}
                        >
                          <MessageBubble
                            message={msg}
                            template={
                              msg.content_type === "template"
                                ? matchMessageTemplate(msg, sentTemplates)
                                : null
                            }
                            reply={reply}
                            onJumpToReply={handleJumpToReply}
                            onRetry={
                              msg.content_type === "text" &&
                              msg.status === "failed"
                                ? handleRetryMessage
                                : undefined
                            }
                            reactions={msgReactions}
                            onToggleReaction={handlePillToggle}
                            onOpenMedia={handleMediaChange}
                            isFirstInGroup={meta.isFirstInGroup}
                            isLastInGroup={meta.isLastInGroup}
                          />
                        </MessageActions>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating "N new messages" pill when scrolled up */}
      <AnimatePresence>
        {unseenCount > 0 && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={TRANSITION.fast}
            className="pointer-events-none absolute inset-x-0 bottom-36 z-20 flex justify-center"
          >
            <button
              type="button"
              onClick={scrollToBottom}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary shadow-soft-2 transition-colors hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none"
            >
              <ArrowDown className="size-3.5" strokeWidth={1.5} />
              <span className="tabular-nums">
                {t("newMessagesPill", { count: unseenCount })}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI auto-reply banner */}
      <AiThreadBanner
        conversationId={conversation.id}
        disabled={conversation.ai_autoreply_disabled ?? false}
        handoffSummary={conversation.ai_handoff_summary}
        assignedAgentId={assignedAgentId}
        currentUserId={user?.id}
        onChange={(patch) => {
          if ("assigned_agent_id" in patch) {
            onAssignChange(conversation.id, patch.assigned_agent_id ?? null);
          }
        }}
      />

      {/* Sticky 24-hour session window bar / Oct-2026 Cost Guard meter */}
      <SessionWindowBar
        lastCustomerMessageAt={lastCustomerMessageAt}
        freeEntryExpiresAt={conversation.free_entry_expires_at}
        onPaidModeChange={setIsPaidServiceMode}
        onOpenTemplates={handleOpenTemplates}
      />

      {/* Composer */}
      <MessageComposer
        conversationId={conversation.id}
        sessionExpired={sessionExpired}
        isPaidServiceMode={isPaidServiceMode}
        lastOutboundAt={lastOutboundMessage?.created_at ?? null}
        lastOutboundText={lastOutboundMessage?.content_text ?? null}
        onSend={handleSend}
        onSendMedia={handleSendMedia}
        onSendInteractive={handleSendInteractive}
        onOpenTemplates={handleOpenTemplates}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
      />

      <TemplatePicker
        open={templateModalOpen}
        onOpenChange={setTemplateModalOpen}
        onSelect={handleSendTemplate}
      />

      <MediaLightbox
        items={mediaGallery}
        activeId={mediaMessageId}
        onActiveIdChange={handleMediaChange}
        contactLabel={contactDisplayName}
      />
    </div>
  );
}
