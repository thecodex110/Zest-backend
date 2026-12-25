import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/lib/auth/account";

const h = vi.hoisted(() => ({
  requireRole: vi.fn(),
  existingInstall: null as Record<string, unknown> | null,
  dealCount: 0,
  flowShouldFail: false,
  deletedTables: [] as string[],
}));

vi.mock("@/lib/auth/account", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account")>();
  return { ...actual, requireRole: h.requireRole };
});

vi.mock("@/lib/commercial/admin-client", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "playbook_installs") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: h.existingInstall, error: null }),
              }),
            }),
          }),
          insert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => ({ data: { id: "inst-1", ...row }, error: null }),
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: async () => {
                h.deletedTables.push(table);
                return { error: null };
              },
            }),
          }),
        };
      }
      if (table === "pipelines") {
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "pipe-1" }, error: null }),
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: async () => {
                h.deletedTables.push(table);
                return { error: null };
              },
            }),
          }),
        };
      }
      if (table === "pipeline_stages" || table === "flow_nodes") {
        return { insert: async () => ({ error: null }) };
      }
      if (table === "tags") {
        return {
          select: () => ({
            eq: () => ({
              ilike: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "tag-1" }, error: null }),
            }),
          }),
        };
      }
      if (table === "quick_replies") {
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "qr-1" }, error: null }),
            }),
          }),
        };
      }
      if (table === "flows") {
        return {
          insert: () => ({
            select: () => ({
              single: async () =>
                h.flowShouldFail
                  ? { data: null, error: { message: "quota reached" } }
                  : { data: { id: "flow-1" }, error: null },
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: async () => {
                h.deletedTables.push(table);
                return { error: null };
              },
            }),
          }),
        };
      }
      if (table === "deals") {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({ count: h.dealCount, error: null }),
            }),
          }),
        };
      }
      return {};
    },
  }),
}));

import { POST as installPlaybook } from "./route";
import { DELETE as rollbackPlaybook } from "../[installId]/route";

describe("playbook install & safe rollback", () => {
  beforeEach(() => {
    h.requireRole.mockReset();
    h.existingInstall = null;
    h.dealCount = 0;
    h.flowShouldFail = false;
    h.deletedTables = [];
  });

  it("denies non-admin callers with 403", async () => {
    h.requireRole.mockRejectedValue(new ForbiddenError("Admin role required"));
    const res = await installPlaybook(
      new Request("http://localhost/api/playbooks/install", {
        method: "POST",
        body: JSON.stringify({ playbookSlug: "real-estate-closer" }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("is idempotent on re-install", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", userId: "u1", role: "admin" });
    h.existingInstall = { id: "inst-existing", playbook_slug: "real-estate-closer" };
    const res = await installPlaybook(
      new Request("http://localhost/api/playbooks/install", {
        method: "POST",
        body: JSON.stringify({ playbookSlug: "real-estate-closer" }),
      }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("already_installed");
  });

  it("falls back gracefully with a warning when flow creation fails", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", userId: "u1", role: "admin" });
    h.flowShouldFail = true;
    const res = await installPlaybook(
      new Request("http://localhost/api/playbooks/install", {
        method: "POST",
        body: JSON.stringify({ playbookSlug: "coaching-admissions" }),
      }),
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.warning).toBeTruthy();
    expect(json.install.created_flow_id).toBeNull();
  });

  it("blocks rollback with 409 when active deals exist in the pipeline", async () => {
    h.requireRole.mockResolvedValue({ accountId: "acc-1", userId: "u1", role: "admin" });
    h.existingInstall = {
      id: "inst-1",
      created_pipeline_id: "pipe-1",
      created_flow_id: "flow-1",
      created_tag_ids: [],
      created_quick_reply_ids: [],
    };
    h.dealCount = 3;
    const res = await rollbackPlaybook(new Request("http://localhost/api/playbooks/inst-1", { method: "DELETE" }), {
      params: Promise.resolve({ installId: "inst-1" }),
    });
    expect(res.status).toBe(409);
    expect(h.deletedTables).toEqual([]);
  });
});
