import { describe, expect, it } from "vitest";
import { loadConfig } from "../../mcp-server/src/config";

describe("mcp-server loadConfig dual-alias env support", () => {
  it("loads preferred ZEST_* env vars", () => {
    const cfg = loadConfig({
      ZEST_BASE_URL: "https://zest.example.com/",
      ZEST_API_KEY: "wacrm_live_zest",
      ZEST_ENABLE_WRITES: "true",
      ZEST_ENABLE_BROADCASTS: "1",
    });
    expect(cfg).toEqual({
      baseUrl: "https://zest.example.com",
      apiKey: "wacrm_live_zest",
      enableWrites: true,
      enableBroadcasts: true,
    });
  });

  it("falls back to legacy WACRM_* aliases when ZEST_* are unset or blank", () => {
    const cfg = loadConfig({
      ZEST_BASE_URL: "   ",
      WACRM_BASE_URL: "https://legacy.example.com/",
      WACRM_API_KEY: "wacrm_live_legacy",
      WACRM_ENABLE_WRITES: "yes",
    });
    expect(cfg).toEqual({
      baseUrl: "https://legacy.example.com",
      apiKey: "wacrm_live_legacy",
      enableWrites: true,
      enableBroadcasts: false,
    });
  });

  it("prefers ZEST_* over WACRM_* when both are provided", () => {
    const cfg = loadConfig({
      ZEST_BASE_URL: "https://new.example.com",
      WACRM_BASE_URL: "https://old.example.com",
      ZEST_API_KEY: "wacrm_live_new",
      WACRM_API_KEY: "wacrm_live_old",
    });
    expect(cfg.baseUrl).toBe("https://new.example.com");
    expect(cfg.apiKey).toBe("wacrm_live_new");
  });

  it("rejects broadcasts without writes and invalid URL schemes", () => {
    expect(() =>
      loadConfig({
        ZEST_BASE_URL: "ftp://bad.example.com",
        ZEST_API_KEY: "wacrm_live_x",
      }),
    ).toThrow(/http:\/\/ or https:\/\//);

    expect(() =>
      loadConfig({
        ZEST_BASE_URL: "https://zest.example.com",
        ZEST_API_KEY: "wacrm_live_x",
        ZEST_ENABLE_BROADCASTS: "true",
      }),
    ).toThrow(/ENABLE_WRITES/);
  });
});
