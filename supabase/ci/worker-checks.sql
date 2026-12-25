-- Behaviour of the SQL behind the scheduled workers. Everything runs in
-- one transaction that is rolled back.
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'owner@ci.test'),
  ('a0000000-0000-4000-8000-000000000002', 'agent@ci.test');

DO $$
DECLARE
  v_owner CONSTANT UUID := 'a0000000-0000-4000-8000-000000000001';
  v_agent CONSTANT UUID := 'a0000000-0000-4000-8000-000000000002';
  v_acc UUID;
  v_agent_profile UUID;
  v_run RECORD;
BEGIN
  SELECT account_id INTO v_acc FROM profiles WHERE user_id = v_owner;
  UPDATE profiles SET account_id = v_acc, account_role = 'agent'
  WHERE user_id = v_agent RETURNING id INTO v_agent_profile;

  INSERT INTO contacts (id, user_id, account_id, phone) VALUES
    ('c0000000-0000-4000-8000-000000000001', v_owner, v_acc, '15550000001'),
    ('c0000000-0000-4000-8000-000000000002', v_owner, v_acc, '15550000002');
  INSERT INTO pipelines (id, user_id, account_id, name)
  VALUES ('f0000000-0000-4000-8000-000000000001', v_owner, v_acc, 'P');
  INSERT INTO pipeline_stages (id, pipeline_id, name)
  VALUES ('f1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'S');
  INSERT INTO deals (user_id, account_id, pipeline_id, stage_id, title, assigned_to, updated_at, is_sandbox)
  VALUES
    (v_owner, v_acc, 'f0000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'assigned', v_agent_profile, now() - interval '3 days', FALSE),
    (v_owner, v_acc, 'f0000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'fresh', NULL, now(), FALSE),
    (v_owner, v_acc, 'f0000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'sample', NULL, now() - interval '3 days', TRUE);
  INSERT INTO conversations (id, user_id, account_id, contact_id, last_inbound_at, last_reply_at) VALUES
    ('d0000000-0000-4000-8000-000000000001', v_owner, v_acc, 'c0000000-0000-4000-8000-000000000001', now() - interval '2 hours', NULL),
    ('d0000000-0000-4000-8000-000000000002', v_owner, v_acc, 'c0000000-0000-4000-8000-000000000002', now() - interval '2 hours', now() - interval '1 hour');

  SELECT * INTO v_run FROM raise_sla_alerts();
  IF (v_run.stalled_deals, v_run.unanswered_chats) IS DISTINCT FROM (1, 1) THEN
    RAISE EXCEPTION 'expected one stalled deal and one unanswered chat, got %', v_run;
  END IF;
  IF (SELECT user_id FROM notifications WHERE type = 'deal_stalled') IS DISTINCT FROM v_agent THEN
    RAISE EXCEPTION 'the stalled-deal alert did not reach the assigned agent';
  END IF;
  IF (SELECT user_id FROM notifications WHERE type = 'chat_unanswered') IS DISTINCT FROM v_owner THEN
    RAISE EXCEPTION 'an unassigned chat did not alert the owner';
  END IF;

  UPDATE conversations SET last_inbound_at = now() - interval '1 hour'
  WHERE id = 'd0000000-0000-4000-8000-000000000001';
  SELECT * INTO v_run FROM raise_sla_alerts();
  IF (v_run.stalled_deals, v_run.unanswered_chats) IS DISTINCT FROM (0, 0) THEN
    RAISE EXCEPTION 'a second run repeated alerts: %', v_run;
  END IF;

  UPDATE conversations SET last_reply_at = now() - interval '50 minutes', last_inbound_at = now() - interval '40 minutes'
  WHERE id = 'd0000000-0000-4000-8000-000000000001';
  SELECT * INTO v_run FROM raise_sla_alerts();
  IF v_run.unanswered_chats <> 1 THEN
    RAISE EXCEPTION 'a new wait after a reply raised no alert';
  END IF;

  INSERT INTO sla_alert_rules (account_id, enabled) VALUES (v_acc, FALSE);
  DELETE FROM notifications;
  SELECT * INTO v_run FROM raise_sla_alerts();
  IF (v_run.stalled_deals, v_run.unanswered_chats) IS DISTINCT FROM (0, 0) THEN
    RAISE EXCEPTION 'alerts were raised for an account that turned them off: %', v_run;
  END IF;

  -- monthly_roi_inputs: only deals won inside the month, rupees only.
  UPDATE deals SET status = 'won', value = 100, currency = 'INR';
  UPDATE deals SET closed_at = '2026-11-01T00:00:00Z' WHERE title = 'assigned';
  UPDATE deals SET closed_at = '2026-12-01T00:00:00Z' WHERE title = 'fresh';
  INSERT INTO deals (user_id, account_id, pipeline_id, stage_id, title, status, value, currency)
  VALUES (v_owner, v_acc, 'f0000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'dollars', 'won', 70, 'USD');
  UPDATE deals SET closed_at = '2026-11-30T23:59:59Z' WHERE title = 'dollars';
  SELECT * INTO v_run FROM monthly_roi_inputs('2026-11') WHERE account_id = v_acc;
  IF (v_run.deals_won_count, v_run.deals_won_value_inr) IS DISTINCT FROM (2::bigint, 100::numeric)
     OR v_run.recipients IS DISTINCT FROM ARRAY['owner@ci.test'] THEN
    RAISE EXCEPTION 'wrong ROI inputs: %', v_run;
  END IF;
  INSERT INTO monthly_roi_receipts (account_id, billing_month, sent_at) VALUES (v_acc, '2026-11', now());
  IF EXISTS (SELECT 1 FROM monthly_roi_inputs('2026-11') WHERE account_id = v_acc) THEN
    RAISE EXCEPTION 'an account whose receipt was sent is listed again';
  END IF;

  -- claim_webhook_events: a claim runs out, and a worker that keeps dying
  -- on one event does not get it a sixth time.
  INSERT INTO webhook_events (dedupe_key, event_type, payload, status, attempts, next_retry_at) VALUES
    ('due', 'message:text', '{}', 'pending', 0, now() - interval '1 second'),
    ('later', 'message:text', '{}', 'pending', 1, now() + interval '1 minute'),
    ('running', 'message:text', '{}', 'processing', 1, now() + interval '1 minute'),
    ('worker died', 'message:text', '{}', 'processing', 1, now() - interval '1 second'),
    ('kills workers', 'message:text', '{}', 'processing', 5, now() - interval '1 second');
  IF (SELECT array_agg(dedupe_key ORDER BY dedupe_key) FROM claim_webhook_events(25))
     IS DISTINCT FROM ARRAY['due', 'worker died'] THEN
    RAISE EXCEPTION 'claim_webhook_events handed out the wrong events';
  END IF;
  IF (SELECT status FROM webhook_events WHERE dedupe_key = 'kills workers') IS DISTINCT FROM 'dead_letter' THEN
    RAISE EXCEPTION 'an event that keeps killing its worker was not set aside';
  END IF;

  -- assign_conversation_round_robin: whoever has the fewest open chats and
  -- may answer; a chat somebody already has stays with them.
  UPDATE conversations SET assigned_agent_id = v_owner WHERE id = 'd0000000-0000-4000-8000-000000000002';
  IF assign_conversation_round_robin(v_acc, 'c0000000-0000-4000-8000-000000000001') IS DISTINCT FROM v_agent THEN
    RAISE EXCEPTION 'round robin did not pick the member with the fewest open chats';
  END IF;
  UPDATE profiles SET account_role = 'viewer' WHERE user_id = v_agent;
  IF assign_conversation_round_robin(v_acc, 'c0000000-0000-4000-8000-000000000002') IS DISTINCT FROM v_owner
     OR assign_conversation_round_robin(v_acc, 'c0000000-0000-4000-8000-000000000001') IS DISTINCT FROM v_owner THEN
    RAISE EXCEPTION 'round robin gave a chat to a viewer or took one from its owner';
  END IF;

  -- create_broadcast_with_recipients: the first pass holds the lock, and
  -- a resume knows which number it went out from.
  PERFORM create_broadcast_with_recipients(
    v_acc, v_owner, 'b', 'promo', 'en_US', 1,
    ARRAY['c0000000-0000-4000-8000-000000000001']::uuid[], '[["Ann"]]'::jsonb, 'pn-2'
  );
  IF NOT EXISTS (
    SELECT 1 FROM broadcasts b JOIN broadcast_recipients r ON r.broadcast_id = b.id
    WHERE b.account_id = v_acc AND b.phone_number_id = 'pn-2'
      AND broadcast_delivery_in_flight(b.id) AND r.template_params = '["Ann"]'::jsonb
  ) THEN
    RAISE EXCEPTION 'a new broadcast is not locked for its first pass or lost its number';
  END IF;

  RAISE NOTICE 'worker checks passed';
END;
$$;

ROLLBACK;
