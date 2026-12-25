-- ============================================================
-- 073_oct2026_cost_guard.sql
--
-- Module 3: Post-October 1, 2026 Meta WhatsApp Cost Guard.
--   - Verified rate cards (IN, US, GB, AE, SA, DE)
--   - Per-number monthly free 1,000 service reply ledger + CTWA counter
--   - Deduplication table guaranteeing each delivered wamid counts once
--   - 72-hour CTWA free entry point columns on conversations
--   - Atomic increment_service_count RPC (service_role only)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.meta_rate_cards (
  country_code TEXT PRIMARY KEY,
  iso2 TEXT NOT NULL,
  currency TEXT NOT NULL,
  marketing_rate NUMERIC(10, 4) NOT NULL,
  utility_rate NUMERIC(10, 4) NOT NULL,
  auth_rate NUMERIC(10, 4) NOT NULL,
  service_rate NUMERIC(10, 4) NOT NULL,
  effective_from DATE NOT NULL,
  source_note TEXT
);

INSERT INTO public.meta_rate_cards (
  country_code, iso2, currency, marketing_rate, utility_rate, auth_rate, service_rate, effective_from, source_note
) VALUES
  ('+91',  'IN', 'INR', 0.8631, 0.1150, 0.1150, 0.1150, '2026-10-01', 'Meta India rate card effective Oct 1, 2026 (excl. 18% GST)'),
  ('+1',   'US', 'USD', 0.0250, 0.0034, 0.0034, 0.0034, '2026-10-01', 'Meta North America rate card effective Oct 1, 2026'),
  ('+44',  'GB', 'USD', 0.0635, 0.0220, 0.0220, 0.0220, '2026-10-01', 'Meta UK rate card effective Oct 1, 2026'),
  ('+971', 'AE', 'USD', 0.0576, 0.0157, 0.0157, 0.0157, '2026-10-01', 'Meta UAE rate card effective Oct 1, 2026'),
  ('+966', 'SA', 'USD', 0.0576, 0.0107, 0.0107, 0.0107, '2026-10-01', 'Meta Saudi Arabia rate card effective Oct 1, 2026'),
  ('+49',  'DE', 'USD', 0.1365, 0.0550, 0.0550, 0.0550, '2026-10-01', 'Meta Germany rate card effective Oct 1, 2026')
ON CONFLICT (country_code) DO UPDATE SET
  iso2 = EXCLUDED.iso2,
  currency = EXCLUDED.currency,
  marketing_rate = EXCLUDED.marketing_rate,
  utility_rate = EXCLUDED.utility_rate,
  auth_rate = EXCLUDED.auth_rate,
  service_rate = EXCLUDED.service_rate,
  effective_from = EXCLUDED.effective_from,
  source_note = EXCLUDED.source_note;

CREATE TABLE IF NOT EXISTS public.whatsapp_service_ledger (
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  phone_number_id TEXT NOT NULL,
  billing_month TEXT NOT NULL CHECK (billing_month ~ '^\d{4}-\d{2}$'),
  delivered_service_count INTEGER NOT NULL DEFAULT 0,
  ctwa_free_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (phone_number_id, billing_month)
);

CREATE INDEX IF NOT EXISTS idx_service_ledger_account_month
  ON public.whatsapp_service_ledger (account_id, billing_month);

CREATE TABLE IF NOT EXISTS public.service_billable_dedup (
  wamid TEXT PRIMARY KEY,
  phone_number_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS free_entry_point_source TEXT,
  ADD COLUMN IF NOT EXISTS free_entry_expires_at TIMESTAMPTZ;

ALTER TABLE public.meta_rate_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_service_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_billable_dedup ENABLE ROW LEVEL SECURITY;

-- Override default privileges from migration 064.
REVOKE INSERT, UPDATE, DELETE ON public.meta_rate_cards FROM anon, authenticated;
GRANT SELECT ON public.meta_rate_cards TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.whatsapp_service_ledger FROM anon, authenticated;
REVOKE SELECT ON public.whatsapp_service_ledger FROM anon;
GRANT SELECT ON public.whatsapp_service_ledger TO authenticated;

REVOKE ALL ON public.service_billable_dedup FROM anon, authenticated;
GRANT ALL ON public.meta_rate_cards, public.whatsapp_service_ledger, public.service_billable_dedup TO service_role;

DROP POLICY IF EXISTS meta_rate_cards_select ON public.meta_rate_cards;
CREATE POLICY meta_rate_cards_select
  ON public.meta_rate_cards
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS whatsapp_service_ledger_select ON public.whatsapp_service_ledger;
CREATE POLICY whatsapp_service_ledger_select
  ON public.whatsapp_service_ledger
  FOR SELECT
  TO authenticated
  USING (is_account_member(account_id));

CREATE OR REPLACE FUNCTION public.increment_service_count(
  p_account_id UUID,
  p_phone_number_id TEXT,
  p_wamid TEXT,
  p_billing_month TEXT,
  p_is_ctwa_free BOOLEAN DEFAULT FALSE
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted TEXT;
BEGIN
  INSERT INTO public.service_billable_dedup (wamid, phone_number_id)
  VALUES (p_wamid, p_phone_number_id)
  ON CONFLICT (wamid) DO NOTHING
  RETURNING wamid INTO v_inserted;

  IF v_inserted IS NULL THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.whatsapp_service_ledger (
    account_id,
    phone_number_id,
    billing_month,
    delivered_service_count,
    ctwa_free_count,
    updated_at
  )
  VALUES (
    p_account_id,
    p_phone_number_id,
    p_billing_month,
    CASE WHEN p_is_ctwa_free THEN 0 ELSE 1 END,
    CASE WHEN p_is_ctwa_free THEN 1 ELSE 0 END,
    NOW()
  )
  ON CONFLICT (phone_number_id, billing_month) DO UPDATE SET
    delivered_service_count = public.whatsapp_service_ledger.delivered_service_count +
      CASE WHEN p_is_ctwa_free THEN 0 ELSE 1 END,
    ctwa_free_count = public.whatsapp_service_ledger.ctwa_free_count +
      CASE WHEN p_is_ctwa_free THEN 1 ELSE 0 END,
    updated_at = NOW();

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_service_count(UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_service_count(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;

-- Keep redeem_invitation aligned with whatsapp_service_ledger.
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
