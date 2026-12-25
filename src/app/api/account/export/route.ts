import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";

/** Neutralize CSV spreadsheet formula injection (=, +, -, @). */
function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

function toCsv(headers: readonly string[], rows: Array<Record<string, unknown>>): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => csvCell(row[h])).join(","));
  }
  return lines.join("\n");
}

/**
 * GET /api/account/export — Owner/Admin only.
 *
 * ANTI-LOCK-IN INVARIANT: Intentionally NEVER checks subscription status
 * or plan limits. Always works even when past_due, canceled, or expired.
 *
 * Optional query `?format=contacts-csv | deals-csv | templates-json | conversations-json | bundle`
 */
export async function GET(request: Request) {
  try {
    const ctx = await requireRole("admin");
    const url = new URL(request.url);
    const format = url.searchParams.get("format") ?? "bundle";

    const [{ data: contacts }, { data: deals }, { data: templates }, { data: conversations }] =
      await Promise.all([
        ctx.supabase
          .from("contacts")
          .select("id, phone, name, email, company, wa_username, referral_received_at, created_at, updated_at")
          .eq("account_id", ctx.accountId)
          .order("created_at", { ascending: false }),
        ctx.supabase
          .from("deals")
          .select("id, title, value, currency, status, pipeline_id, stage_id, contact_id, notes, expected_close_date, created_at, updated_at")
          .eq("account_id", ctx.accountId)
          .order("created_at", { ascending: false }),
        ctx.supabase
          .from("message_templates")
          .select("id, name, category, language, status, header_type, header_content, body_text, footer_text, quality_score, created_at")
          .eq("account_id", ctx.accountId)
          .order("created_at", { ascending: false }),
        ctx.supabase
          .from("conversations")
          .select("id, contact_id, status, unread_count, last_message_text, last_message_at, last_inbound_at, last_reply_at, closed_at, created_at")
          .eq("account_id", ctx.accountId)
          .order("created_at", { ascending: false }),
      ]);

    const dateStamp = new Date().toISOString().slice(0, 10);
    const baseHeaders = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };

    if (format === "contacts-csv") {
      const csv = toCsv(
        ["id", "phone", "name", "email", "company", "wa_username", "referral_received_at", "created_at", "updated_at"],
        (contacts ?? []) as Array<Record<string, unknown>>,
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="zest-contacts-${dateStamp}.csv"`,
        },
      });
    }

    if (format === "deals-csv") {
      const csv = toCsv(
        ["id", "title", "value", "currency", "status", "pipeline_id", "stage_id", "contact_id", "notes", "expected_close_date", "created_at", "updated_at"],
        (deals ?? []) as Array<Record<string, unknown>>,
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="zest-deals-${dateStamp}.csv"`,
        },
      });
    }

    if (format === "templates-json") {
      return new NextResponse(JSON.stringify(templates ?? [], null, 2), {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="zest-templates-${dateStamp}.json"`,
        },
      });
    }

    if (format === "conversations-json") {
      return new NextResponse(JSON.stringify(conversations ?? [], null, 2), {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="zest-conversations-${dateStamp}.json"`,
        },
      });
    }

    const bundle = {
      exportedAt: new Date().toISOString(),
      accountId: ctx.accountId,
      accountName: ctx.account.name,
      contacts: contacts ?? [],
      deals: deals ?? [],
      templates: templates ?? [],
      conversations: conversations ?? [],
      csv: {
        contacts: toCsv(
          ["id", "phone", "name", "email", "company", "wa_username", "referral_received_at", "created_at", "updated_at"],
          (contacts ?? []) as Array<Record<string, unknown>>,
        ),
        deals: toCsv(
          ["id", "title", "value", "currency", "status", "pipeline_id", "stage_id", "contact_id", "notes", "expected_close_date", "created_at", "updated_at"],
          (deals ?? []) as Array<Record<string, unknown>>,
        ),
      },
    };

    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="zest-workspace-export-${dateStamp}.json"`,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
