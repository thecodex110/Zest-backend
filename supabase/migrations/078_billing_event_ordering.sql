-- ============================================================
-- 078_billing_event_ordering.sql
--
-- Razorpay retries failed webhooks for up to 24 hours and does not
-- promise delivery order, so an older `subscription.halted` can arrive
-- after a newer `subscription.charged`. Remember when the last applied
-- event happened so the webhook can ignore anything older.
--
-- NULL means "no event applied since this column was added"; the next
-- event is then applied unconditionally.
-- ============================================================

ALTER TABLE public.account_subscriptions
  ADD COLUMN IF NOT EXISTS razorpay_event_at TIMESTAMPTZ;

COMMENT ON COLUMN public.account_subscriptions.razorpay_event_at IS
  'created_at of the newest Razorpay subscription event applied to this row. Older events are ignored.';
