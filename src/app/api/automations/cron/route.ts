import { NextResponse } from 'next/server'
import { refuseUnlessCron } from '@/lib/auth/cron'
import { supabaseAdmin } from '@/lib/automations/admin-client'
import {
  claimPendingExecution,
  expireAwaitingReplies,
  requeueStalledExecutions,
  resumePendingExecution,
} from '@/lib/automations/engine'
import type { AutomationContext } from '@/lib/automations/engine'

export const maxDuration = 60

/** Start no new run after this, so the last one can finish in time. */
const WORK_BUDGET_MS = 40_000
const PAGE_SIZE = 50

/**
 * Drain due `automation_pending_executions` rows. Meant to be hit
 * on a schedule (Vercel Cron / external pinger); see `refuseUnlessCron`
 * for how the caller proves itself.
 *
 * The claim step (status = 'running') serves as a simple lock so
 * overlapping invocations don't double-process rows. Best-effort
 * only; expensive SELECT ... FOR UPDATE is avoided in favor of a
 * two-step UPDATE-by-id.
 */
export async function GET(request: Request) {
  const refused = refuseUnlessCron(request)
  if (refused) return refused

  // Close out wait_for_reply runs whose 24h reply window lapsed. The
  // webhook already refuses to resume them; this just settles their
  // status and explains the outcome on the log.
  const expired = await expireAwaitingReplies()
  const requeued = await requeueStalledExecutions()

  const deadline = Date.now() + WORK_BUDGET_MS
  let processed = 0
  let more = true
  while (more && Date.now() < deadline) {
    const { data: due, error } = await supabaseAdmin()
      .from('automation_pending_executions')
      .select('*')
      .eq('status', 'pending')
      .lte('run_at', new Date().toISOString())
      .order('run_at', { ascending: true })
      .limit(PAGE_SIZE)
    if (error) return NextResponse.json({ error: error.message, processed }, { status: 500 })

    let claimed = 0
    for (const row of due ?? []) {
      // Rows not claimed yet stay due and go out with the next call.
      if (Date.now() >= deadline) break
      if (!(await claimPendingExecution(row.id as string))) continue
      claimed++

      await resumePendingExecution({
        id: row.id as string,
        automation_id: row.automation_id as string,
        // account_id is NOT NULL on automation_pending_executions
        // post-017; the engine uses it for tenant-scoped lookups.
        account_id: row.account_id as string,
        user_id: row.user_id as string,
        contact_id: (row.contact_id as string | null) ?? null,
        log_id: (row.log_id as string | null) ?? null,
        parent_step_id: (row.parent_step_id as string | null) ?? null,
        branch: (row.branch as 'yes' | 'no' | null) ?? null,
        next_step_position: row.next_step_position as number,
        parked_step_id: (row.parked_step_id as string | null) ?? null,
        context: (row.context as AutomationContext) ?? {},
      })
    }
    processed += claimed
    more = (due ?? []).length === PAGE_SIZE && claimed > 0
  }

  return NextResponse.json({ processed, expired, requeued })
}
