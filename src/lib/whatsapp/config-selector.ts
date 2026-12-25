import type { SupabaseClient } from "@supabase/supabase-js";

export interface SelectedWhatsAppConfig {
  id: string;
  account_id: string;
  user_id: string;
  phone_number_id: string;
  waba_id: string | null;
  access_token: string;
  status: string;
  is_primary?: boolean;
}

/**
 * Multi-WABA safe lookup against `whatsapp_config`.
 *
 * - Never calls `.single()` / `.maybeSingle()` filtered only by `account_id`,
 *   preventing `PGRST116` errors once an account connects 2+ numbers (migration 076).
 * - When `phoneNumberId` is provided, strictly matches that exact number inside
 *   `accountId` (never silently falls back to primary).
 * - When `phoneNumberId` is omitted, prefers `is_primary DESC, created_at ASC LIMIT 1`
 *   and gracefully retries without `is_primary` if migration 076 is not pushed yet (42703).
 */
export async function queryAccountWhatsAppConfig<T = SelectedWhatsAppConfig>(
  db: SupabaseClient,
  accountId: string,
  options?: {
    columns?: string;
    phoneNumberId?: string | null;
  },
): Promise<{ data: T | null; error: unknown }> {
  const columns = options?.columns ?? "*";
  const trimmed = options?.phoneNumberId?.trim();

  if (trimmed) {
    const res = await db
      .from("whatsapp_config")
      .select(columns)
      .eq("account_id", accountId)
      .eq("phone_number_id", trimmed)
      .limit(1);
    if (res.error) return { data: null, error: res.error };
    const rows = (res.data ?? []) as T[];
    return { data: rows[0] ?? null, error: null };
  }

  const res = await db
    .from("whatsapp_config")
    .select(columns)
    .eq("account_id", accountId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1);

  if (res.error && (res.error as { code?: string }).code === "42703") {
    const fallback = await db
      .from("whatsapp_config")
      .select(columns)
      .eq("account_id", accountId)
      .order("created_at", { ascending: true })
      .limit(1);
    if (fallback.error) return { data: null, error: fallback.error };
    const fallbackRows = (fallback.data ?? []) as T[];
    return { data: fallbackRows[0] ?? null, error: null };
  }

  if (res.error) return { data: null, error: res.error };
  const rows = (res.data ?? []) as T[];
  return { data: rows[0] ?? null, error: null };
}

export async function resolveAccountWhatsAppConfig(
  db: SupabaseClient,
  accountId: string,
  requestedPhoneNumberId?: string | null,
): Promise<SelectedWhatsAppConfig | null> {
  const { data, error } = await queryAccountWhatsAppConfig<SelectedWhatsAppConfig>(
    db,
    accountId,
    {
      columns:
        "id, account_id, user_id, phone_number_id, waba_id, access_token, status, is_primary",
      phoneNumberId: requestedPhoneNumberId,
    },
  );
  if (error || !data) return null;
  return data;
}
