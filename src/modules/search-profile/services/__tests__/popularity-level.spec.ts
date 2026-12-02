import {
  POPULARITY_PERCENTILES,
  popularityCutoffs,
  popularityLevel,
} from '../popularity-level.js';

describe('popularityLevel', () => {
  const cutoffs = { lowMax: 10, mediumMax: 50 };

  it('buckets review counts by the cut-offs (inclusive upper bounds)', () => {
    expect(popularityLevel(0, cutoffs)).toBe('low');
    expect(popularityLevel(10, cutoffs)).toBe('low');
    expect(popularityLevel(11, cutoffs)).toBe('medium');
    expect(popularityLevel(50, cutoffs)).toBe('medium');
    expect(popularityLevel(51, cutoffs)).toBe('high');
  });

  it('treats zero reviews as low even when the low cut-off is 0', () => {
    expect(popularityLevel(0, { lowMax: 0, mediumMax: 3 })).toBe('low');
    expect(popularityLevel(1, { lowMax: 0, mediumMax: 3 })).toBe('medium');
  });

  it('skips medium when both cut-offs are equal', () => {
    expect(popularityLevel(5, { lowMax: 5, mediumMax: 5 })).toBe('low');
    expect(popularityLevel(6, { lowMax: 5, mediumMax: 5 })).toBe('high');
  });

  it('rejects invalid input', () => {
    expect(() => popularityLevel(-1, cutoffs)).toThrow(RangeError);
    expect(() => popularityLevel(Number.NaN, cutoffs)).toThrow(RangeError);
    expect(() => popularityLevel(5, { lowMax: 9, mediumMax: 3 })).toThrow(
      RangeError,
    );
  });
});

describe('popularityCutoffs', () => {
  it('uses the 33rd and 66th percentiles', () => {
    expect(POPULARITY_PERCENTILES).toEqual({ lowMax: 33, mediumMax: 66 });
  });

  it('takes nearest-rank percentiles of the review counts (any order)', () => {
    const counts = [90, 10, 30, 70, 20, 80, 40, 60, 50, 100];
    expect(popularityCutoffs(counts)).toEqual({ lowMax: 40, mediumMax: 70 });
  });

  it('splits a niche into thirds', () => {
    const counts = [0, 2, 5, 12, 20, 33, 80, 150, 400];
    const cutoffs = popularityCutoffs(counts);
    const levels = counts.map((c) => popularityLevel(c, cutoffs));
    expect(levels).toEqual([
      'low',
      'low',
      'low',
      'medium',
      'medium',
      'medium',
      'high',
      'high',
      'high',
    ]);
  });

  it('works for a single business and rejects an empty list', () => {
    expect(popularityCutoffs([7])).toEqual({ lowMax: 7, mediumMax: 7 });
    expect(() => popularityCutoffs([])).toThrow(RangeError);
  });
});
