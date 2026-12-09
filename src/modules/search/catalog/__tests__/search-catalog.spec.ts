import { INDUSTRIES } from '../industries.generated.js';
import {
  avoidedTypes,
  findIndustry,
  queryFor,
  queryKeysFor,
  resolveAreas,
  resolveNiches,
} from '../search-catalog.js';

describe('search catalog', () => {
  it('every active niche has at least one query key', () => {
    for (const entry of INDUSTRIES.filter((i) => i.status === 'active')) {
      expect(queryKeysFor(entry).length, entry.label).toBeGreaterThan(0);
    }
  });

  it('maps dentists to their place types', () => {
    const { queryKeys, unsupported } = resolveNiches(['Dentists']);
    expect(unsupported).toEqual([]);
    expect([...queryKeys.keys()]).toContain('type:dentist');
  });

  it('follows merged niches and skips dropped ones', () => {
    expect(findIndustry('Real estate agencies')?.label).toBe('Real estate');
    expect(findIndustry('Offices')).toBeNull();
    expect(resolveNiches(['Offices', 'Nope']).unsupported).toEqual([
      'Offices',
      'Nope',
    ]);
  });

  it('builds the Places query for a key', () => {
    expect(queryFor('type:roofing_contractor')).toEqual({
      textQuery: 'roofing contractor',
      includedType: 'roofing_contractor',
    });
    expect(queryFor('text:house cleaning service')).toEqual({
      textQuery: 'house cleaning service',
    });
  });

  it('collects place types of avoided niches', () => {
    const types = avoidedTypes(['Car dealers']);
    expect(types.has('car_dealer')).toBe(true);
  });

  it('resolves onboarding cities to circles, accents ignored', () => {
    const { areas, unknown } = resolveAreas([
      { city: 'Toronto', region: 'ON', radiusKm: 25 },
      { city: 'Montreal', region: 'QC', radiusKm: 10 },
      { city: 'Atlantis', region: 'ON', radiusKm: 5 },
    ]);
    expect(areas.map((a) => a.city)).toEqual(['Toronto', 'Montréal']);
    expect(areas[0].radiusM).toBe(25_000);
    expect(unknown).toHaveLength(1);
  });
});
