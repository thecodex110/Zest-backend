"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { notificationsAccountFilter } from "@/lib/notifications/unread-count";
import type { Notification } from "@/types";
import { motion } from "motion/react";
import { Bell, CheckCheck, UserPlus, Clock, Handshake, ShieldAlert } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/dashboard/skeleton";
import { createFadeUpVariants, getStaggerDelay, TRANSITION, useReducedMotion } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { getDateLocale } from "@/i18n/date-locale";
import { notificationText } from "@/lib/notifications/notification-text";

// Icon per notification type. Only one type exists today
// (conversation_assigned) but this keeps future types a one-line add.
const TYPE_ICON: Record<Notification["type"], typeof Bell> = {
  conversation_assigned: UserPlus,
  deal_stalled: Handshake,
  chat_unanswered: Clock,
  number_quality: ShieldAlert,
};

export default function NotificationsPage() {
  const t = useTranslations("Notifications");
  const dateLocale = getDateLocale(useLocale());
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const itemVariants = createFadeUpVariants(reducedMotion, 8);
  const { loading: authLoading, accountId } = useAuth();
  const [notifications, setNotifications] = useState<Notification[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [actorNames, setActorNames] = useState<Record<string, string>>({});
  const [contactNames, setContactNames] = useState<Record<string, string>>({});
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    if (!accountId) return;
    const supabase = createClient();
    const { data, error: fetchErr } = await supabase
      .from("notifications")
      .select("*")
      .eq("account_id", accountId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (fetchErr) {
      setError(fetchErr.message);
      return;
    }
    const rows = (data ?? []) as Notification[];
    const actorIds = [...new Set(rows.flatMap((row) => row.actor_user_id ? [row.actor_user_id] : []))];
    const contactIds = [...new Set(rows.flatMap((row) => row.contact_id ? [row.contact_id] : []))];
    // The database stores English notification copy. Resolve the structured
    // references so the UI can translate it while preserving people's names.
    const [actors, contacts] = await Promise.all([
      actorIds.length
        ? supabase.from("profiles").select("user_id, full_name").eq("account_id", accountId).in("user_id", actorIds)
        : Promise.resolve({ data: [] }),
      contactIds.length
        ? supabase.from("contacts").select("id, name, phone").eq("account_id", accountId).in("id", contactIds)
        : Promise.resolve({ data: [] }),
    ]);
    setActorNames(Object.fromEntries((actors.data ?? []).map((row) => [row.user_id, row.full_name?.trim() || ""])));
    setContactNames(Object.fromEntries((contacts.data ?? []).map((row) => [row.id, row.name?.trim() || row.phone || ""])));
    setError(null);
    setNotifications(rows);
  }, [accountId]);

  useEffect(() => {
    if (authLoading || !accountId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [authLoading, accountId, load]);

  // Realtime — new assignments appear without a refresh, and a
  // "mark all read" fired from another tab/device stays in sync here.
  useEffect(() => {
    if (!accountId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-page:${accountId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: notificationsAccountFilter(accountId),
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as Notification;
            setNotifications((prev) => {
              if (!prev) return [row];
              if (prev.some((n) => n.id === row.id)) return prev;
              return [row, ...prev];
            });
            void load();
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as Notification;
            setNotifications((prev) =>
              prev?.map((n) => (n.id === row.id ? { ...n, ...row } : n)) ??
              prev,
            );
          } else if (payload.eventType === "DELETE") {
            const oldRow = payload.old as Partial<Notification>;
            setNotifications(
              (prev) => prev?.filter((n) => n.id !== oldRow.id) ?? prev,
            );
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [accountId, load]);

  const markRead = useCallback(
    async (id: string) => {
      // Optimistic — the row is already visually "read" by the time the
      // request lands, so the UI doesn't wait on the round-trip.
      setNotifications(
        (prev) =>
          prev?.map((n) =>
            n.id === id && !n.read_at
              ? { ...n, read_at: new Date().toISOString() }
              : n,
          ) ?? prev,
      );
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);
      if (updateErr) {
        toast.error(t("markReadFailed"));
        load();
      }
    },
    [load, t],
  );

  const handleClick = useCallback(
    (n: Notification) => {
      if (!n.read_at) markRead(n.id);
      if (n.conversation_id) {
        router.push(`/inbox?c=${n.conversation_id}`);
      }
    },
    [markRead, router],
  );

  const unreadIds = notifications?.filter((n) => !n.read_at).map((n) => n.id) ?? [];

  const markAllRead = useCallback(async () => {
    if (unreadIds.length === 0 || !accountId) return;
    setMarkingAll(true);
    const now = new Date().toISOString();
    setNotifications(
      (prev) => prev?.map((n) => (n.read_at ? n : { ...n, read_at: now })) ?? prev,
    );
    const supabase = createClient();
    const { error: updateErr } = await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("account_id", accountId)
      .is("read_at", null);
    setMarkingAll(false);
    if (updateErr) {
      toast.error(t("markAllFailed"));
      load();
    }
  }, [unreadIds.length, accountId, load, t]);

  if (error) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  if (authLoading || (accountId && notifications === null)) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("description")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          loading={markingAll}
          disabled={unreadIds.length === 0}
          onClick={markAllRead}
          className="min-h-11 sm:min-h-8"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {t("markAllRead")}
        </Button>
      </div>

      {!notifications || notifications.length === 0 ? (
        <EmptyState
          illustration={
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Bell className="size-6" aria-hidden="true" />
            </span>
          }
          title={t("emptyTitle")}
          description={t("emptyDesc")}
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((n, index) => {
            const Icon = TYPE_ICON[n.type] ?? Bell;
            const isUnread = !n.read_at;
            const copy = notificationText(n, {
              actor: n.actor_user_id ? actorNames[n.actor_user_id] : undefined,
              contact: n.contact_id ? contactNames[n.contact_id] : undefined,
            }, t);
            return (
              <motion.li
                key={n.id}
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                transition={{ ...TRANSITION.base, delay: getStaggerDelay(index, reducedMotion) }}
              >
                <button
                  type="button"
                  onClick={() => handleClick(n)}
                  className={cn(
                    "flex min-h-11 w-full items-start gap-3 rounded-xl border p-4 text-left shadow-soft-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isUnread
                      ? "border-primary/30 bg-primary-soft/50 hover:border-primary/50"
                      : "border-border bg-card hover:bg-surface-muted/50",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg",
                      isUnread ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "truncate text-sm font-semibold",
                          isUnread ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {copy.title}
                      </span>
                      {isUnread && (
                        <span
                          aria-label={t("unread")}
                          className="h-2 w-2 flex-shrink-0 rounded-full bg-primary"
                        />
                      )}
                    </div>
                    {copy.body && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {copy.body}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] tabular-nums text-text-tertiary">
                      {formatDistanceToNow(new Date(n.created_at), {
                        locale: dateLocale,
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
