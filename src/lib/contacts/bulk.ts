import type { SupabaseClient } from "@supabase/supabase-js";

import {
  findExistingContact,
  isUniqueViolation,
  normalizeKey,
  type ExistingContact,
} from "@/lib/contacts/dedupe";
import { runParallel } from "@/lib/parallel";
import { chunk, fetchAllInChunks } from "@/lib/supabase/paged-query";
import { phonesMatch, phoneVariants } from "@/lib/whatsapp/phone-utils";

const INSERT_CHUNK = 200;
const PARALLEL_LOOKUPS = 10;

/**
 * `findExistingContact` for a whole list: the contact behind each number,
 * keyed by the number as given. Numbers nobody has are left out.
 */
export async function findContactsByPhone(
  db: SupabaseClient,
  accountId: string,
  phones: readonly string[],
  columns = "id, phone",
): Promise<Map<string, ExistingContact>> {
  const candidates = [
    ...new Set(phones.flatMap((phone) => phoneVariants(normalizeKey(phone)))),
  ];
  const rows = await fetchAllInChunks<ExistingContact, string>(
    candidates,
    (slice, from, to) =>
      db
        .from("contacts")
        .select(columns)
        .eq("account_id", accountId)
        .in("phone_normalized", slice)
        .order("id")
        .range(from, to) as unknown as PromiseLike<{
        data: ExistingContact[] | null;
        error: { message: string } | null;
      }>,
  );
  const byNumber = new Map(rows.map((row) => [normalizeKey(row.phone), row]));

  const found = new Map<string, ExistingContact>();
  for (const phone of phones) {
    const key = normalizeKey(phone);
    const match =
      byNumber.get(key) ??
      phoneVariants(key)
        .map((variant) => byNumber.get(variant))
        .find((row) => row && phonesMatch(row.phone, key));
    if (match) found.set(phone, match);
  }
  return found;
}

/**
 * The contact id behind each number, creating the missing contacts.
 * `phones` must be digits only, as `parseInternationalPhone` returns them.
 */
export async function findOrCreateContactIds(
  db: SupabaseClient,
  accountId: string,
  auditUserId: string,
  phones: readonly string[],
): Promise<Map<string, string>> {
  const unique = [...new Set(phones)];
  const existing = await findContactsByPhone(db, accountId, unique);
  const ids = new Map([...existing].map(([phone, contact]) => [phone, contact.id]));

  // Two spellings of one new number must not become two contacts.
  const spellings = new Map<string, string>();
  const created: string[] = [];
  for (const phone of unique) {
    if (ids.has(phone)) continue;
    const same = phoneVariants(phone)
      .map((variant) => spellings.get(variant))
      .find((other) => other && phonesMatch(other, phone));
    spellings.set(phone, same ?? phone);
    if (!same) created.push(phone);
  }

  const newRow = (phone: string) => ({
    account_id: accountId,
    user_id: auditUserId,
    phone,
    name: phone,
  });

  for (const slice of chunk(created, INSERT_CHUNK)) {
    const { data, error } = await db
      .from("contacts")
      .insert(slice.map(newRow))
      .select("id, phone");
    if (!error) {
      for (const row of data ?? []) ids.set(row.phone as string, row.id as string);
      continue;
    }
    if (!isUniqueViolation(error)) {
      throw new Error(`creating contacts failed: ${error.message}`);
    }
    // Somebody else created one of them meanwhile: settle them singly.
    await runParallel(slice, PARALLEL_LOOKUPS, async (phone) => {
      const { data: row, error: rowError } = await db
        .from("contacts")
        .insert(newRow(phone))
        .select("id")
        .single();
      if (row) {
        ids.set(phone, row.id as string);
        return;
      }
      const raced = isUniqueViolation(rowError)
        ? await findExistingContact(db, accountId, phone)
        : null;
      if (!raced) throw new Error(`creating a contact failed: ${rowError?.message}`);
      ids.set(phone, raced.id);
    });
  }

  for (const [phone, first] of spellings) {
    const id = ids.get(first);
    if (id) ids.set(phone, id);
  }
  return ids;
}
