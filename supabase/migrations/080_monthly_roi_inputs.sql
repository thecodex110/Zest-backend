-- ============================================================
-- 080_monthly_roi_inputs.sql
--
-- Everything the monthly ROI receipt worker needs, in one query instead
-- of three per account. Lists accounts whose receipt for the month has
-- not been emailed yet, so a rerun picks up only what is left.
--
-- Deals count towards the month they were won in (deals.closed_at, UTC,
-- the same month boundary as whatsapp_service_ledger). The worker used
-- to report every deal ever won, every month. The receipt shows rupees,
-- so only INR deals add to the value.
-- ============================================================

CREATE OR REPLACE FUNCTION public.monthly_roi_inputs(p_month TEXT)
RETURNS TABLE (
  account_id UUID,
  account_name TEXT,
  deals_won_count BIGINT,
  deals_won_value_inr NUMERIC,
  delivered_service_count BIGINT,
  ctwa_free_count BIGINT,
  recipients TEXT[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH bounds AS (
    SELECT to_date(p_month, 'YYYY-MM')::timestamp AT TIME ZONE 'UTC' AS month_start,
           (to_date(p_month, 'YYYY-MM') + interval '1 month') AT TIME ZONE 'UTC' AS month_end
  )
  SELECT a.id, a.name, d.won, d.value_inr, l.delivered, l.ctwa, m.emails
  FROM accounts a
  CROSS JOIN bounds b
  CROSS JOIN LATERAL (
    SELECT count(*) AS won,
           COALESCE(sum(deals.value) FILTER (WHERE deals.currency = 'INR'), 0) AS value_inr
    FROM deals
    WHERE deals.account_id = a.id
      AND deals.status = 'won'
      AND NOT deals.is_sandbox
      AND deals.closed_at >= b.month_start
      AND deals.closed_at < b.month_end
  ) d
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(w.delivered_service_count), 0) AS delivered,
           COALESCE(sum(w.ctwa_free_count), 0) AS ctwa
    FROM whatsapp_service_ledger w
    WHERE w.account_id = a.id AND w.billing_month = p_month
  ) l
  CROSS JOIN LATERAL (
    SELECT COALESCE(array_agg(p.email ORDER BY p.email), '{}') AS emails
    FROM profiles p
    WHERE p.account_id = a.id
      AND p.account_role IN ('owner', 'admin')
      AND p.email <> ''
  ) m
  WHERE NOT EXISTS (
    SELECT 1 FROM monthly_roi_receipts r
    WHERE r.account_id = a.id AND r.billing_month = p_month AND r.sent_at IS NOT NULL
  )
  ORDER BY a.id
$$;

REVOKE ALL ON FUNCTION public.monthly_roi_inputs(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.monthly_roi_inputs(TEXT) TO service_role;
