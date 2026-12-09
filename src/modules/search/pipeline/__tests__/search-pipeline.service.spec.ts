import type {
  Place,
  SearchRun,
  SiteAnalysis,
} from '../../../../generated/prisma/client.js';
import { PaidCallsDisabledError } from '../../../places/api/places-budget.js';
import type { RunProgress } from '../run-progress.js';
import type { AiScore } from '../../scoring/lead-scorer.js';
import {
  PIPELINE,
  ringRadii,
  SearchPipelineService,
} from '../search-pipeline.service.js';

type CandidateRow = {
  placeId: string;
  rejectReason: string | null;
  aiScore: number | null;
  aiVerdict: string | null;
  aiReasons: string[];
};

const toronto = { lat: 43.65, lng: -79.38 };

function place(id: string, overrides: Partial<Place> = {}): Place {
  return {
    id,
    dataTier: 'enterprise',
    name: `Dental ${id}`,
    address: 'Toronto, ON',
    lat: toronto.lat,
    lng: toronto.lng,
    types: ['dentist'],
    primaryType: 'dentist',
    businessStatus: 'OPERATIONAL',
    phone: `(416) 555-0${id.slice(-3)}`,
    website: `https://${id}.ca/`,
    domain: `${id}.ca`,
    rating: 4.5,
    userRatingCount: 100,
    mapsUri: null,
    fetchedAt: new Date(),
    timesShown: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function site(
  domain: string,
  overrides: Partial<SiteAnalysis> = {},
): SiteAnalysis {
  return {
    domain,
    url: `https://${domain}/`,
    status: 'ok',
    httpStatus: 200,
    pages: [],
    platform: null,
    emails: [],
    socials: {},
    bookingTools: [],
    adPixels: [],
    hasVideo: false,
    mobileReady: true,
    footerYear: 2026,
    text: '',
    textTokens: 0,
    analyzedAt: new Date(),
    ...overrides,
  };
}

const profile = {
  userId: 'u1',
  completedAt: new Date(),
  industries: ['Dentists'],
  areas: [{ city: 'Toronto', region: 'ON', radiusKm: 5 }],
  exclusions: [],
  avoid: [],
  channels: [],
  noChains: false,
  popularity: [],
  signals: {},
  services: ['web'],
};

function setup(opts: {
  places: Place[];
  sites?: SiteAnalysis[];
  requested?: number;
  steps?: number;
  stoppedBy?: 'paid_disabled' | 'budget' | null;
  ai?: Map<string, AiScore> | null;
  inputs?: unknown;
  collect?: (
    queryKey: string,
    area: unknown,
    owner: string,
    onProgress?: (p: object) => void,
  ) => Promise<unknown>;
}) {
  const run = {
    id: 'r1',
    ownerId: 'u1',
    status: 'queued',
    requested: opts.requested ?? 2,
  } as SearchRun;
  const db = new Map(opts.places.map((p) => [p.id, p]));
  /** copies of the progress as each write saw it (the pipeline mutates one object) */
  const saved: RunProgress[] = [];
  const runs = {
    findById: vi.fn(async () => run),
    start: vi.fn(async () => undefined),
    setProgress: vi.fn(
      async (_id: string, progress: RunProgress, _cost?: number) => {
        saved.push(structuredClone(progress));
      },
    ),
    finish: vi.fn(async () => undefined),
    saveCandidates: vi.fn(
      async (_runId: string, _records: CandidateRow[]) => undefined,
    ),
    recordAiUsage: vi.fn(
      async (_id: string, _usage: unknown, _cost: number) => undefined,
    ),
  };
  const delivery = {
    deliver: vi.fn(
      async (
        _o: string,
        _r: string,
        groups: { primaryId: string }[],
        max: number,
      ) => groups.slice(0, max).map((g) => g.primaryId),
    ),
  };
  const enrichment = {
    plan: vi.fn(async () =>
      Array.from({ length: opts.steps ?? 0 }, () => ({})),
    ),
    runBatch: vi.fn(async (steps: unknown[]) => {
      steps.length = 0;
      return { enriched: 0, spentUsd: 0, stoppedBy: opts.stoppedBy ?? null };
    }),
  };
  const sites = new Map((opts.sites ?? []).map((s) => [s.domain, s]));
  const scorer = {
    isEnabled: () => opts.ai != null,
    score: vi.fn(async () => ({
      scores: opts.ai ?? new Map<string, AiScore>(),
      usage: opts.ai
        ? {
            model: 'gemini-3.5-flash-lite',
            inputTokens: 1_000_000,
            outputTokens: 100_000,
          }
        : null,
    })),
  };
  const collect = vi.fn(
    opts.collect ??
      (async () => ({
        placeIds: new Set(db.keys()),
        cellsVisited: 1,
        cellsSwept: 1,
        requests: 1,
        placesFound: db.size,
      })),
  );
  const service = new SearchPipelineService(
    runs as never,
    {
      load: vi.fn(async () =>
        opts.inputs !== undefined
          ? opts.inputs
          : { profile, seenPlaceIds: new Set(), seenPlaces: [] },
      ),
    } as never,
    { collect } as never,
    enrichment as never,
    {
      findByIds: vi.fn(async (ids: string[]) =>
        ids.map((id) => db.get(id)).filter(Boolean),
      ),
      findByDomains: vi.fn(async () => []),
    } as never,
    delivery as never,
    {
      analyzeMany: vi.fn(async () => sites),
    } as never,
    scorer as never,
    { get: () => ({ paidEnabled: false, maxUsdPerRun: 1 }) } as never,
  );
  return { service, runs, delivery, enrichment, scorer, saved, collect };
}

const deliveredIds = (delivery: { deliver: ReturnType<typeof vi.fn> }) =>
  (delivery.deliver.mock.calls[0][2] as { primaryId: string }[]).map(
    (g) => g.primaryId,
  );

describe('ringRadii', () => {
  it('goes through the rings below the area radius, then the area itself', () => {
    expect(ringRadii(50_000)).toEqual([
      2000, 5000, 10_000, 20_000, 35_000, 50_000,
    ]);
    expect(ringRadii(12_000)).toEqual([2000, 5000, 10_000, 12_000]);
    expect(ringRadii(1500)).toEqual([1500]);
  });
});

describe('SearchPipelineService', () => {
  it('delivers the best-ranked businesses and finishes as done', async () => {
    const { service, runs, delivery } = setup({
      places: [
        place('p001', { rating: 3.5, userRatingCount: 5 }),
        place('p002'),
        place('p003', { lat: 45.4, lng: -75.7 }),
      ],
    });
    await service.execute('r1');

    expect(deliveredIds(delivery)).toEqual(['p002', 'p001']);
    expect(runs.finish).toHaveBeenCalledWith('r1', 'done');
    const records = runs.saveCandidates.mock.calls[0][1];
    expect(records.find((r) => r.placeId === 'p003')?.rejectReason).toBe(
      'outside_area',
    );
  });

  it('writes coverage progress while a niche is still being swept', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const ids = new Set(['p001']);
      let seen: RunProgress[] = [];
      const { service, saved } = setup({
        places: [place('p001')],
        collect: async (_q, _a, _o, onProgress) => {
          const step = (n: number) => ({
            placeIds: ids,
            cellsVisited: n,
            cellsSwept: n,
            requests: n * 2,
            placesFound: n,
          });
          onProgress?.(step(1)); // too soon after the last write: skipped
          vi.advanceTimersByTime(PIPELINE.progressSaveMs);
          onProgress?.(step(2)); // written
          onProgress?.(step(3)); // a write is in flight: skipped
          await Promise.resolve();
          if (seen.length === 0) seen = [...saved]; // first niche only
          return step(4);
        },
      });
      await service.execute('r1');

      // first niche: the start, the first ring, then one write during the sweep
      expect(seen).toHaveLength(3);
      expect(seen[1]).toMatchObject({ stage: 'coverage', radiusKm: 2 });
      expect(seen[2]).toMatchObject({
        stage: 'coverage',
        cellsVisited: 2,
        freeRequests: 4,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops growing at the first ring that gives enough candidates', async () => {
    const { service, runs, collect } = setup({
      places: [place('p001'), place('p002'), place('p003')],
      requested: 1,
    });
    await service.execute('r1');
    expect([
      ...new Set(
        collect.mock.calls.map((c) => (c[1] as { radiusM: number }).radiusM),
      ),
    ]).toEqual([2000]);
    expect(runs.finish).toHaveBeenCalledWith('r1', 'done');
  });

  it('grows ring by ring up to the area radius when candidates are short', async () => {
    const { service, collect, saved } = setup({
      places: [place('p001')],
      requested: 5,
    });
    await service.execute('r1');
    expect([
      ...new Set(
        collect.mock.calls.map((c) => (c[1] as { radiusM: number }).radiusM),
      ),
    ]).toEqual([2000, 5000]);
    expect(saved.some((p) => p.radiusKm === 5)).toBe(true);
  });

  it('finishes as exhausted when fewer businesses pass than requested', async () => {
    const { service, runs } = setup({ places: [place('p001')], requested: 5 });
    await service.execute('r1');
    expect(runs.finish).toHaveBeenCalledWith('r1', 'exhausted');
  });

  it('stops buying data when paid calls are off and records why', async () => {
    const { service, runs, enrichment } = setup({
      places: [place('p001')],
      requested: 5,
      steps: 3,
      stoppedBy: 'paid_disabled',
    });
    await service.execute('r1');
    expect(enrichment.runBatch).toHaveBeenCalledTimes(1);
    const last = runs.setProgress.mock.calls.at(-1)?.[1];
    expect(last?.paidStoppedBy).toBe('paid_disabled');
  });

  it('applies a must-have site signal after the site analysis', async () => {
    const { service, delivery } = setup({
      places: [place('p001'), place('p002')],
      sites: [site('p001.ca', { bookingTools: ['calendly'] }), site('p002.ca')],
      inputs: {
        profile: { ...profile, signals: { booking: 'must' } },
        seenPlaceIds: new Set(),
        seenPlaces: [],
      },
    });
    await service.execute('r1');
    expect(deliveredIds(delivery)).toEqual(['p002']);
  });

  it('reorders by the AI score and drops AI no-fits', async () => {
    const ai = new Map<string, AiScore>([
      ['p001', { score: 95, verdict: 'fit', reasons: [] }],
      ['p002', { score: 10, verdict: 'no_fit', reasons: [] }],
      ['p003', { score: 20, verdict: 'maybe', reasons: [] }],
    ]);
    const { service, delivery, runs } = setup({
      places: [
        place('p001', { rating: 4.0, userRatingCount: 10 }),
        place('p002'),
        place('p003'),
      ],
      requested: 3,
      ai,
    });
    await service.execute('r1');
    expect(deliveredIds(delivery)).toEqual(['p001', 'p003']);
    const records = runs.saveCandidates.mock.calls[0][1];
    expect(records.find((r) => r.placeId === 'p002')?.rejectReason).toBe(
      'ai_no_fit',
    );
    expect(records.find((r) => r.placeId === 'p001')).toMatchObject({
      aiScore: 95,
      aiVerdict: 'fit',
    });
  });

  it('records the AI model, tokens and estimated cost', async () => {
    const ai = new Map<string, AiScore>([
      ['p001', { score: 80, verdict: 'fit', reasons: ['r'] }],
    ]);
    const { service, runs } = setup({
      places: [place('p001')],
      requested: 1,
      ai,
    });
    await service.execute('r1');
    // 1M input × $0.30 + 100k output × $2.50 / 1M
    expect(runs.recordAiUsage).toHaveBeenCalledWith(
      'r1',
      {
        model: 'gemini-3.5-flash-lite',
        inputTokens: 1_000_000,
        outputTokens: 100_000,
      },
      expect.closeTo(0.55, 6),
    );
  });

  it('fails the run without throwing when onboarding is not finished', async () => {
    const { service, runs, delivery } = setup({ places: [], inputs: null });
    await expect(service.execute('r1')).resolves.toBeUndefined();
    expect(runs.finish).toHaveBeenCalledWith(
      'r1',
      'failed',
      'Finish onboarding before searching',
    );
    expect(delivery.deliver).not.toHaveBeenCalled();
  });

  it('marks the run failed and rethrows unexpected errors', async () => {
    const { service, runs, enrichment } = setup({ places: [place('p001')] });
    enrichment.plan.mockRejectedValueOnce(new PaidCallsDisabledError());
    await expect(service.execute('r1')).rejects.toThrow();
    expect(runs.finish).toHaveBeenCalledWith(
      'r1',
      'failed',
      expect.any(String),
    );
  });

  it('skips runs that are already finished', async () => {
    const { service, runs } = setup({ places: [] });
    runs.findById.mockResolvedValueOnce({
      id: 'r1',
      status: 'done',
    } as SearchRun);
    await service.execute('r1');
    expect(runs.start).not.toHaveBeenCalled();
  });
});
