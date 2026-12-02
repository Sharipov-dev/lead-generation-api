import {
  CHAIN_MIN_LOCATIONS,
  findChains,
  groupBusinesses,
  looksLikePerson,
  normalizeAddress,
  normalizeDomain,
  normalizePhone,
  type BusinessListing,
} from '../business-grouping.js';
import { toBusinessListing } from '../place-to-listing.js';
import { PLACES_SAMPLE } from './fixtures/places-sample.fixture.js';

const ids = (listings: BusinessListing[]) => listings.map((l) => l.id);
const groupIds = (listings: BusinessListing[]) =>
  groupBusinesses(listings).map((g) => ids(g.listings));

describe('normalization', () => {
  it('phone: digits only, drops the North American country code', () => {
    expect(normalizePhone('(905) 832-8304')).toBe('9058328304');
    expect(normalizePhone('+1 905-832-8304')).toBe('9058328304');
    expect(normalizePhone('1-905-832-8304')).toBe('9058328304');
    expect(normalizePhone('')).toBeUndefined();
    expect(normalizePhone('ext. 12')).toBeUndefined();
  });

  it('domain: registrable domain without www, lowercase', () => {
    expect(normalizeDomain('http://www.YorkDentalSpecialists.ca/')).toBe(
      'yorkdentalspecialists.ca',
    );
    expect(normalizeDomain('https://booking.mimicodental.com/x?utm=1')).toBe(
      'mimicodental.com',
    );
    expect(normalizeDomain('mimicodental.com')).toBe('mimicodental.com');
    expect(normalizeDomain('https://shop.example.co.uk')).toBe('example.co.uk');
    expect(normalizeDomain('not a url')).toBeUndefined();
  });

  it('domain: social and platform hosts never count', () => {
    for (const url of [
      'https://www.instagram.com/some_clinic/',
      'https://facebook.com/clinic',
      'https://sites.google.com/view/clinic',
      'https://linktr.ee/clinic',
      'https://www.yelp.ca/biz/clinic',
      'https://clinic.wixsite.com/home',
      'https://clinic.business.site',
    ]) {
      expect(normalizeDomain(url)).toBeUndefined();
    }
  });

  it('address: street line without suite / unit parts and punctuation', () => {
    expect(
      normalizeAddress('1280 Finch Ave W Ste 709, North York, ON M3J 3K6'),
    ).toBe('1280 finch ave w');
    expect(normalizeAddress('350 Hwy 7 #308, Richmond Hill, ON')).toBe(
      '350 hwy 7',
    );
    expect(
      normalizeAddress('2550 Victoria Park Ave Unit 101, North York'),
    ).toBe('2550 victoria park ave');
    expect(normalizeAddress('2-1500 Dundas St. E., Mississauga')).toBe(
      '1500 dundas st e',
    );
    expect(
      normalizeAddress(
        'University City Mall, 75 Four Winds Dr Ste 101, North York, ON',
      ),
    ).toBe('75 four winds dr');
    expect(normalizeAddress('1234 Rue Ste-Catherine O, Montréal')).toBe(
      '1234 rue ste catherine o',
    );
    expect(normalizeAddress('')).toBeUndefined();
  });

  it('person names', () => {
    expect(looksLikePerson('Dr. Howard Libstug')).toBe(true);
    expect(looksLikePerson('Dr David Leung')).toBe(true);
    expect(looksLikePerson('Miroslav Riha DDS')).toBe(true);
    expect(looksLikePerson('Jane Doe, D.M.D.')).toBe(true);
    expect(looksLikePerson('Wolff M Dr; Salazar J Dr')).toBe(true);
    expect(looksLikePerson('Arlin Murray L Dr Periodontist')).toBe(true);
    expect(looksLikePerson('Maple Family Dentistry')).toBe(false);
    expect(looksLikePerson('Drywall Kings')).toBe(false);
  });
});

