import type { Place } from '../../../../generated/prisma/client.js';
import { candidateBusinesses } from '../grouping.js';

const place = (
  id: string,
  name: string,
  phone: string | null,
  extra: Partial<Place> = {},
): Place =>
  ({
    id,
    name,
    phone,
    website: null,
    domain: null,
    address: `${id} Main St, Toronto, ON`,
    userRatingCount: 10,
    dataTier: 'enterprise',
    ...extra,
  }) as Place;

describe('candidateBusinesses', () => {
  it('merges a clinic with its practitioner listing and keeps the clinic as primary', () => {
    const clinic = place('a', 'Mimico Dental Office', '416-555-0100', {
      userRatingCount: 140,
    });
    const doctor = place('b', 'Dr. Mark Douglas', '(416) 555-0100');
    const other = place('c', 'Other Dental', '416-555-0199');
    const { groups } = candidateBusinesses([doctor, clinic, other], []);
    expect(groups).toHaveLength(2);
    const merged = groups.find((g) => g.listings.length === 2)!;
    expect(merged.primary.id).toBe('a');
  });

  it('drops a business the user has already seen through another listing', () => {
    const clinic = place('a', 'Mimico Dental Office', '416-555-0100');
    const doctor = place('b', 'Dr. Mark Douglas', '416-555-0100');
    const { groups, seenBusinessIds } = candidateBusinesses([doctor], [clinic]);
    expect(groups).toHaveLength(0);
    expect([...seenBusinessIds]).toEqual(['b']);
  });
});
