import type {
  Place,
  SearchProfile,
  SiteAnalysis,
} from '../../../../generated/prisma/client.js';
import { RemoteLeadScorer, toScorePlace } from '../remote-lead-scorer.js';

const place = (id: string): Place =>
  ({
    id,
    dataTier: 'enterprise',
    name: `Dental ${id}`,
    types: ['dentist'],
    primaryType: 'dentist',
    rating: 4.5,
    userRatingCount: 80,
    website: `https://${id}.ca/`,
    domain: `${id}.ca`,
  }) as Place;

const site = (overrides: Partial<SiteAnalysis> = {}): SiteAnalysis =>
  ({
    domain: 'p1.ca',
    status: 'ok',
    emails: ['a@p1.ca', 'b@p1.ca'],
    socials: { instagram: 'x', facebook: 'y' },
    bookingTools: ['calendly'],
    adPixels: [],
    hasVideo: false,
    mobileReady: true,
    footerYear: 1890,
    platform: 'wix',
    text: 'x'.repeat(5000),
    ...overrides,
  }) as SiteAnalysis;

const profile = {
  services: ['web'],
  offer: 'Sites',
  price: '2k_5k',
  industries: ['Dentists'],
  languages: [],
  otherService: null,
  signals: {
    booking: 'must',
    projects: 'must',
    mentions: 'nice',
    claimed: 'ignore',
  },
} as unknown as SearchProfile;

function scorerWith(response: unknown) {
  const client = {
    isEnabled: () => true,
    score: vi.fn(async (_input: { profile: { signals: unknown } }) => response),
  };
  return { scorer: new RemoteLeadScorer(client as never), client };
}

describe('RemoteLeadScorer', () => {
  it('sends only the signals code cannot check', async () => {
    const { scorer, client } = scorerWith({
      model: 'm',
      usage: { inputTokens: 0, outputTokens: 0 },
      scores: [],
    });
    await scorer.score(profile, [{ place: place('p1'), site: null }]);
    expect(client.score.mock.calls[0]?.[0].profile.signals).toEqual({
      projects: 'must',
      mentions: 'nice',
    });
  });

  it('turns a must-have answered "no" into a no-fit', async () => {
    const { scorer } = scorerWith({
      model: 'gemini-3.5-flash-lite',
      usage: { inputTokens: 1000, outputTokens: 200 },
      scores: [
        {
          placeId: 'p1',
          score: 80,
          verdict: 'fit',
          reasons: ['r'],
          signals: { projects: 'no', mentions: 'yes' },
        },
        {
          placeId: 'p2',
          score: 70,
          verdict: 'fit',
          reasons: ['r'],
          signals: { projects: 'unknown' },
        },
      ],
    });
    const result = await scorer.score(profile, [
      { place: place('p1'), site: null },
      { place: place('p2'), site: null },
    ]);
    expect(result.scores.get('p1')?.verdict).toBe('no_fit');
    expect(result.scores.get('p2')?.verdict).toBe('fit');
  });

  it('sums the token usage over the chunks', async () => {
    const { scorer } = scorerWith({
      model: 'm',
      usage: { inputTokens: 100, outputTokens: 10 },
      scores: [],
    });
    const places = Array.from({ length: 30 }, (_, i) => ({
      place: place(`p${i}`),
      site: null,
    }));
    const result = await scorer.score(profile, places);
    expect(result.usage).toEqual({
      model: 'm',
      inputTokens: 200,
      outputTokens: 20,
    });
  });

  it('returns no scores when the service fails, so the code score ranks alone', async () => {
    const { scorer } = scorerWith(null);
    const result = await scorer.score(profile, [
      { place: place('p1'), site: null },
    ]);
    expect(result.scores.size).toBe(0);
    expect(result.usage).toBeNull();
  });

  it('splits large batches into several calls', async () => {
    const { scorer, client } = scorerWith({
      model: 'm',
      usage: { inputTokens: 0, outputTokens: 0 },
      scores: [],
    });
    const places = Array.from({ length: 30 }, (_, i) => ({
      place: place(`p${i}`),
      site: null,
    }));
    await scorer.score(profile, places);
    expect(client.score).toHaveBeenCalledTimes(2);
  });
});

describe('toScorePlace', () => {
  it('maps site facts into the contract limits', () => {
    const out = toScorePlace({ place: place('p1'), site: site() });
    expect(out.site).toMatchObject({
      emailsCount: 2,
      socials: ['instagram', 'facebook'],
      footerYear: null,
      bookingTools: ['calendly'],
    });
    expect(out.siteText).toHaveLength(4000);
  });
});
