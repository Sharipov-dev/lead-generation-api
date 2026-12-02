import type { PopularityLevel } from '../../../generated/prisma/enums.js';

/**
 * Popularity = a business's Google review count compared with other businesses
 * of the same niche in the same city. Up to the 33rd percentile is `low`,
 * up to the 66th is `medium`, above that is `high`.
 */
export const POPULARITY_PERCENTILES = { lowMax: 33, mediumMax: 66 } as const;

/** Review counts at `POPULARITY_PERCENTILES` for one niche + city. */
export interface PopularityCutoffs {
  lowMax: number;
  mediumMax: number;
}

/** Nearest-rank percentile of an ascending-sorted, non-empty list. */
function percentile(sorted: readonly number[], p: number): number {
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}

/** Cut-offs from the review counts of all businesses found for one niche + city. */
export function popularityCutoffs(
  reviewCounts: readonly number[],
): PopularityCutoffs {
  if (reviewCounts.length === 0) {
    throw new RangeError('Need at least one review count');
  }
  const sorted = [...reviewCounts].sort((a, b) => a - b);
  return {
    lowMax: percentile(sorted, POPULARITY_PERCENTILES.lowMax),
    mediumMax: percentile(sorted, POPULARITY_PERCENTILES.mediumMax),
  };
}

/** Maps a review count to a popularity level, given the niche + city cut-offs. */
export function popularityLevel(
  reviewCount: number,
  cutoffs: PopularityCutoffs,
): PopularityLevel {
  if (!Number.isFinite(reviewCount) || reviewCount < 0) {
    throw new RangeError(`Invalid review count: ${reviewCount}`);
  }
  if (cutoffs.lowMax > cutoffs.mediumMax) {
    throw new RangeError('lowMax must not exceed mediumMax');
  }
  if (reviewCount <= cutoffs.lowMax) return 'low';
  if (reviewCount <= cutoffs.mediumMax) return 'medium';
  return 'high';
}
