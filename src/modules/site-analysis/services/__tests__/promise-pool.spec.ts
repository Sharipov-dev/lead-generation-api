import { mapWithConcurrency } from '../promise-pool.js';

describe('mapWithConcurrency', () => {
  it('keeps input order and limits calls in flight', async () => {
    let inFlight = 0;
    let peak = 0;
    const result = await mapWithConcurrency(
      [30, 10, 20, 5, 15],
      2,
      async (ms, i) => {
        inFlight++;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, ms));
        inFlight--;
        return i;
      },
    );
    expect(result).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
  });

  it('handles an empty list and a bad limit', async () => {
    await expect(mapWithConcurrency([], 4, async () => 1)).resolves.toEqual([]);
    await expect(
      mapWithConcurrency([1, 2], 0, async (x) => x * 2),
    ).resolves.toEqual([2, 4]);
  });
});
