-- ============================================================
-- 072_webhook_events_queue.sql
--
-- Module 2: Durable async WhatsApp webhook intake queue,
-- SKIP LOCKED atomic claiming, exponential backoff, dead-letter
-- storage, and 30-day purge RPC.
--
-- Security:
--   - RLS enabled with ZERO anon/authenticated policies.
--   - Explicitly REVOKE ALL from anon/authenticated to override
--     default privileges from 064_explicit_api_grants.sql.
--   - Only `service_role` may read/write or call worker RPCs.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key TEXT UNIQUE NOT NULL,
  account_id UUID NULL REFERENCES public.accounts(id) ON DELETE SET NULL,
  phone_number_id TEXT,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'done', 'dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_poll
  ON public.webhook_events (status, next_retry_at)
  WHERE status IN ('pending', 'processing');

CREATE INDEX IF NOT EXISTS idx_webhook_events_account_dlq
  ON public.webhook_events (account_id, received_at DESC)
  WHERE status = 'dead_letter';

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.webhook_events FROM anon, authenticated;
GRANT ALL ON public.webhook_events TO service_role;

CREATE OR REPLACE FUNCTION public.claim_webhook_events(batch_size INTEGER DEFAULT 25)
RETURNS SETOF public.webhook_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH candidate AS (
    SELECT id
    FROM public.webhook_events
    WHERE (
      status = 'pending' AND next_retry_at <= NOW()
    ) OR (
      status = 'processing' AND next_retry_at <= NOW() - INTERVAL '5 minutes'
    )
    ORDER BY received_at ASC
    LIMIT GREATEST(1, LEAST(COALESCE(batch_size, 25), 100))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.webhook_events we
  SET
    status = 'processing',
    attempts = we.attempts + 1,
    next_retry_at = NOW() + INTERVAL '5 minutes'
  FROM candidate
  WHERE we.id = candidate.id
  RETURNING we.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_old_webhook_events()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.webhook_events
  WHERE status = 'done'
    AND processed_at < NOW() - INTERVAL '30 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_webhook_events(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_webhook_events(INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.purge_old_webhook_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_webhook_events() TO service_role;
