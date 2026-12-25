/**
 * Run `handle` on every item, at most `limit` at a time. After a failure
 * no new item starts; the first error is thrown once the running ones
 * have finished.
 */
export async function runParallel<T>(
  items: readonly T[],
  limit: number,
  handle: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let next = 0;
  const errors: unknown[] = [];

  const worker = async () => {
    while (errors.length === 0 && next < items.length) {
      const index = next++;
      try {
        await handle(items[index], index);
      } catch (err) {
        errors.push(err);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (errors.length > 0) throw errors[0];
}
