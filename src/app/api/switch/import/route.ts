import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import {
  EntitlementError,
  assertEntitlement,
  entitlementErrorResponse,
  isPlanEnforcementEnabled,
} from "@/lib/commercial/entitlements";
import { buildFailedRowsCsv, normalizeSwitchPhone } from "@/lib/switch/presets";

const RowSchema = z.object({
  phone: z.string(),
  name: z.string().optional(),
  email: z.string().optional(),
  company: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const SwitchImportSchema = z.object({
  sourcePlatform: z.enum(["wati", "interakt", "aisensy", "wa_business_app", "generic_csv"]),
  duplicateRule: z.enum(["skip", "merge_tags", "update_empty"]),
  consentAttested: z.boolean(),
  rows: z.array(RowSchema).min(1).max(5000),
});

/**
 * POST /api/switch/import — Admin+, 500-row chunked migration engine.
 * Enforces DPDP Rules 2025 opt-in consent attestation & plan contact quota.
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireRole("admin");
    const raw = await request.json().catch(() => null);
    const parsed = SwitchImportSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid import payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (!parsed.data.consentAttested) {
      return NextResponse.json(
        {
          error:
            "DPDP Rules 2025 opt-in consent attestation is required before importing contacts.",
          code: "CONSENT_ATTESTATION_REQUIRED",
        },
        { status: 400 },
      );
    }

    const admin = supabaseAdmin();
    const validRows: Array<{
      phone: string;
      name?: string;
      email?: string;
      company?: string;
      tags: string[];
    }> = [];
    const failedDetails: Array<{ phone: string; name?: string; reason: string }> = [];

    for (const row of parsed.data.rows) {
      const normalized = normalizeSwitchPhone(row.phone);
      if (!normalized) {
        failedDetails.push({
          phone: row.phone,
          name: row.name,
          reason: "Invalid phone number / missing country code",
        });
        continue;
      }
      validRows.push({
        phone: normalized,
        name: row.name?.trim() || undefined,
        email: row.email?.trim() || undefined,
        company: row.company?.trim() || undefined,
        tags: row.tags ?? [],
      });
    }

    if (isPlanEnforcementEnabled() && validRows.length > 0) {
      try {
        await assertEntitlement(admin, ctx.accountId, "contacts", validRows.length);
      } catch (err) {
        if (err instanceof EntitlementError) return entitlementErrorResponse(err);
        throw err;
      }
    }

    let imported = 0;
    let skippedDupes = 0;
    const consentedAt = new Date().toISOString();
    const CHUNK = 500;

    for (let i = 0; i < validRows.length; i += CHUNK) {
      const slice = validRows.slice(i, i + CHUNK);
      for (const row of slice) {
        const { data: existing } = await admin
          .from("contacts")
          .select("id, name, email, company")
          .eq("account_id", ctx.accountId)
          .eq("phone", row.phone)
          .maybeSingle();

        if (existing?.id) {
          if (parsed.data.duplicateRule === "skip") {
            skippedDupes++;
            continue;
          }
          if (parsed.data.duplicateRule === "update_empty") {
            const patch: Record<string, unknown> = {};
            if (!existing.name && row.name) patch.name = row.name;
            if (!existing.email && row.email) patch.email = row.email;
            if (!existing.company && row.company) patch.company = row.company;
            if (Object.keys(patch).length > 0) {
              await admin.from("contacts").update(patch).eq("id", existing.id);
            }
          }
          skippedDupes++;
          continue;
        }

        const { error: insErr } = await admin.from("contacts").insert({
          account_id: ctx.accountId,
          user_id: ctx.userId,
          phone: row.phone,
          name: row.name ?? row.phone,
          email: row.email ?? null,
          company: row.company ?? null,
          consent_status: "opted_in",
          consent_source: `zest_switch:${parsed.data.sourcePlatform}`,
          consented_at: consentedAt,
        });

        if (insErr) {
          failedDetails.push({
            phone: row.phone,
            name: row.name,
            reason: insErr.message,
          });
        } else {
          imported++;
        }
      }
    }

    await admin.from("migration_jobs").insert({
      account_id: ctx.accountId,
      source_platform: parsed.data.sourcePlatform,
      status: failedDetails.length === 0 ? "completed" : "completed_with_errors",
      total_rows: parsed.data.rows.length,
      imported_rows: imported,
      skipped_dupes: skippedDupes,
      failed_rows: failedDetails.length,
      error_sample: failedDetails.slice(0, 20),
      created_by: ctx.userId,
    });

    return NextResponse.json({
      totalRows: parsed.data.rows.length,
      importedRows: imported,
      skippedDupes,
      failedRows: failedDetails.length,
      failedCsv: failedDetails.length > 0 ? buildFailedRowsCsv(failedDetails) : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
