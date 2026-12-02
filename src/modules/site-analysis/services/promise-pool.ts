/**
 * `items.map(fn)` with at most `concurrency` calls in flight; results keep the
 * input order. A rejection rejects the whole call (catch inside `fn` to keep
 * going).
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  };
  const workers = Math.max(
    1,
    Math.min(Math.floor(concurrency) || 1, items.length),
  );
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}
