-- ============================================================
-- 074_playbooks_sandbox_sla.sql
--
-- Module 4: Workflow Lock-In & Churn Killer.
--   - Vertical playbook installation tracking + safe rollback
--   - SLA alert rules (stalled deals & unanswered inbound chats)
--   - is_sandbox marker columns for 1-click sandbox seed & clean wipe
-- ============================================================

CREATE TABLE IF NOT EXISTS public.playbook_installs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  playbook_slug TEXT NOT NULL,
  created_pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE SET NULL,
  created_flow_id UUID REFERENCES public.flows(id) ON DELETE SET NULL,
  created_tag_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_quick_reply_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, playbook_slug)
);

CREATE TABLE IF NOT EXISTS public.sla_alert_rules (
  account_id UUID PRIMARY KEY REFERENCES public.accounts(id) ON DELETE CASCADE,
  stalled_deal_hours INTEGER NOT NULL DEFAULT 48 CHECK (stalled_deal_hours >= 1 AND stalled_deal_hours <= 720),
  unanswered_chat_minutes INTEGER NOT NULL DEFAULT 30 CHECK (unanswered_chat_minutes >= 5 AND unanswered_chat_minutes <= 1440),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.contacts ADD COLUMN IF NOT EXISTS is_sandbox BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS is_sandbox BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS is_sandbox BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.playbook_installs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sla_alert_rules ENABLE ROW LEVEL SECURITY;

REVOKE SELECT, INSERT, UPDATE, DELETE ON public.playbook_installs FROM anon;
GRANT SELECT ON public.playbook_installs TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.playbook_installs FROM authenticated;

REVOKE SELECT, INSERT, UPDATE, DELETE ON public.sla_alert_rules FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.sla_alert_rules TO authenticated;
REVOKE DELETE ON public.sla_alert_rules FROM authenticated;

GRANT ALL ON public.playbook_installs, public.sla_alert_rules TO service_role;

DROP POLICY IF EXISTS playbook_installs_select ON public.playbook_installs;
CREATE POLICY playbook_installs_select
  ON public.playbook_installs
  FOR SELECT
  TO authenticated
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS sla_alert_rules_select ON public.sla_alert_rules;
CREATE POLICY sla_alert_rules_select
  ON public.sla_alert_rules
  FOR SELECT
  TO authenticated
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS sla_alert_rules_write ON public.sla_alert_rules;
CREATE POLICY sla_alert_rules_write
  ON public.sla_alert_rules
  FOR INSERT
  TO authenticated
  WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS sla_alert_rules_update ON public.sla_alert_rules;
CREATE POLICY sla_alert_rules_update
  ON public.sla_alert_rules
  FOR UPDATE
  TO authenticated
  USING (is_account_member(account_id, 'admin'));

-- Keep redeem_invitation aligned with playbook_installs and sla_alert_rules.
CREATE OR REPLACE FUNCTION public.redeem_invitation(
  p_token_hash TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_inv account_invitations%ROWTYPE;
  v_old_account_id UUID;
  v_old_account_owner UUID;
  v_has_other_members BOOLEAN;
  v_has_data BOOLEAN;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM account_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = '22023';
  END IF;
  IF v_inv.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invitation has already been redeemed'
      USING ERRCODE = '22023';
  END IF;
  IF v_inv.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Invitation has expired' USING ERRCODE = '22023';
  END IF;

  SELECT p.account_id, a.owner_user_id
  INTO v_old_account_id, v_old_account_owner
  FROM profiles p
  JOIN accounts a ON a.id = p.account_id
  WHERE p.user_id = v_caller_id
  FOR UPDATE OF p, a;

  IF v_old_account_id IS NULL THEN
    RAISE EXCEPTION 'Caller has no profile' USING ERRCODE = '42501';
  END IF;

  IF v_old_account_id = v_inv.account_id THEN
    RAISE EXCEPTION 'You are already a member of this account'
      USING ERRCODE = '23505';
  END IF;

  IF v_old_account_owner <> v_caller_id THEN
    RAISE EXCEPTION 'You are already in a shared account; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE account_id = v_old_account_id
      AND user_id <> v_caller_id
  ) INTO v_has_other_members;

  IF v_has_other_members THEN
    RAISE EXCEPTION 'Your account has other members; remove them or transfer ownership before joining another account'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM contacts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM conversations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM broadcasts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_logs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_pending_executions WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flows WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flow_runs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM pipelines WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM deals WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM message_templates WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM tags WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM custom_fields WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM contact_notes WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM whatsapp_config WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM api_keys WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM webhook_endpoints WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM quick_replies WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM notifications WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_configs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_documents WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_chunks WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_usage_log WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM account_subscriptions WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM addon_orders WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM whatsapp_service_ledger WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM playbook_installs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM sla_alert_rules WHERE account_id = v_old_account_id
    LIMIT 1
  ) INTO v_has_data;

  IF v_has_data THEN
    RAISE EXCEPTION 'Your account already contains data; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  UPDATE profiles
  SET account_id = v_inv.account_id,
      account_role = v_inv.role
  WHERE user_id = v_caller_id;

  UPDATE account_invitations
  SET accepted_at = NOW(),
      accepted_by_user_id = v_caller_id
  WHERE id = v_inv.id;

  DELETE FROM accounts WHERE id = v_old_account_id;

  RETURN v_inv.account_id;
END;
$$;

ALTER FUNCTION public.redeem_invitation(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.redeem_invitation(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_invitation(TEXT) TO authenticated;
