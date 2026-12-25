#!/usr/bin/env node
/**
 * Non-destructive database schema & migration health check.
 * Never logs secret keys or user PII.
 * Run via: npm run db:check
 */
import { createClient } from "@supabase/supabase-js";

const REQUIRED_TABLES = [
  "accounts",
  "profiles",
  "account_invitations",
  "contacts",
  "contact_tags",
  "contact_notes",
  "contact_custom_values",
  "tags",
  "custom_fields",
  "pipelines",
  "pipeline_stages",
  "deals",
  "conversations",
  "messages",
  "message_reactions",
  "message_templates",
  "broadcasts",
  "broadcast_recipients",
  "automations",
  "automation_steps",
  "automation_logs",
  "automation_pending_executions",
  "flows",
  "flow_nodes",
  "flow_runs",
  "flow_run_events",
  "quick_replies",
  "member_presence",
  "ai_configs",
  "ai_knowledge_documents",
  "ai_knowledge_chunks",
  "ai_usage_log",
  "notifications",
  "api_keys",
  "webhook_endpoints",
  "whatsapp_config",
  "pending_message_statuses",
];

const REQUIRED_COLUMNS = [
  { table: "contacts", columns: "wa_user_id,wa_parent_user_id,wa_username,referral_source,referral_received_at" },
  { table: "messages", columns: "error_code,error_title,error_details" },
  { table: "conversations", columns: "first_inbound_at" },
  { table: "whatsapp_config", columns: "app_secret_binding" },
];

const REQUIRED_BUCKETS = ["chat-media", "flow-media", "avatars"];

const COMMERCIAL_TABLES_071_077 = [
  "account_subscriptions",
  "addon_orders",
  "billing_webhook_events",
  "webhook_events",
  "meta_rate_cards",
  "whatsapp_service_ledger",
  "service_billable_dedup",
  "playbook_installs",
  "sla_alert_rules",
  "referral_codes",
  "referral_attributions",
  "referral_commissions",
  "migration_jobs",
  "monthly_roi_receipts",
];

const COMMERCIAL_COLUMNS_071_077 = [
  { table: "conversations", columns: "free_entry_point_source,free_entry_expires_at,is_sandbox" },
  { table: "contacts", columns: "consent_status,is_sandbox" },
  { table: "deals", columns: "is_sandbox" },
  { table: "whatsapp_config", columns: "is_primary,quality_rating,messaging_limit_tier,quality_checked_at" },
];

const TABLE_PROBE_COLUMN = {
  member_presence: "user_id",
  account_subscriptions: "account_id",
  meta_rate_cards: "country_code",
  whatsapp_service_ledger: "account_id",
  service_billable_dedup: "wamid",
  sla_alert_rules: "account_id",
  referral_attributions: "referred_account_id",
};