describe('groupBusinesses', () => {
  const sample = PLACES_SAMPLE.map(toBusinessListing);
  const byId = (id: string) => sample.find((l) => l.id === id)!;

  it('groups the real sample: 10 listings → 7 businesses', () => {
    expect(groupIds(sample)).toEqual([
      ['ChIJRyclHdooK4gRYT5YOIKnfXA', 'ChIJG34ElskoK4gRySxZyO_JgvA'],
      ['ChIJe5DwaEMrK4gRpCu0iyCH8nE', 'ChIJ6esNOHzSKogRvJz-kUWJoVU'],
      ['ChIJm_5vkzIwK4gRLL10LACEJYQ', 'ChIJq6qqqjMwK4gRwOuK-Ahu_qc'],
      ['ChIJSaQah8HW1IkRVdZeTd6leUE'],
      ['ChIJz9zDek3T1IkRdPTEYXy5wko'],
      ['ChIJgVKQg62iZgERkaXVdbYkqDk'],
      ['ChIJtY2sDav4HCQRHhL1ADuuWz0'],
    ]);
  });

  it('merges by phone even with different formatting and no website', () => {
    const a = { id: 'a', name: 'Clinic', phone: '(416) 635-7175' };
    const b = {
      id: 'b',
      name: 'Dr. X',
      phone: '+1 416 635 7175',
      address: 'elsewhere 1',
    };
    expect(groupIds([a, b])).toEqual([['a', 'b']]);
  });

  it('merges by domain + address when phones differ', () => {
    const a: BusinessListing = {
      id: 'a',
      name: 'Mimico Dental Office',
      phone: '416-000-0001',
      website: 'https://mimicodental.com/',
      address: '398 Royal York Rd, Etobicoke, ON M8Y 2R2',
    };
    const b: BusinessListing = {
      id: 'b',
      name: 'Dr. Mark Douglas',
      phone: '416-000-0002',
      website: 'http://www.mimicodental.com/team/mark',
      address: '398 Royal York Rd Suite 2, Etobicoke, ON M8Y 2R2',
    };
    expect(groupIds([a, b])).toEqual([['a', 'b']]);
  });

  it('does not merge the same domain at different addresses', () => {
    expect(
      groupIds([
        byId('ChIJSaQah8HW1IkRVdZeTd6leUE'),
        byId('ChIJz9zDek3T1IkRdPTEYXy5wko'),
      ]),
    ).toHaveLength(2);
  });

  it('does not merge listings that share only a social "website" and address', () => {
    const a = {
      id: 'a',
      name: 'Roofer A',
      website: 'https://www.instagram.com/a',
      address: '1 Main St, Brampton',
    };
    const b = {
      id: 'b',
      name: 'Roofer B',
      website: 'https://instagram.com/b',
      address: '1 Main St, Brampton',
    };
    const c = {
      id: 'c',
      name: 'Roofer C',
      website: 'https://sites.google.com/view/c',
      address: '1 Main St, Brampton',
    };
    expect(groupIds([a, b, c])).toEqual([['a'], ['b'], ['c']]);
  });

  it('is transitive: A~B by phone, B~C by domain + address', () => {
    const a = { id: 'a', name: 'A', phone: '905-111-2222' };
    const b = {
      id: 'b',
      name: 'B',
      phone: '905-111-2222',
      website: 'https://clinic.ca',
      address: '10 King St W, Toronto',
    };
    const c = {
      id: 'c',
      name: 'C',
      phone: '905-999-0000',
      website: 'https://www.clinic.ca/about',
      address: '10 King St W #200, Toronto',
    };
    const d = { id: 'd', name: 'D', phone: '905-999-0000' };
    expect(groupIds([a, b, c, d])).toEqual([['a', 'b', 'c', 'd']]);
  });

  it('picks a non-person primary even when a practitioner has more reviews', () => {
    const [group] = groupBusinesses([
      byId('ChIJ6esNOHzSKogRvJz-kUWJoVU'), // Dr David Leung, 80 reviews
      byId('ChIJe5DwaEMrK4gRpCu0iyCH8nE'), // York Dental Specialists, 73
    ]);
    expect(group.primary.name).toBe('York Dental Specialists');
  });

  it('falls back to most reviews when every listing looks like a person', () => {
    const [group] = groupBusinesses([
      byId('ChIJq6qqqjMwK4gRwOuK-Ahu_qc'), // Miroslav Riha DDS, 1 review
      byId('ChIJm_5vkzIwK4gRLL10LACEJYQ'), // Wolff M Dr; Salazar J Dr, 42
    ]);
    expect(group.primary.id).toBe('ChIJm_5vkzIwK4gRLL10LACEJYQ');
  });

  it('keeps listings without phone and website single, even at one address', () => {
    const a = { id: 'a', name: 'A', address: '5 Bay St, Toronto' };
    const b = { id: 'b', name: 'B', address: '5 Bay St, Toronto' };
    const c = { id: 'c', name: 'C' };
    expect(groupIds([a, b, c])).toEqual([['a'], ['b'], ['c']]);
  });
});

describe('findChains', () => {
  const at = (
    id: string,
    website: string,
    address: string,
  ): BusinessListing => ({
    id,
    name: 'Smile Dental',
    website,
    address,
  });

  it(`flags a domain at ${CHAIN_MIN_LOCATIONS} distinct addresses and keeps them separate`, () => {
    const listings = [
      at('1', 'https://smiledental.ca/yonge', '100 Yonge St, Toronto'),
      at(
        '2',
        'https://www.smiledental.ca/bloor',
        '200 Bloor St W Unit 3, Toronto',
      ),
      at('3', 'https://smiledental.ca', '300 Queen St E, Toronto'),
      at('4', 'https://smiledental.ca', '300 Queen St E #5, Toronto'),
      at('5', 'https://other.ca', '1 Other Rd'),
    ];
    expect(findChains(listings)).toEqual([
      {
        domain: 'smiledental.ca',
        addresses: ['100 yonge st', '200 bloor st w', '300 queen st e'],
        listingIds: ['1', '2', '3', '4'],
      },
    ]);
    // locations are not merged with each other; only the same-address pair is
    expect(groupIds(listings)).toEqual([['1'], ['2'], ['3', '4'], ['5']]);
  });

  it('does not flag a domain at 2 addresses', () => {
    const sample = PLACES_SAMPLE.map(toBusinessListing);
    expect(findChains(sample)).toEqual([]);
    expect(
      findChains([
        at('1', 'https://smiledental.ca', '100 Yonge St'),
        at('2', 'https://smiledental.ca', '200 Bloor St W'),
        at('3', 'https://smiledental.ca', '200 Bloor St W Suite 4'),
      ]),
    ).toEqual([]);
  });

  it('ignores social / platform domains', () => {
    expect(
      findChains([
        at('1', 'https://instagram.com/a', '1 A St'),
        at('2', 'https://instagram.com/b', '2 B St'),
        at('3', 'https://instagram.com/c', '3 C St'),
      ]),
    ).toEqual([]);
  });
});
