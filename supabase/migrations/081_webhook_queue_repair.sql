-- ============================================================
-- 081_webhook_queue_repair.sql
--
-- Fixes for the async webhook queue (072):
--   - remember which Meta app signed an event, so the worker can check
--     it against the account that owns the number
--   - stop handing out an event whose worker keeps dying: after five
--     attempts it becomes a dead letter
--   - index the 30-day purge
-- ============================================================

ALTER TABLE public.webhook_events
  ADD COLUMN IF NOT EXISTS signer_fingerprint TEXT;

COMMENT ON COLUMN public.webhook_events.signer_fingerprint IS
  'Hash of the Meta app secret that signed the delivery. Never the secret.';

CREATE INDEX IF NOT EXISTS idx_webhook_events_done
  ON public.webhook_events (processed_at)
  WHERE status = 'done';

CREATE OR REPLACE FUNCTION public.claim_webhook_events(batch_size INTEGER DEFAULT 25)
RETURNS SETOF public.webhook_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.webhook_events
  SET
    status = 'dead_letter',
    last_error = COALESCE(last_error || ' / ', '') || 'The worker stopped before finishing this event'
  WHERE status = 'processing'
    AND next_retry_at <= NOW()
    AND attempts >= 5;

  -- A claim lasts five minutes, far longer than a worker may run.
  RETURN QUERY
  WITH candidate AS (
    SELECT id
    FROM public.webhook_events
    WHERE status IN ('pending', 'processing')
      AND next_retry_at <= NOW()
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

REVOKE ALL ON FUNCTION public.claim_webhook_events(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_webhook_events(INTEGER) TO service_role;
