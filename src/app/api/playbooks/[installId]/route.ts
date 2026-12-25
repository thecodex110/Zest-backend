import { NextResponse } from "next/server";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";

/**
 * DELETE /api/playbooks/[installId] — Safe rollback.
 * Refuses deletion when active deals are already attached to the pipeline.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ installId: string }> },
) {
  try {
    const ctx = await requireRole("admin");
    const { installId } = await context.params;
    const admin = supabaseAdmin();

    const { data: install, error: readErr } = await admin
      .from("playbook_installs")
      .select("*")
      .eq("id", installId)
      .eq("account_id", ctx.accountId)
      .maybeSingle();

    if (readErr) {
      return NextResponse.json({ error: readErr.message }, { status: 500 });
    }
    if (!install) {
      return NextResponse.json({ error: "Playbook install not found" }, { status: 404 });
    }

    if (install.created_pipeline_id) {
      const { count } = await admin
        .from("deals")
        .select("id", { count: "exact", head: true })
        .eq("account_id", ctx.accountId)
        .eq("pipeline_id", install.created_pipeline_id);

      if ((count ?? 0) > 0) {
        return NextResponse.json(
          {
            error:
              "Cannot rollback this playbook because deals already exist inside its pipeline. Move or remove those deals first.",
            code: "PIPELINE_HAS_DEALS",
          },
          { status: 409 },
        );
      }
      await admin
        .from("pipelines")
        .delete()
        .eq("id", install.created_pipeline_id)
        .eq("account_id", ctx.accountId);
    }

    if (install.created_flow_id) {
      await admin
        .from("flows")
        .delete()
        .eq("id", install.created_flow_id)
        .eq("account_id", ctx.accountId);
    }

    const tagIds = Array.isArray(install.created_tag_ids)
      ? (install.created_tag_ids as string[])
      : [];
    if (tagIds.length > 0) {
      await admin.from("tags").delete().in("id", tagIds).eq("account_id", ctx.accountId);
    }

    const qrIds = Array.isArray(install.created_quick_reply_ids)
      ? (install.created_quick_reply_ids as string[])
      : [];
    if (qrIds.length > 0) {
      await admin
        .from("quick_replies")
        .delete()
        .in("id", qrIds)
        .eq("account_id", ctx.accountId);
    }

    await admin
      .from("playbook_installs")
      .delete()
      .eq("id", installId)
      .eq("account_id", ctx.accountId);

    return NextResponse.json({ success: true, rolledBack: installId });
  } catch (err) {
    return toErrorResponse(err);
  }
}
