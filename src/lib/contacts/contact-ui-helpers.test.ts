import { describe, expect, it } from "vitest";
import {
  computeRangeSelection,
  extractCsvMappingPreview,
  formatCsvByteSize,
  getCsvWizardStepMeta,
} from "./contact-ui-helpers";

describe("computeRangeSelection", () => {
  const ids = ["a", "b", "c", "d", "e"];

  it("toggles single items when shift is not held", () => {
    const s1 = computeRangeSelection(ids, new Set(["a"]), null, "c", false);
    expect([...s1]).toEqual(["a", "c"]);

    const s2 = computeRangeSelection(ids, s1, "c", "a", false);
    expect([...s2]).toEqual(["c"]);
  });

  it("selects an inclusive range between anchor and target on Shift+click", () => {
    const selected = computeRangeSelection(ids, new Set(["b"]), "b", "d", true);
    expect([...selected]).toEqual(["b", "c", "d"]);

    const reverse = computeRangeSelection(ids, new Set(["d"]), "d", "a", true);
    expect([...reverse].sort()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("getCsvWizardStepMeta", () => {
  it("computes progress scaleX and step states cleanly", () => {
    expect(getCsvWizardStepMeta(0)).toEqual({
      step: 0,
      totalSteps: 3,
      progressScaleX: 0,
      statuses: ["current", "upcoming", "upcoming"],
    });
    expect(getCsvWizardStepMeta(1)).toEqual({
      step: 1,
      totalSteps: 3,
      progressScaleX: 0.5,
      statuses: ["completed", "current", "upcoming"],
    });
    expect(getCsvWizardStepMeta(2)).toEqual({
      step: 2,
      totalSteps: 3,
      progressScaleX: 1,
      statuses: ["completed", "completed", "current"],
    });
  });
});

describe("extractCsvMappingPreview & formatCsvByteSize", () => {
  it("auto-matches known headers and reads first-row samples across delimiters", () => {
    const csv = "\uFEFFphone;name;company;custom_col\n+14155550123;Jane Doe;Acme;vip";
    expect(extractCsvMappingPreview(csv)).toEqual([
      { header: "phone", matchedField: "phone", sample: "+14155550123" },
      { header: "name", matchedField: "name", sample: "Jane Doe" },
      { header: "company", matchedField: "company", sample: "Acme" },
      { header: "custom_col", matchedField: null, sample: "vip" },
    ]);
  });

  it("formats byte sizes readably", () => {
    expect(formatCsvByteSize(512)).toBe("512 B");
    expect(formatCsvByteSize(2048)).toBe("2.0 KB");
    expect(formatCsvByteSize(2 * 1024 * 1024)).toBe("2.0 MB");
  });
});
