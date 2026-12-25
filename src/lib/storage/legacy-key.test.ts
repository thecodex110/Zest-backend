import { describe, expect, it } from "vitest";
import { readWithLegacyMigration } from "./legacy-key";

function makeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe("readWithLegacyMigration", () => {
  it("prefers the primary Zest key when already set", () => {
    const storage = makeStorage({
      "zest.sidebar.collapsed": "false",
      "wacrm.sidebar.collapsed": "true",
    });
    expect(
      readWithLegacyMigration(storage, "zest.sidebar.collapsed", "wacrm.sidebar.collapsed"),
    ).toBe("false");
    expect(storage.map.get("zest.sidebar.collapsed")).toBe("false");
  });

  it("reads the legacy key once and migrates the value to the Zest key", () => {
    const storage = makeStorage({
      wacrm_dashboard_setup_dismissed: "1",
    });
    expect(
      readWithLegacyMigration(
        storage,
        "zest_dashboard_setup_dismissed",
        "wacrm_dashboard_setup_dismissed",
      ),
    ).toBe("1");
    expect(storage.map.get("zest_dashboard_setup_dismissed")).toBe("1");
  });

  it("returns null when neither key is present", () => {
    const storage = makeStorage();
    expect(
      readWithLegacyMigration(storage, "zest.sidebar.collapsed", "wacrm.sidebar.collapsed"),
    ).toBeNull();
  });

  it("tolerates storage errors gracefully", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readWithLegacyMigration(broken, "a", "b")).toBeNull();
  });
});
