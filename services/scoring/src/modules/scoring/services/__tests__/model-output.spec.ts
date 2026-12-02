import { batchOf, placeInput, request } from '../../__tests__/fixtures.js';
import { normalizeModelOutput } from '../model-output.js';
import { toPromptPlace } from '../place-facts.js';

const good = {
  ref: 'p1',
  reasons: [
    { fact: 'site.bookingTools', text: 'No online booking on the site.' },
    { fact: 'rating', text: 'Well rated (4.6), so it has customers to book.' },
  ],
  signals: [
    { id: 'booking', answer: 'yes', fact: 'site.bookingTools' },
    { id: 'site', answer: 'no', fact: 'site.mobileReady' },
  ],
  verdict: 'fit',
  score: 82.4,
};

describe('normalizeModelOutput', () => {
  it('maps a valid answer to the contract (placeId, rounded score, reasons, signals)', () => {
    const [score] = normalizeModelOutput({ results: [good] }, batchOf());
    expect(score).toEqual({
      placeId: 'ChIJ-plumber-1',
      score: 82,
      verdict: 'fit',
      reasons: [
        'No online booking on the site.',
        'Well rated (4.6), so it has customers to book.',
      ],
      signals: { booking: 'yes', site: 'no' },
    });
  });

  it.each([
    ['null (empty or non-JSON reply)', null],
    ['a string', 'fit'],
    ['an object without results', { scores: [good] }],
  ])('makes every place unknown when the output is %s', (_, output) => {
    const [score] = normalizeModelOutput(output, batchOf());
    expect(score).toEqual({
      placeId: 'ChIJ-plumber-1',
      score: null,
      verdict: 'unknown',
      reasons: [],
      signals: { booking: 'unknown', site: 'unknown' },
    });
  });

  it('makes a place unknown when its result fails the schema', () => {
    const [score] = normalizeModelOutput(
      { results: [{ ...good, verdict: 'great', score: 140 }] },
      batchOf(),
    );
    expect(score.verdict).toBe('unknown');
  });

  it('ignores unknown refs and duplicates, and fills missing places with unknown', () => {
    const batch = batchOf(
      request([placeInput(), placeInput({ placeId: 'ChIJ-2', name: 'B' })]),
    );
    const scores = normalizeModelOutput(
      {
        results: [
          good,
          { ...good, score: 5, verdict: 'no_fit' }, // duplicate p1: ignored
          { ...good, ref: 'p9' }, // not in the batch
        ],
      },
      batch,
    );
    expect(scores.map((s) => [s.placeId, s.verdict, s.score])).toEqual([
      ['ChIJ-plumber-1', 'fit', 82],
      ['ChIJ-2', 'unknown', null],
    ]);
  });

  it('drops reasons that cite facts not given for the place', () => {
    const batch = batchOf(
      request([placeInput({ rating: null, siteText: null })]),
    );
    const [score] = normalizeModelOutput(
      {
        results: [
          {
            ...good,
            reasons: [
              { fact: 'rating', text: 'Rated 4.9 by locals.' }, // no rating given
              { fact: 'siteText', text: 'Site says they are hiring.' }, // no text given
              { fact: 'reviews', text: 'Reviews complain about delays.' }, // not a fact key
              { fact: 'site.bookingTools', text: 'No online booking.' },
            ],
          },
        ],
      },
      batch,
    );
    expect(score.reasons).toEqual(['No online booking.']);
    expect(score.verdict).toBe('fit');
  });

  it('turns a verdict without any supported reason into unknown', () => {
    const [score] = normalizeModelOutput(
      {
        results: [
          { ...good, reasons: [{ fact: 'footfall', text: 'Busy street.' }] },
        ],
      },
      batchOf(),
    );
    expect(score).toMatchObject({
      verdict: 'unknown',
      score: null,
      reasons: [],
    });
    // signal answers that cite given facts survive
    expect(score.signals.booking).toBe('yes');
  });

  it('turns yes/no signal answers without a given fact into unknown', () => {
    const batch = batchOf(request([placeInput({ site: null })]));
    const [score] = normalizeModelOutput(
      {
        results: [
          {
            ...good,
            reasons: [{ fact: 'rating', text: 'Rated 4.6.' }],
            signals: [
              { id: 'booking', answer: 'no', fact: 'site.bookingTools' }, // site not analysed
              { id: 'site', answer: 'yes', fact: null },
            ],
          },
        ],
      },
      batch,
    );
    expect(score.signals).toEqual({ booking: 'unknown', site: 'unknown' });
  });

  it('answers only must/nice signals and caps reasons at 3', () => {
    const [score] = normalizeModelOutput(
      {
        results: [
          {
            ...good,
            reasons: Array.from({ length: 5 }, (_, i) => ({
              fact: 'rating',
              text: `reason ${i}`,
            })),
            signals: [
              ...good.signals,
              { id: 'rating', answer: 'no', fact: 'rating' },
            ],
          },
        ],
      },
      batchOf(),
    );
    expect(score.reasons).toHaveLength(3);
    expect(Object.keys(score.signals).sort()).toEqual(['booking', 'site']);
  });

  it('keeps score null and no reasons when the model says unknown', () => {
    const [score] = normalizeModelOutput(
      { results: [{ ...good, verdict: 'unknown', score: 50 }] },
      batchOf(),
    );
    expect(score).toMatchObject({
      verdict: 'unknown',
      score: null,
      reasons: [],
    });
  });
});

describe('toPromptPlace', () => {
  it('lists only given facts, with "no website" as a fact', () => {
    const p = toPromptPlace(
      request([
        placeInput({
          website: null,
          domain: null,
          site: null,
          siteText: null,
          rating: null,
        }),
      ]).places[0],
      0,
    );
    expect(p.ref).toBe('p1');
    expect(p.facts).toEqual({
      name: 'Ace Plumbing',
      primaryType: 'plumber',
      types: ['plumber', 'point_of_interest'],
      userRatingCount: 120,
      website: null,
    });
    expect([...p.factKeys].sort()).toEqual(
      ['name', 'primaryType', 'types', 'userRatingCount', 'website'].sort(),
    );
  });

  it('flattens site facts into site.* keys', () => {
    const p = toPromptPlace(request().places[0], 0);
    expect(p.factKeys.has('site.bookingTools')).toBe(true);
    expect(p.factKeys.has('site.footerYear')).toBe(true);
    expect(p.factKeys.has('siteText')).toBe(true);
  });
});
