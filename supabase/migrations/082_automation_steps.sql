-- ============================================================
-- 082_automation_steps.sql
--
-- Two operations the automation engine could not do safely from the app:
--   - share new conversations out between the people who can answer them
--   - add step results to a run's log without reading it first, which
--     cost a round trip and lost earlier results when the read failed
-- ============================================================

CREATE OR REPLACE FUNCTION public.assign_conversation_round_robin(
  p_account_id UUID,
  p_contact_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conversation RECORD;
  v_agent UUID;
BEGIN
  SELECT id, assigned_agent_id INTO v_conversation
  FROM conversations
  WHERE account_id = p_account_id AND contact_id = p_contact_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Someone who can still answer already has it: do not pull it away.
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE account_id = p_account_id
      AND user_id = v_conversation.assigned_agent_id
      AND account_role <> 'viewer'
  ) THEN
    RETURN v_conversation.assigned_agent_id;
  END IF;

  -- One pick at a time per account, or two new chats go to the same person.
  PERFORM pg_advisory_xact_lock(hashtextextended('round_robin:' || p_account_id, 0));

  SELECT p.user_id INTO v_agent
  FROM profiles p
  LEFT JOIN conversations c
    ON c.account_id = p_account_id
   AND c.assigned_agent_id = p.user_id
   AND c.status <> 'closed'
  WHERE p.account_id = p_account_id
    AND p.account_role <> 'viewer'
  GROUP BY p.user_id, p.created_at
  ORDER BY COUNT(c.id), p.created_at, p.user_id
  LIMIT 1;

  IF v_agent IS NOT NULL THEN
    UPDATE conversations SET assigned_agent_id = v_agent WHERE id = v_conversation.id;
  END IF;
  RETURN v_agent;
END;
$$;

CREATE OR REPLACE FUNCTION public.append_automation_log(
  p_log_id UUID,
  p_steps JSONB,
  p_status TEXT DEFAULT NULL,
  p_error_message TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE automation_logs
  SET
    steps_executed = steps_executed || p_steps,
    status = COALESCE(p_status, status),
    error_message = COALESCE(p_error_message, error_message)
  WHERE id = p_log_id;
$$;

REVOKE ALL ON FUNCTION public.assign_conversation_round_robin(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_conversation_round_robin(UUID, UUID) TO service_role;
REVOKE ALL ON FUNCTION public.append_automation_log(UUID, JSONB, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.append_automation_log(UUID, JSONB, TEXT, TEXT) TO service_role;
