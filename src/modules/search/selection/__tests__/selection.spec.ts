import type {
  Place,
  SiteAnalysis,
} from '../../../../generated/prisma/client.js';
import {
  buildSkipList,
  codeScore,
  evaluateSignals,
  isChainBrand,
  poolCutoffs,
  rankOf,
  rejectReason,
  type SelectionContext,
} from '../selection.js';

const toronto = { lat: 43.65, lng: -79.38 };

function place(overrides: Partial<Place> = {}): Place {
  return {
    id: 'p1',
    dataTier: 'enterprise',
    name: 'Smile Dental',
    address: '1 King St W, Toronto, ON',
    lat: toronto.lat,
    lng: toronto.lng,
    types: ['dentist'],
    primaryType: 'dentist',
    businessStatus: 'OPERATIONAL',
    phone: '(416) 555-0100',
    website: 'https://smiledental.ca/',
    domain: 'smiledental.ca',
    rating: 4.6,
    userRatingCount: 120,
    mapsUri: 'https://maps.google.com/?cid=123',
    fetchedAt: new Date(),
    timesShown: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function site(overrides: Partial<SiteAnalysis> = {}): SiteAnalysis {
  return {
    domain: 'smiledental.ca',
    url: 'https://smiledental.ca/',
    status: 'ok',
    httpStatus: 200,
    pages: [],
    platform: 'wordpress',
    emails: ['hi@smiledental.ca'],
    socials: { instagram: 'x' },
    bookingTools: ['generic'],
    adPixels: ['google_ads'],
    hasVideo: false,
    mobileReady: true,
    footerYear: 2026,
    text: '',
    textTokens: 10,
    analyzedAt: new Date(),
    ...overrides,
  };
}

function ctx(overrides: Partial<SelectionContext> = {}): SelectionContext {
  return {
    areas: [{ center: toronto, radiusM: 10_000 }],
    seenPlaceIds: new Set(),
    skip: buildSkipList([]),
    avoidTypes: new Set(),
    channels: [],
    noChains: true,
    chainDomains: new Set(),
    popularity: ['low', 'medium', 'high'],
    popularityCutoffs: null,
    signals: {},
    now: new Date('2026-12-02'),
    ...overrides,
  };
}

describe('rejectReason', () => {
  it('keeps a good candidate', () =>
    expect(rejectReason(place(), ctx())).toBeNull());

  it.each([
    ['no_data', place({ dataTier: 'ids' }), ctx()],
    ['outside_area', place({ lat: 45.42, lng: -75.69 }), ctx()],
    ['closed', place({ businessStatus: 'CLOSED_PERMANENTLY' }), ctx()],
    ['already_seen', place(), ctx({ seenPlaceIds: new Set(['p1']) })],
    [
      'skip_list',
      place(),
      ctx({
        skip: buildSkipList([
          { name: null, domain: 'www.SmileDental.ca', mapsUrl: null },
        ]),
      }),
    ],
    [
      'skip_list',
      place(),
      ctx({
        skip: buildSkipList([
          { name: 'Smile  Dental!', domain: null, mapsUrl: null },
        ]),
      }),
    ],
    [
      'skip_list',
      place(),
      ctx({
        skip: buildSkipList([
          {
            name: null,
            domain: null,
            mapsUrl: 'https://maps.google.com/?cid=123',
          },
        ]),
      }),
    ],
    [
      'avoided_industry',
      place({ types: ['dentist', 'car_dealer'] }),
      ctx({ avoidTypes: new Set(['car_dealer']) }),
    ],
    ['chain', place(), ctx({ chainDomains: new Set(['smiledental.ca']) })],
    ['chain', place({ name: 'Tim Hortons', domain: null }), ctx()],
    [
      'no_channel',
      place({ phone: null, website: null }),
      ctx({ channels: ['phone', 'email'] }),
    ],
    [
      'no_channel',
      place(),
      ctx({
        channels: ['email'],
        sites: new Map([['p1', site({ emails: [] })]]),
      }),
    ],
    [
      'popularity',
      place({ userRatingCount: 500 }),
      ctx({
        popularity: ['low'],
        popularityCutoffs: { lowMax: 10, mediumMax: 50 },
      }),
    ],
    [
      'signal_rating',
      place({ rating: 4.8 }),
      ctx({ signals: { rating: 'must' } }),
    ],
    [
      'signal_site',
      place(),
      ctx({ signals: { site: 'must' }, sites: new Map([['p1', site()]]) }),
    ],
    [
      'signal_booking',
      place(),
      ctx({ signals: { booking: 'must' }, sites: new Map([['p1', site()]]) }),
    ],
  ])('rejects: %s', (reason, p, c) => expect(rejectReason(p, c)).toBe(reason));

  it('does not reject on a must-have signal it cannot check yet', () => {
    expect(
      rejectReason(
        place(),
        ctx({ signals: { booking: 'must', site: 'must' } }),
      ),
    ).toBeNull();
    expect(rejectReason(place(), ctx({ channels: ['email'] }))).toBeNull(); // email unknown before site analysis
  });

  it('allows chains when the user does not mind them', () => {
    expect(
      rejectReason(place({ name: 'Tim Hortons' }), ctx({ noChains: false })),
    ).toBeNull();
  });
});

describe('signals and score', () => {
  it('reads signals from Places data and the site', () => {
    const values = evaluateSignals(
      place({ rating: 3.5 }),
      ctx({
        sites: new Map([
          [
            'p1',
            site({ bookingTools: [], adPixels: ['gtm'], footerYear: 2019 }),
          ],
        ]),
      }),
    );
    expect(values).toEqual({
      rating: true,
      reviews: null,
      site: true,
      booking: true,
      ads: true,
    });
    expect(evaluateSignals(place({ website: null }), ctx()).site).toBe(true);
  });

  it('nice signals raise the score; showing a place to others lowers its rank', () => {
    const plain = codeScore(place(), ctx());
    const withNice = codeScore(
      place({ rating: 3.9 }),
      ctx({ signals: { rating: 'nice' } }),
    );
    expect(withNice).toBeGreaterThan(plain);
    expect(rankOf(1, 4)).toBeCloseTo(0.8);
  });

  it('computes pool cut-offs once there are enough places', () => {
    expect(poolCutoffs([place()])).toBeNull();
    const pool = [1, 5, 10, 50, 100, 200].map((n, i) =>
      place({ id: `p${i}`, userRatingCount: n }),
    );
    expect(poolCutoffs(pool)).toEqual({ lowMax: 5, mediumMax: 50 });
  });

  it('recognises chain brands', () => {
    expect(isChainBrand('Starbucks Coffee')).toBe(true);
    expect(isChainBrand('Metropolitan Dental')).toBe(false);
  });
});
