/**
 * Reads a preference from Web Storage using the primary Zest key, falling back
 * once to a legacy key and silently copying the value forward when present.
 */
export function readWithLegacyMigration(
  storage: Pick<Storage, "getItem" | "setItem">,
  primaryKey: string,
  legacyKey: string,
): string | null {
  try {
    const current = storage.getItem(primaryKey);
    if (current !== null) return current;
    const legacy = storage.getItem(legacyKey);
    if (legacy === null) return null;
    try {
      storage.setItem(primaryKey, legacy);
    } catch {
      // Ignore quota / private-mode write failures on migration copy.
    }
    return legacy;
  } catch {
    return null;
  }
}
