/**
 * Lightweight local subsequence fuzzy matcher for the Command Palette.
 * Zero dependencies; ranks exact prefix, word-boundary, and contiguous runs higher.
 */
export function fuzzyScore(rawQuery: string, rawTarget: string): number | null {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 0;

  const target = rawTarget.toLowerCase();
  if (!target) return null;

  if (target === query) return 200;
  if (target.startsWith(query)) return 120 - (target.length - query.length) * 0.1;

  let qi = 0;
  let score = 0;
  let consecutive = 0;
  let firstMatchIndex = -1;

  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (target[ti] === query[qi]) {
      if (firstMatchIndex === -1) firstMatchIndex = ti;
      consecutive += 1;

      const prevChar = ti > 0 ? target[ti - 1] : " ";
      const isBoundary =
        ti === 0 ||
        prevChar === " " ||
        prevChar === "/" ||
        prevChar === "-" ||
        prevChar === "_";

      score += 4 + consecutive * 6 + (isBoundary ? 12 : 0);
      qi += 1;
    } else {
      consecutive = 0;
    }
  }

  if (qi < query.length) return null;

  // Prefer earlier matches and shorter targets
  return score - firstMatchIndex * 0.5 - target.length * 0.05;
}

export interface FuzzyMatch<T> {
  item: T;
  score: number;
}

/**
 * Filters and sorts items against a query using one or more searchable strings.
 */
export function fuzzyFilterItems<T>(
  items: readonly T[],
  query: string,
  getSearchStrings: (item: T) => readonly string[],
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return [...items];

  const scored: FuzzyMatch<T>[] = [];
  for (const item of items) {
    let best: number | null = null;
    for (const candidate of getSearchStrings(item)) {
      const s = fuzzyScore(trimmed, candidate);
      if (s !== null && (best === null || s > best)) {
        best = s;
      }
    }
    if (best !== null) {
      scored.push({ item, score: best });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
