import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { findOrCreateContactIds } from "./bulk";

interface Row {
  id: string;
  account_id: string;
  phone: string;
}

/** `contacts` with its unique (account, number) index. */
function contactsDb(rows: Row[], beforeInsert?: () => void) {
  const stats = { selects: 0, inserts: 0 };
  let ids = 0;
  const db = {
    from: () => {
      let account = "";
      let numbers: string[] = [];
      let from = 0;
      let insert: Omit<Row, "id">[] | null = null;
      let single = false;
      const b: Record<string, unknown> = {
        select: () => b,
        order: () => b,
        eq: (_col: string, value: string) => {
          account = value;
          return b;
        },
        in: (_col: string, values: string[]) => {
          numbers = values;
          return b;
        },
        range: (start: number) => {
          from = start;
          return b;
        },
        insert: (value: Omit<Row, "id"> | Omit<Row, "id">[]) => {
          insert = Array.isArray(value) ? value : [value];
          return b;
        },
        single: () => {
          single = true;
          return b;
        },
        then: (resolve: (r: unknown) => unknown) => {
          if (!insert) {
            stats.selects++;
            const hits = rows.filter((r) => r.account_id === account && numbers.includes(r.phone));
            return resolve({ data: hits.slice(from), error: null });
          }
          stats.inserts++;
          beforeInsert?.();
          beforeInsert = undefined;
          const taken = insert.some((n) =>
            rows.some((r) => r.account_id === n.account_id && r.phone === n.phone),
          );
          if (taken) return resolve({ data: null, error: { code: "23505", message: "duplicate" } });
          const added = insert.map((n) => ({ ...n, id: `new-${++ids}` }));
          rows.push(...added);
          return resolve({ data: single ? added[0] : added, error: null });
        },
      };
      return b;
    },
  } as unknown as SupabaseClient;
  return { db, stats };
}

describe("findOrCreateContactIds", () => {
  it("uses the contacts of this account and creates the others", async () => {
    const rows = [
      { id: "mine", account_id: "a", phone: "14155550001" },
      { id: "theirs", account_id: "b", phone: "14155550002" },
    ];
    const ids = await findOrCreateContactIds(contactsDb(rows).db, "a", "u", [
      "14155550001",
      "14155550002",
      "14155550002",
    ]);
    expect(ids.get("14155550001")).toBe("mine");
    expect(ids.get("14155550002")).toBe("new-1");
    expect(rows).toHaveLength(3);
  });

  it("treats a trunk 0 as the same person, saved or new", async () => {
    const rows = [{ id: "saved", account_id: "a", phone: "370063949836" }];
    const ids = await findOrCreateContactIds(contactsDb(rows).db, "a", "u", [
      "37063949836",
      "491701234567",
      "4901701234567",
    ]);
    expect(ids.get("37063949836")).toBe("saved");
    expect(ids.get("491701234567")).toBe("new-1");
    expect(ids.get("4901701234567")).toBe("new-1");
  });

  it("settles the batch one by one when somebody creates a contact meanwhile", async () => {
    const rows: Row[] = [];
    const { db } = contactsDb(rows, () =>
      rows.push({ id: "raced", account_id: "a", phone: "14155550002" }),
    );
    const ids = await findOrCreateContactIds(db, "a", "u", ["14155550001", "14155550002"]);
    expect(ids.get("14155550002")).toBe("raced");
    expect(ids.get("14155550001")).toMatch(/^new-/);
  });

  it("needs a handful of queries for a thousand new numbers", async () => {
    const { db, stats } = contactsDb([]);
    const phones = Array.from({ length: 1000 }, (_, i) => `1415${5550000 + i}`);
    const ids = await findOrCreateContactIds(db, "a", "u", phones);
    expect(ids.size).toBe(1000);
    expect(stats.inserts).toBe(5);
    expect(stats.selects).toBeLessThanOrEqual(40);
  });
});
