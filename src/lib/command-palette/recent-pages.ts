export const RECENT_PAGES_STORAGE_KEY = "wacrm.recentPages";
export const MAX_RECENT_PAGES = 5;

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "getItem" | "setItem">;

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function normalizeRecentPagePath(pathname: string): string | null {
  if (typeof pathname !== "string") return null;
  const clean = pathname.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!clean.startsWith("/")) return null;
  if (
    clean === "/" ||
    clean.startsWith("/login") ||
    clean.startsWith("/signup") ||
    clean.startsWith("/forgot-password") ||
    clean.startsWith("/reset-password") ||
    clean.startsWith("/join")
  ) {
    return null;
  }
  return clean;
}

export function readRecentPages(storage?: ReadableStorage | null): string[] {
  const store = storage === undefined ? getSafeStorage() : storage;
  if (!store) return [];

  try {
    const raw = store.getItem(RECENT_PAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== "string") continue;
      const norm = normalizeRecentPagePath(entry);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      out.push(norm);
      if (out.length >= MAX_RECENT_PAGES) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function recordRecentPage(
  pathname: string,
  storage?: WritableStorage | null,
): string[] {
  const store = storage === undefined ? getSafeStorage() : storage;
  const current = readRecentPages(store);
  const norm = normalizeRecentPagePath(pathname);
  if (!norm) return current;

  const next = [norm, ...current.filter((p) => p !== norm)].slice(
    0,
    MAX_RECENT_PAGES,
  );
  if (store) {
    try {
      store.setItem(RECENT_PAGES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / private-browsing storage errors.
    }
  }
  return next;
}
