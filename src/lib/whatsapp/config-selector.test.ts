import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAccountWhatsAppConfig } from "./config-selector";

function makeDb(rows: Array<Record<string, unknown>>) {
  return {
    from: () => {
      const filters: Array<[string, unknown]> = [];
      const chain = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          filters.push([col, val]);
          return chain;
        },
        order: () => chain,
        limit: async (n: number) => ({
          data: rows
            .filter((r) => filters.every(([c, v]) => r[c] === v))
            .slice(0, n),
          error: null,
        }),
        maybeSingle: async () => ({
          data:
            rows.find((r) => filters.every(([c, v]) => r[c] === v)) ?? null,
          error: null,
        }),
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

describe("resolveAccountWhatsAppConfig (multi-WABA)", () => {
  const rows = [
    { id: "1", account_id: "acc-1", phone_number_id: "pn-primary", is_primary: true },
    { id: "2", account_id: "acc-1", phone_number_id: "pn-client-b", is_primary: false },
    { id: "3", account_id: "acc-2", phone_number_id: "pn-foreign", is_primary: true },
  ];

  it("returns the exact requested phone_number_id scoped to account_id", async () => {
    const db = makeDb(rows);
    expect((await resolveAccountWhatsAppConfig(db, "acc-1", "pn-client-b"))?.id).toBe("2");
  });

  it("NEVER falls back silently to primary when requested phone_number_id is missing or foreign", async () => {
    const db = makeDb(rows);
    expect(await resolveAccountWhatsAppConfig(db, "acc-1", "pn-foreign")).toBeNull();
    expect(await resolveAccountWhatsAppConfig(db, "acc-1", "pn-nonexistent")).toBeNull();
  });

  it("picks primary when no explicit phone_number_id is passed", async () => {
    const db = makeDb(rows);
    expect((await resolveAccountWhatsAppConfig(db, "acc-1"))?.phone_number_id).toBe("pn-primary");
  });
});