const STRICT_COMMERCIAL =
  process.argv.includes("--include-commercial") ||
  process.env.CHECK_COMMERCIAL_SCHEMA === "true";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
    process.exit(1);
  }

  let parsedOrigin = "(invalid URL)";
  try {
    parsedOrigin = new URL(url).origin;
  } catch {
    console.error("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey);
  console.log(`Checking Supabase project at ${parsedOrigin}...`);

  const missingTables = [];
  const otherErrors = [];

  for (const table of REQUIRED_TABLES) {
    const probeCol = TABLE_PROBE_COLUMN[table] ?? "id";
    const res = await admin.from(table).select(probeCol).limit(1);
    if (res.error) {
      if (res.error.code === "PGRST205" || res.error.code === "42P01") {
        missingTables.push(table);
      } else {
        otherErrors.push(`${table}: ${res.error.code ?? "ERR"} ${res.error.message}`);
      }
    }
  }

  for (const check of REQUIRED_COLUMNS) {
    if (missingTables.includes(check.table)) continue;
    const res = await admin.from(check.table).select(check.columns).limit(1);
    if (res.error) {
      otherErrors.push(`${check.table} columns (${check.columns}): ${res.error.code ?? "ERR"} ${res.error.message}`);
    }
  }

  const { data: buckets, error: bucketsError } = await admin.storage.listBuckets();
  const bucketMap = new Map((buckets ?? []).map((b) => [b.id, b]));
  const missingBuckets = bucketsError
    ? REQUIRED_BUCKETS
    : REQUIRED_BUCKETS.filter((b) => !bucketMap.has(b));
  const publicBuckets = bucketsError
    ? []
    : REQUIRED_BUCKETS.filter((b) => bucketMap.get(b)?.public === true);

  const usersRes = await admin.auth.admin.listUsers({ page: 1, perPage: 100 });
  let orphanCount = 0;
  if (!usersRes.error && !missingTables.includes("profiles")) {
    for (const u of usersRes.data.users) {
      const { data: prof } = await admin
        .from("profiles")
        .select("id, account_id, account_role")
        .eq("user_id", u.id)
        .maybeSingle();
      if (!prof || !prof.account_id || !prof.account_role) {
        orphanCount++;
      }
    }
  }

  const missingCommercialTables = [];
  const commercialErrors = [];

  for (const table of COMMERCIAL_TABLES_071_077) {
    const probeCol = TABLE_PROBE_COLUMN[table] ?? "id";
    const res = await admin.from(table).select(probeCol).limit(1);
    if (res.error) {
      if (res.error.code === "PGRST205" || res.error.code === "42P01") {
        missingCommercialTables.push(table);
      } else {
        commercialErrors.push(`${table}: ${res.error.code ?? "ERR"} ${res.error.message}`);
      }
    }
  }

  for (const check of COMMERCIAL_COLUMNS_071_077) {
    if (missingTables.includes(check.table)) continue;
    const res = await admin.from(check.table).select(check.columns).limit(1);
    if (res.error) {
      commercialErrors.push(`${check.table} columns (${check.columns}): ${res.error.code ?? "ERR"} ${res.error.message}`);
    }
  }

  console.log(
    `Tables checked: ${REQUIRED_TABLES.length - missingTables.length}/${REQUIRED_TABLES.length} present.`,
  );
  console.log(
    `Commercial tables (071–077): ${COMMERCIAL_TABLES_071_077.length - missingCommercialTables.length}/${COMMERCIAL_TABLES_071_077.length} present${STRICT_COMMERCIAL ? " (strict)" : " (advisory; pass --include-commercial or CHECK_COMMERCIAL_SCHEMA=true to enforce)"}.`,
  );
  if (missingCommercialTables.length > 0) {
    const log = STRICT_COMMERCIAL ? console.error : console.warn;
    log(
      `Pending 071–077 tables (${missingCommercialTables.length}): ${missingCommercialTables.join(", ")}`,
    );
  }
  if (commercialErrors.length > 0) {
    const log = STRICT_COMMERCIAL ? console.error : console.warn;
    log(`Commercial schema (071–077) notes:\n- ${commercialErrors.join("\n- ")}`);
  }
  if (missingTables.length > 0) {
    console.error(`Missing tables (${missingTables.length}): ${missingTables.join(", ")}`);
  }
  if (otherErrors.length > 0) {
    console.error(`Table errors:\n- ${otherErrors.join("\n- ")}`);
  }
  if (bucketsError) {
    console.error(`Storage bucket check failed: ${bucketsError.message}`);
  } else if (missingBuckets.length > 0) {
    console.error(`Missing storage buckets: ${missingBuckets.join(", ")}`);
  } else if (publicBuckets.length > 0) {
    console.error(`Storage buckets must be private (migration 069): ${publicBuckets.join(", ")}`);
  } else {
    console.log(`Storage buckets present and private: ${REQUIRED_BUCKETS.join(", ")}`);
  }

  if (usersRes.error) {
    console.error(`Auth user check failed: ${usersRes.error.message}`);
  } else if (missingTables.includes("profiles")) {
    console.log(
      `Auth users checked (first page): ${usersRes.data.users.length} (profile link check skipped — public.profiles missing)`,
    );
  } else {
    console.log(
      `Auth users checked (first page): ${usersRes.data.users.length}, unlinked/missing profile: ${orphanCount}`,
    );
  }

  const commercialFailed =
    STRICT_COMMERCIAL &&
    (missingCommercialTables.length > 0 || commercialErrors.length > 0);

  if (
    missingTables.length > 0 ||
    missingBuckets.length > 0 ||
    publicBuckets.length > 0 ||
    otherErrors.length > 0 ||
    commercialFailed
  ) {
    console.error(
      "\nSchema check FAILED. Link and push repository migrations:\n  npx.cmd supabase login\n  npx.cmd supabase link --project-ref <your-project-ref>\n  npx.cmd supabase db push --remote\nSee docs/database-repair.md for full steps.",
    );
    process.exit(1);
  }

  console.log("\nDatabase schema check PASSED.");
}

main().catch((err) => {
  console.error("Schema check aborted:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
