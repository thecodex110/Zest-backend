"use client";

import {
  Suspense,
  useState,
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { queryAccountWhatsAppConfig } from "@/lib/whatsapp/config-selector";
import {
  CONVERSATION_SELECT,
  normalizeConversation,
} from "@/lib/inbox/conversations";
import type { Conversation, Message, Contact, ConversationStatus } from "@/types";
import { useRealtime } from "@/hooks/use-realtime";
import { ConversationList } from "@/components/inbox/conversation-list";
import { parseInboxFilter } from "@/lib/inbox/inbox-filters";
import { MessageThread } from "@/components/inbox/message-thread";
import { ContactSidebar } from "@/components/inbox/contact-sidebar";
import { NewConversationDialog } from "@/components/inbox/new-conversation-dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { SPRING, TRANSITION, useReducedMotion } from "@/lib/motion";
import { toast } from "sonner";
import { WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  applyMessageUpdate,
  applyRealtimeInsert,
  mergeFetchedPage,
  prependOlderMessages,
} from "@/lib/inbox/optimistic-messages";

const CONTACT_PANEL_STORAGE_KEY = "wacrm:inbox:contact-panel-open";
const CONTACT_PANEL_MEDIA_QUERY = "(min-width: 1280px)";
const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

function createMediaStore(query: string) {
  return {
    subscribe: (onStoreChange: () => void) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
      }
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onStoreChange);
      return () => mq.removeEventListener("change", onStoreChange);
    },
    getSnapshot: () => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return false;
      }
      return window.matchMedia(query).matches;
    },
  };
}

const panelFitsStore = createMediaStore(CONTACT_PANEL_MEDIA_QUERY);
const mobileStore = createMediaStore(MOBILE_MEDIA_QUERY);

export default function InboxPage() {
  return (
    <Suspense fallback={null}>
      <InboxPageInner />
    </Suspense>
  );
}

