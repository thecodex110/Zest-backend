export type CsvWizardStep = 0 | 1 | 2;

export const KNOWN_CSV_CONTACT_FIELDS = [
  "phone",
  "name",
  "email",
  "company",
  "tags",
] as const;

export type KnownCsvContactField = (typeof KNOWN_CSV_CONTACT_FIELDS)[number];

/**
 * Pure multi-select and Shift+click range selection helper for tables/lists.
 */
export function computeRangeSelection(
  orderedIds: readonly string[],
  currentSelected: ReadonlySet<string>,
  anchorId: string | null,
  targetId: string,
  shiftKey: boolean,
): Set<string> {
  const next = new Set(currentSelected);

  if (shiftKey && anchorId) {
    const startIdx = orderedIds.indexOf(anchorId);
    const endIdx = orderedIds.indexOf(targetId);
    if (startIdx >= 0 && endIdx >= 0) {
      const lo = Math.min(startIdx, endIdx);
      const hi = Math.max(startIdx, endIdx);
      for (let i = lo; i <= hi; i++) {
        next.add(orderedIds[i]);
      }
      return next;
    }
  }

  if (next.has(targetId)) {
    next.delete(targetId);
  } else {
    next.add(targetId);
  }
  return next;
}

/**
 * Computes normalized progress and step statuses for the 3-step CSV import wizard.
 */
export function getCsvWizardStepMeta(step: CsvWizardStep): {
  step: CsvWizardStep;
  totalSteps: 3;
  progressScaleX: number;
  statuses: readonly ["completed" | "current" | "upcoming", "completed" | "current" | "upcoming", "completed" | "current" | "upcoming"];
} {
  const clamped: CsvWizardStep = step <= 0 ? 0 : step >= 2 ? 2 : 1;
  const statusOf = (index: CsvWizardStep): "completed" | "current" | "upcoming" =>
    index < clamped ? "completed" : index === clamped ? "current" : "upcoming";

  return {
    step: clamped,
    totalSteps: 3,
    progressScaleX: clamped / 2,
    statuses: [statusOf(0), statusOf(1), statusOf(2)],
  };
}

/**
 * Formats byte sizes for file upload chips without external dependencies.
 */
export function formatCsvByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export interface CsvHeaderPreviewItem {
  header: string;
  matchedField: KnownCsvContactField | null;
  sample: string;
}

function splitFirstCsvRow(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      values.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current.trim());
  return values;
}

function detectCsvDelimiter(headerLine: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let inQuotes = false;
  for (const ch of headerLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch]++;
  }
  let best = ",";
  for (const d of [";", "\t"]) {
    if (counts[d] > counts[best]) best = d;
  }
  return best;
}

/**
 * Extracts raw headers + a first-row sample per column so the Mapping step can
 * surface auto-matched fields alongside real sample values without changing `parseContactCsv`.
 */
export function extractCsvMappingPreview(csvText: string): CsvHeaderPreviewItem[] {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const delimiter = detectCsvDelimiter(lines[0]);
  const headers = splitFirstCsvRow(lines[0], delimiter).map((h) =>
    h.replace(/["']/g, "").trim(),
  );
  const sampleValues =
    lines.length > 1
      ? splitFirstCsvRow(lines[1], delimiter).map((v) =>
          v.replace(/["']/g, "").trim(),
        )
      : [];

  return headers
    .filter((h) => h.length > 0)
    .map((header, idx) => {
      const normalized = header.toLowerCase();
      const matched = (KNOWN_CSV_CONTACT_FIELDS as readonly string[]).includes(
        normalized,
      )
        ? (normalized as KnownCsvContactField)
        : null;
      return {
        header,
        matchedField: matched,
        sample: sampleValues[idx] ?? "",
      };
    });
}
