import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { supabaseAdmin } from "@/lib/commercial/admin-client";
import { getPlaybookBySlug } from "@/lib/playbooks/definitions";

const InstallSchema = z.object({
  playbookSlug: z.enum([
    "real-estate-closer",
    "coaching-admissions",
    "interior-b2b-closer",
  ]),
});

/**
 * POST /api/playbooks/install — Owner/Admin only, idempotent.
 * Always creates flows in `'draft'` status (never auto-sends live messages).
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireRole("admin");
    const raw = await request.json().catch(() => null);
    const parsed = InstallSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid playbook slug" }, { status: 400 });
    }

    const playbook = getPlaybookBySlug(parsed.data.playbookSlug);
    if (!playbook) {
      return NextResponse.json({ error: "Playbook not found" }, { status: 404 });
    }

    const admin = supabaseAdmin();

    // Idempotent check
    const { data: existingInstall } = await admin
      .from("playbook_installs")
      .select("id, playbook_slug, created_pipeline_id, created_flow_id, installed_at")
      .eq("account_id", ctx.accountId)
      .eq("playbook_slug", playbook.slug)
      .maybeSingle();

    if (existingInstall) {
      return NextResponse.json({
        status: "already_installed",
        install: existingInstall,
      });
    }

    // 1. Pipeline + stages
    const { data: pipeline, error: pipeErr } = await admin
      .from("pipelines")
      .insert({
        account_id: ctx.accountId,
        user_id: ctx.userId,
        name: playbook.pipelineName,
      })
      .select("id")
      .single();

    if (pipeErr || !pipeline) {
      return NextResponse.json({ error: pipeErr?.message ?? "Failed to create pipeline" }, { status: 500 });
    }

    await admin.from("pipeline_stages").insert(
      playbook.stages.map((s, idx) => ({
        pipeline_id: pipeline.id,
        name: s.name,
        position: idx,
        color: s.color,
      })),
    );

    // 2. Tags (skip duplicates safely)
    const createdTagIds: string[] = [];
    for (const tag of playbook.tags) {
      const { data: existingTag } = await admin
        .from("tags")
        .select("id")
        .eq("account_id", ctx.accountId)
        .ilike("name", tag.name)
        .maybeSingle();
      if (existingTag?.id) continue;

      const { data: createdTag } = await admin
        .from("tags")
        .insert({
          account_id: ctx.accountId,
          user_id: ctx.userId,
          name: tag.name,
          color: tag.color,
        })
        .select("id")
        .single();
      if (createdTag?.id) createdTagIds.push(createdTag.id);
    }

    // 3. Concise single-bubble Quick Replies
    const createdQuickReplyIds: string[] = [];
    for (const qr of playbook.quickReplies) {
      const { data: createdQr } = await admin
        .from("quick_replies")
        .insert({
          account_id: ctx.accountId,
          user_id: ctx.userId,
          title: qr.title,
          kind: "text",
          content_text: qr.contentText,
        })
        .select("id")
        .single();
      if (createdQr?.id) createdQuickReplyIds.push(createdQr.id);
    }

    // 4. Draft Flow (graceful fallback — NEVER active automatically)
    let createdFlowId: string | null = null;
    let warning: string | null = null;
    try {
      const { data: flow, error: flowErr } = await admin
        .from("flows")
        .insert({
          account_id: ctx.accountId,
          user_id: ctx.userId,
          name: playbook.draftFlow.name,
          description: playbook.draftFlow.description,
          status: "draft",
          trigger_type: playbook.draftFlow.triggerType,
          trigger_config: { keywords: playbook.draftFlow.keywords },
          entry_node_id: playbook.draftFlow.entryNodeKey,
        })
        .select("id")
        .single();

      if (flow && !flowErr) {
        createdFlowId = flow.id;
        await admin.from("flow_nodes").insert(
          playbook.draftFlow.nodes.map((n) => ({
            flow_id: flow.id,
            node_key: n.node_key,
            node_type: n.node_type,
            config: n.config,
          })),
        );
      } else {
        warning = "Pipeline, tags, and quick replies installed. Draft flow could not be added.";
      }
    } catch {
      warning = "Pipeline, tags, and quick replies installed. Draft flow creation was skipped.";
    }

    const { data: install, error: instErr } = await admin
      .from("playbook_installs")
      .insert({
        account_id: ctx.accountId,
        playbook_slug: playbook.slug,
        created_pipeline_id: pipeline.id,
        created_flow_id: createdFlowId,
        created_tag_ids: createdTagIds,
        created_quick_reply_ids: createdQuickReplyIds,
      })
      .select()
      .single();

    if (instErr) {
      return NextResponse.json({ error: instErr.message }, { status: 500 });
    }

    return NextResponse.json({ status: "installed", install, warning }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
