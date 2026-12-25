"use client";

import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";

interface WabaRow {
  phone_number_id: string;
  waba_id: string | null;
  status: string;
  is_primary?: boolean;
}

/**
 * Agency Client / Multi-WABA Switcher.
 * Shows only when an account has 2+ WhatsApp numbers connected (Business/Agency).
 */
export function WabaSwitcher({
  onSelect,
}: {
  onSelect?: (phoneNumberId: string) => void;
}) {
  const { accountId } = useAuth();
  const [numbers, setNumbers] = useState<WabaRow[]>([]);
  const [selected, setSelected] = useState<string>("");

  useEffect(() => {
    if (!accountId) return;
    const supabase = createClient();
    supabase
      .from("whatsapp_config")
      .select("phone_number_id, waba_id, status, is_primary")
      .eq("account_id", accountId)
      .order("is_primary", { ascending: false })
      .then(({ data }) => {
        const rows = (data ?? []) as WabaRow[];
        setNumbers(rows);
        if (rows[0]?.phone_number_id) setSelected(rows[0].phone_number_id);
      });
  }, [accountId]);

  if (numbers.length < 2) return null;

  return (
    <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-foreground">
      <Phone className="size-3.5 text-primary" aria-hidden="true" />
      <select
        aria-label="Active WhatsApp number"
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
          onSelect?.(e.target.value);
        }}
        className="bg-transparent font-mono text-xs outline-none"
      >
        {numbers.map((n) => (
          <option key={n.phone_number_id} value={n.phone_number_id}>
            {n.phone_number_id}
            {n.is_primary ? " (Primary)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