function InboxPageInner() {
  const t = useTranslations("Inbox.page");
  const tThread = useTranslations("Inbox.messageThread");
  const router = useRouter();
  const searchParams = useSearchParams();
  const reducedMotion = useReducedMotion();

  const deepLinkConvId = searchParams.get("c");
  const wantsCompose = searchParams.get("compose") === "1";

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] =
    useState<Conversation | null>(null);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [whatsappConnected, setWhatsappConnected] = useState<boolean | null>(
    null,
  );
  const [resyncToken, setResyncToken] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const lastAnnouncementAtRef = useRef(0);

  const panelFits = useSyncExternalStore(
    panelFitsStore.subscribe,
    panelFitsStore.getSnapshot,
    () => true,
  );
  const isMobile = useSyncExternalStore(
    mobileStore.subscribe,
    mobileStore.getSnapshot,
    () => false,
  );

  // Desktop (>=1280px) contact panel state persisted in localStorage.
  const [contactPanelOpen, setContactPanelOpen] = useState(true);
  // Sheet state for <1280px (closed by default).
  const [sheetPanelOpen, setSheetPanelOpen] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(CONTACT_PANEL_STORAGE_KEY);
        if (stored !== null) setContactPanelOpen(stored === "true");
      } catch {
        // Ignore storage restrictions.
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const handleToggleContactPanel = useCallback(() => {
    if (!panelFits) {
      setSheetPanelOpen((prev) => !prev);
      return;
    }
    setContactPanelOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CONTACT_PANEL_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, [panelFits]);

  const effectivePanelOpen = panelFits ? contactPanelOpen : sheetPanelOpen;

  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const handleOpenNewConversation = useCallback(() => {
    setNewConversationOpen(true);
  }, []);

  // Wire ?compose=1 from Command Palette ("New conversation"), then clear param.
  useEffect(() => {
    if (!wantsCompose) return;
    const id = window.requestAnimationFrame(() => {
      setNewConversationOpen(true);
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("compose");
      const qs = nextParams.toString();
      router.replace(qs ? `/inbox?${qs}` : "/inbox", { scroll: false });
    });
    return () => window.cancelAnimationFrame(id);
  }, [wantsCompose, searchParams, router]);

  const autoSelectedForDeepLinkRef = useRef<string | null>(null);
  const prevDeepLinkRef = useRef<string | null>(deepLinkConvId);
  const hydratingConvIdsRef = useRef<Set<string>>(new Set());

  const knownConvIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const next = new Set<string>();
    for (const c of conversations) next.add(c.id);
    knownConvIdsRef.current = next;
  }, [conversations]);

  // Support browser back button returning to the list when ?c= pops to null.
  useEffect(() => {
    const hadDeepLink = prevDeepLinkRef.current !== null;
    prevDeepLinkRef.current = deepLinkConvId;
    if (hadDeepLink && !deepLinkConvId && activeConversation) {
      const id = window.requestAnimationFrame(() => {
        setActiveConversation(null);
        setActiveContact(null);
        setMessages([]);
        setSheetPanelOpen(false);
        autoSelectedForDeepLinkRef.current = null;
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [deepLinkConvId, activeConversation]);

  const hydrateConversation = useCallback(async (convId: string) => {
    if (hydratingConvIdsRef.current.has(convId)) return;
    hydratingConvIdsRef.current.add(convId);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("conversations")
        .select(CONVERSATION_SELECT)
        .eq("id", convId)
        .maybeSingle();
      if (error) {
        console.error("Failed to hydrate conversation:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        return;
      }
      if (!data) return;
      const fetched = normalizeConversation(data);
      setConversations((prev) => {
        const existing = prev.find((c) => c.id === fetched.id);
        if (existing) {
          return prev.map((c) =>
            c.id === fetched.id
              ? { ...c, contact: c.contact ?? fetched.contact }
              : c,
          );
        }
        return [fetched, ...prev];
      });
    } finally {
      hydratingConvIdsRef.current.delete(convId);
    }
  }, []);

  // Check WhatsApp connection status on mount
  useEffect(() => {
    const checkConnection = async () => {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;

      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("account_id")
        .eq("user_id", user.id)
        .maybeSingle();
      const accountId = profile?.account_id as string | undefined;
      if (!accountId) {
        setWhatsappConnected(false);
        return;
      }

      const { data } = await queryAccountWhatsAppConfig<{ status: string }>(
        supabase,
        accountId,
        { columns: "status" },
      );

      setWhatsappConnected(data?.status === "connected");
    };

    checkConnection();
  }, []);

  const announceIncoming = useCallback(
    (msg: Message) => {
      if (msg.sender_type !== "customer") return;
      const now = Date.now();
      if (now - lastAnnouncementAtRef.current < 2000) return;
      lastAnnouncementAtRef.current = now;
      const conv = conversations.find((c) => c.id === msg.conversation_id);
      const sender =
        conv?.contact?.name || conv?.contact?.phone || tThread("customer");
      const preview = (msg.content_text ?? tThread("documentFallback")).slice(0, 80);
      setLiveAnnouncement(
        tThread("incomingLiveAnnouncement", { sender, preview }),
      );
    },
    [conversations, tThread],
  );

  // Handle realtime message events
  const handleMessageEvent = useCallback(
    (event: { eventType: string; new: Message; old: Partial<Message> }) => {
      const newMsg = event.new;

      if (event.eventType === "INSERT") {
        announceIncoming(newMsg);

        if (
          activeConversation &&
          newMsg.conversation_id === activeConversation.id
        ) {
          setMessages((prev) => applyRealtimeInsert(prev, newMsg));
        }

        if (knownConvIdsRef.current.has(newMsg.conversation_id)) {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === newMsg.conversation_id
                ? {
                    ...c,
                    last_message_text: newMsg.content_text ?? "",
                    last_message_at: newMsg.created_at,
                    unread_count:
                      activeConversation?.id === newMsg.conversation_id
                        ? 0
                        : c.unread_count + 1,
                  }
                : c,
            ),
          );
        } else {
          hydrateConversation(newMsg.conversation_id);
        }
      }

      if (event.eventType === "UPDATE") {
        setMessages((prev) =>
          prev.map((m) => (m.id === newMsg.id ? { ...m, ...newMsg } : m)),
        );
      }
    },
    [activeConversation, announceIncoming, hydrateConversation],
  );

  // Handle realtime conversation events
  const handleConversationEvent = useCallback(
    (event: {
      eventType: string;
      new: Conversation;
      old: Partial<Conversation>;
    }) => {
      const conv = event.new;

      if (event.eventType === "INSERT") {
        if (!knownConvIdsRef.current.has(conv.id)) {
          setConversations((prev) => {
            if (prev.some((c) => c.id === conv.id)) return prev;
            return [conv, ...prev];
          });
          hydrateConversation(conv.id);
        }
      }

      if (event.eventType === "UPDATE") {
        if (knownConvIdsRef.current.has(conv.id)) {
          const isActive = activeConversation?.id === conv.id;
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conv.id
                ? {
                    ...c,
                    ...conv,
                    unread_count: isActive ? 0 : conv.unread_count,
                  }
                : c,
            ),
          );
        } else {
          hydrateConversation(conv.id);
        }

        if (activeConversation && conv.id === activeConversation.id) {
          setActiveConversation((prev) =>
            prev ? { ...prev, ...conv } : prev,
          );
        }
      }
    },
    [activeConversation, hydrateConversation],
  );

  const { isConnected } = useRealtime({
    channelName: "inbox-realtime",
    onMessageEvent: handleMessageEvent,
    onConversationEvent: handleConversationEvent,
    enabled: true,
  });

  const wasConnectedRef = useRef(false);
  const initialConnectDoneRef = useRef(false);
  useEffect(() => {
    if (isConnected && !wasConnectedRef.current) {
      if (initialConnectDoneRef.current) {
        setResyncToken((n) => n + 1);
      } else {
        initialConnectDoneRef.current = true;
      }
    }
    wasConnectedRef.current = isConnected;
  }, [isConnected]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setResyncToken((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleManualRefresh = useCallback(() => {
    setResyncToken((n) => n + 1);
  }, []);

  const handleConversationsLoaded = useCallback(
    (loaded: Conversation[]) => {
      setConversations(loaded);
      if (
        deepLinkConvId &&
        autoSelectedForDeepLinkRef.current !== deepLinkConvId &&
        loaded.length > 0
      ) {
        autoSelectedForDeepLinkRef.current = deepLinkConvId;
        if (activeConversation?.id === deepLinkConvId) return;
        const match = loaded.find((c) => c.id === deepLinkConvId);
        if (match) {
          setActiveConversation(match);
          setActiveContact(match.contact ?? null);
          setMessages([]);
          if (match.unread_count > 0) {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === match.id ? { ...c, unread_count: 0 } : c,
              ),
            );
          }
        }
      }
    },
    [deepLinkConvId, activeConversation?.id],
  );

  const handleSelectConversation = useCallback(
    (conv: Conversation) => {
      if (activeConversation?.id === conv.id) return;
      setActiveConversation(conv);
      setActiveContact(conv.contact ?? null);
      setMessages([]);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conv.id && c.unread_count > 0
            ? { ...c, unread_count: 0 }
            : c,
        ),
      );
      autoSelectedForDeepLinkRef.current = conv.id;
      if (isMobile) {
        router.push(`/inbox?c=${conv.id}`, { scroll: false });
      } else {
        router.replace(`/inbox?c=${conv.id}`, { scroll: false });
      }
    },
    [activeConversation?.id, isMobile, router],
  );

  const handleConversationReady = useCallback(
    async (convId: string) => {
      const known = conversations.find((c) => c.id === convId);
      if (known) {
        handleSelectConversation(known);
        return;
      }
      const supabase = createClient();
      const { data, error } = await supabase
        .from("conversations")
        .select(CONVERSATION_SELECT)
        .eq("id", convId)
        .maybeSingle();
      if (error || !data) {
        toast.error(t("openConversationFailed"));
        return;
      }
      const fetched = normalizeConversation(data);
      setConversations((prev) =>
        prev.some((c) => c.id === fetched.id) ? prev : [fetched, ...prev],
      );
      handleSelectConversation(fetched);
    },
    [conversations, handleSelectConversation, t],
  );

  const handleCloseConversation = useCallback(() => {
    setActiveConversation(null);
    setActiveContact(null);
    setMessages([]);
    setSheetPanelOpen(false);
    autoSelectedForDeepLinkRef.current = null;
    router.replace("/inbox", { scroll: false });
  }, [router]);

  const handleMessagesLoaded = useCallback(
    (loaded: Message[], conversationId: string) => {
      setMessages((prev) => mergeFetchedPage(prev, loaded, conversationId));
    },
    [],
  );

  const handleOlderMessagesLoaded = useCallback((older: Message[]) => {
    setMessages((prev) => prependOlderMessages(prev, older));
  }, []);

  const handleNewMessage = useCallback((msg: Message) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
  }, []);

  const handleUpdateMessage = useCallback(
    (id: string, updates: Partial<Message>) => {
      setMessages((prev) => applyMessageUpdate(prev, id, updates));
    },
    [],
  );

  const handleStatusChange = useCallback(
    (conversationId: string, status: ConversationStatus) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, status } : c)),
      );
      if (activeConversation?.id === conversationId) {
        setActiveConversation((prev) => (prev ? { ...prev, status } : prev));
      }
    },
    [activeConversation],
  );

  const handleAssignChange = useCallback(
    (conversationId: string, assignedAgentId: string | null) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, assigned_agent_id: assignedAgentId ?? undefined }
            : c,
        ),
      );
      if (activeConversation?.id === conversationId) {
        setActiveConversation((prev) =>
          prev
            ? { ...prev, assigned_agent_id: assignedAgentId ?? undefined }
            : prev,
        );
      }
    },
    [activeConversation],
  );

  const hasActiveConv = !!activeConversation;

  const threadEl = (
    <MessageThread
      conversation={activeConversation}
      contact={activeContact}
      messages={messages}
      onMessagesLoaded={handleMessagesLoaded}
      onOlderMessagesLoaded={handleOlderMessagesLoaded}
      onNewMessage={handleNewMessage}
      onUpdateMessage={handleUpdateMessage}
      onStatusChange={handleStatusChange}
      onAssignChange={handleAssignChange}
      onBack={handleCloseConversation}
      resyncToken={resyncToken}
      onRefresh={handleManualRefresh}
      contactPanelOpen={effectivePanelOpen}
      onToggleContactPanel={handleToggleContactPanel}
    />
  );

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-background sm:-m-6">
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {whatsappConnected === false && (
        <div className="flex shrink-0 items-center justify-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2">
          <WifiOff className="size-4 text-warning" strokeWidth={1.5} />
          <p className="text-xs font-medium text-warning">
            {t("whatsappNotConnected")}
          </p>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left column: 360px conversation list on md+, full width on mobile */}
        <div
          className={cn(
            "flex h-full min-h-0 min-w-0 flex-1 md:flex-none",
            hasActiveConv ? "hidden md:flex" : "flex",
          )}
        >
          <ConversationList
            activeConversationId={activeConversation?.id ?? null}
            onSelect={handleSelectConversation}
            conversations={conversations}
            onConversationsLoaded={handleConversationsLoaded}
            resyncToken={resyncToken}
            initialFilter={parseInboxFilter(searchParams.get("filter"))}
            onNewConversation={handleOpenNewConversation}
          />
        </div>

        {/* Center column: flexible chat thread (slides in from right on mobile) */}
        <div
          className={cn(
            "flex h-full min-h-0 min-w-0 flex-1 md:flex",
            hasActiveConv ? "flex" : "hidden md:flex",
          )}
        >
          {isMobile && hasActiveConv ? (
            <motion.div
              key={activeConversation.id}
              initial={reducedMotion ? { opacity: 0 } : { x: "100%" }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
              transition={reducedMotion ? TRANSITION.fast : TRANSITION.base}
              className="flex h-full min-h-0 min-w-0 flex-1"
            >
              {threadEl}
            </motion.div>
          ) : (
            threadEl
          )}
        </div>

        {/* Right column (>=1280px): 320px collapsible contact panel */}
        {panelFits && (
          <motion.aside
            initial={false}
            animate={{
              width: contactPanelOpen ? 320 : 0,
              opacity: contactPanelOpen ? 1 : 0,
            }}
            transition={reducedMotion ? { duration: 0 } : SPRING.soft}
            aria-hidden={!contactPanelOpen}
            className="hidden h-full min-h-0 shrink-0 overflow-hidden xl:flex"
          >
            {contactPanelOpen ? <ContactSidebar contact={activeContact} /> : null}
          </motion.aside>
        )}
      </div>

      {/* Contact panel Sheet (<1280px): bottom sheet on mobile, right sheet on tablet */}
      {!panelFits && (
        <Sheet open={sheetPanelOpen} onOpenChange={setSheetPanelOpen}>
          <SheetContent
            side={isMobile ? "bottom" : "right"}
            showCloseButton={false}
            className={cn(
              "gap-0 overflow-hidden p-0",
              isMobile
                ? "h-[82dvh] max-h-[82dvh] w-full rounded-t-xl"
                : "w-[320px] sm:max-w-[320px]",
            )}
          >
            <ContactSidebar
              contact={activeContact}
              onClose={() => setSheetPanelOpen(false)}
            />
          </SheetContent>
        </Sheet>
      )}

      <NewConversationDialog
        open={newConversationOpen}
        onOpenChange={setNewConversationOpen}
        onConversationReady={handleConversationReady}
      />
    </div>
  );
}
