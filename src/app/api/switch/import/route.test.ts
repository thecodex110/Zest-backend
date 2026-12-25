import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  requireRole: vi.fn(),
  insertedContacts: [] as Array<Record<string, unknown>>,
  jobs: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/auth/account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account")>();
  return { ...actual, requireRole: h.requireRole };
});

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "contacts") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
          insert: async (row: Record<string, unknown>) => {
            h.insertedContacts.push(row);
            return { error: null };
          },
        };
      }
      if (table === "migration_jobs") {
        return {
          insert: async (row: Record<string, unknown>) => {
            h.jobs.push(row);
            return { error: null };
          },
        };
      }
      return {};
    },
  }),
}));

import { POST } from "./route";

describe("POST /api/switch/import", () => {
  beforeEach(() => {
    h.requireRole.mockReset();
    h.insertedContacts = [];
    h.jobs = [];
  });

  it("blocks imports lacking mandatory DPDP opt-in consent attestation", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", userId: "u1", role: "admin" });
    const res = await POST(
      new Request("http://localhost/api/switch/import", {
        method: "POST",
        body: JSON.stringify({
          sourcePlatform: "wati",
          duplicateRule: "skip",
          consentAttested: false,
          rows: [{ phone: "9820000101", name: "Raj" }],
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("CONSENT_ATTESTATION_REQUIRED");
  });

  it("normalizes E.164 phones, logs consent, and emits failed-rows CSV", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", userId: "u1", role: "admin" });
    const res = await POST(
      new Request("http://localhost/api/switch/import", {
        method: "POST",
        body: JSON.stringify({
          sourcePlatform: "interakt",
          duplicateRule: "skip",
          consentAttested: true,
          rows: [
            { phone: "9820000101", name: "Raj" },
            { phone: "invalid", name: "Bad" },
          ],
        }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.importedRows).toBe(1);
    expect(json.failedRows).toBe(1);
    expect(json.failedCsv).toContain("invalid");
    expect(h.insertedContacts[0].consent_status).toBe("opted_in");
    expect(h.jobs).toHaveLength(1);
  });
});
