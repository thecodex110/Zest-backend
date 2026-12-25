-- ============================================================
-- 079_sla_alerts.sql
--
-- Moves the SLA scan into one statement per alert kind and makes it
-- safe to run on any schedule.
--
-- What was wrong with the per-account loop in the worker:
--   - it inserted the same alerts again on every run;
--   - it addressed stalled deals to `deals.assigned_to`, a profiles.id,
--     where notifications.user_id needs the auth user id, so alerts for
--     assigned deals failed the foreign key and were dropped;
--   - it read 20 chats and then discarded the answered ones, so real
--     unanswered chats beyond those 20 were never reported;
--   - it stored the alerts as 'conversation_assigned', which the app
--     renders as "someone assigned you a conversation".
-- ============================================================

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('conversation_assigned', 'deal_stalled', 'chat_unanswered', 'number_quality'));

-- Set on alerts raised by a scan. The same key is never inserted twice.
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedupe_key
  ON public.notifications (account_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_deals_open_updated
  ON public.deals (account_id, updated_at)
  WHERE status = 'open';

-- Raises one alert per stalled deal and per unanswered chat, to the
-- assignee if they are still in the account and otherwise the owner.
--   * a deal alerts again only after it was touched and stalled again;
--   * a chat alerts once per wait, however many messages the customer
--     sends before someone replies.
-- At most p_per_account new alerts of each kind per account and run,
-- longest wait first; the next run continues where this one stopped.
CREATE OR REPLACE FUNCTION public.raise_sla_alerts(
  p_now TIMESTAMPTZ DEFAULT now(),
  p_per_account INTEGER DEFAULT 50
)
RETURNS TABLE (accounts_checked INTEGER, stalled_deals INTEGER, unanswered_chats INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  SELECT count(*) INTO accounts_checked
  FROM accounts a
  LEFT JOIN sla_alert_rules r ON r.account_id = a.id
  WHERE COALESCE(r.enabled, TRUE);

  INSERT INTO notifications (account_id, user_id, type, contact_id, title, body, dedupe_key)
  SELECT a.id, COALESCE(p.user_id, a.owner_user_id), 'deal_stalled', d.contact_id,
         'Stalled deal: ' || d.title,
         'No updates beyond your SLA threshold — follow up today.',
         d.dedupe_key
  FROM accounts a
  LEFT JOIN sla_alert_rules r ON r.account_id = a.id
  CROSS JOIN LATERAL (
    SELECT x.*
    FROM (
      SELECT deals.title, deals.contact_id, deals.assigned_to, deals.updated_at,
             'deal_stalled:' || deals.id || ':' || extract(epoch FROM deals.updated_at) AS dedupe_key
      FROM deals
      WHERE deals.account_id = a.id
        AND deals.status = 'open'
        AND NOT deals.is_sandbox
        AND deals.updated_at < p_now - make_interval(hours => COALESCE(r.stalled_deal_hours, 48))
    ) x
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.account_id = a.id AND n.dedupe_key = x.dedupe_key
    )
    ORDER BY x.updated_at
    LIMIT p_per_account
  ) d
  LEFT JOIN profiles p ON p.id = d.assigned_to AND p.account_id = a.id
  WHERE COALESCE(r.enabled, TRUE)
  ON CONFLICT (account_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS stalled_deals = ROW_COUNT;

  INSERT INTO notifications (account_id, user_id, type, conversation_id, contact_id, title, body, dedupe_key)
  SELECT a.id, COALESCE(p.user_id, a.owner_user_id), 'chat_unanswered', c.id, c.contact_id,
         'Unanswered WhatsApp chat past SLA',
         'Customer is waiting past your configured response window.',
         c.dedupe_key
  FROM accounts a
  LEFT JOIN sla_alert_rules r ON r.account_id = a.id
  CROSS JOIN LATERAL (
    SELECT x.*
    FROM (
      SELECT conversations.id, conversations.contact_id, conversations.assigned_agent_id,
             conversations.last_inbound_at,
             'chat_unanswered:' || conversations.id || ':'
               || COALESCE(extract(epoch FROM conversations.last_reply_at)::text, 'first') AS dedupe_key
      FROM conversations
      WHERE conversations.account_id = a.id
        AND conversations.status = 'open'
        AND NOT conversations.is_sandbox
        AND conversations.last_inbound_at
              < p_now - make_interval(mins => COALESCE(r.unanswered_chat_minutes, 30))
        AND (conversations.last_reply_at IS NULL
             OR conversations.last_reply_at < conversations.last_inbound_at)
    ) x
    WHERE NOT EXISTS (
      SELECT 1 FROM notifications n
      WHERE n.account_id = a.id AND n.dedupe_key = x.dedupe_key
    )
    ORDER BY x.last_inbound_at
    LIMIT p_per_account
  ) c
  LEFT JOIN profiles p ON p.user_id = c.assigned_agent_id AND p.account_id = a.id
  WHERE COALESCE(r.enabled, TRUE)
  ON CONFLICT (account_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS unanswered_chats = ROW_COUNT;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.raise_sla_alerts(TIMESTAMPTZ, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.raise_sla_alerts(TIMESTAMPTZ, INTEGER) TO service_role;
