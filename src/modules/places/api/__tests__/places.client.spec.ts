import type { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../../config/configuration.js';
import {
  BudgetExceededError,
  PaidCallsDisabledError,
  PlacesBudget,
} from '../places-budget.js';
import {
  MonthlyPaidCapReachedError,
  NoopPlacesPaidQuota,
  PlacesPaidQuota,
} from '../places-paid-quota.js';
import { NoopPlacesRateLimiter } from '../places-rate-limiter.js';
import { PlacesApiError, PlacesClient } from '../places.client.js';
import type { Rect } from '../places.types.js';

const rect: Rect = [43.6, -79.5, 43.7, -79.4];
const config = {
  get: () => ({
    apiKey: 'test-key',
    paidEnabled: false,
    maxUsdPerRun: 1,
    requestsPerMinute: 500,
    dailyRequestCap: 100,
  }),
} as unknown as ConfigService<AppConfig, true>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

class TestClient extends PlacesClient {
  protected override async backoff(): Promise<void> {}
}

describe('PlacesClient', () => {
  let fetchFn: ReturnType<typeof vi.fn>;
  let client: PlacesClient;

  beforeEach(() => {
    fetchFn = vi.fn();
    client = new TestClient(
      config,
      new NoopPlacesRateLimiter(),
      new NoopPlacesPaidQuota(),
      fetchFn as unknown as typeof fetch,
    );
  });

  it('asks for ids only on the free sweep, with a strict rectangle and type', async () => {
    fetchFn.mockResolvedValue(
      json(200, { places: [{ id: 'a' }, { id: 'b' }], nextPageToken: 't' }),
    );
    const page = await client.searchIds(
      { textQuery: 'dentist', includedType: 'dentist' },
      rect,
    );

    expect(page).toEqual({ ids: ['a', 'b'], nextPageToken: 't' });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://places.googleapis.com/v1/places:searchText');
    expect((init.headers as Record<string, string>)['X-Goog-FieldMask']).toBe(
      'places.id,nextPageToken',
    );
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      includedType: 'dentist',
      strictTypeFiltering: true,
      pageSize: 20,
    });
    expect(body.locationRestriction.rectangle.low).toEqual({
      latitude: 43.6,
      longitude: -79.5,
    });
  });

  it('refuses paid calls when they are disabled, without calling Google', async () => {
    await expect(
      client.searchEnterprise(
        { textQuery: 'dentist' },
        rect,
        new PlacesBudget(false, 10),
      ),
    ).rejects.toBeInstanceOf(PaidCallsDisabledError);
    await expect(
      client.details('x', new PlacesBudget(false, 10)),
    ).rejects.toBeInstanceOf(PaidCallsDisabledError);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('stops at the run budget and charges only successful paid calls', async () => {
    fetchFn
      .mockResolvedValueOnce(json(500, { error: { message: 'boom' } }))
      .mockResolvedValueOnce(
        json(200, {
          places: [
            { id: 'p', displayName: { text: 'P' }, websiteUri: 'https://p.ca' },
          ],
        }),
      );
    const budget = new PlacesBudget(true, 0.05);

    const page = await client.searchEnterprise(
      { textQuery: 'dentist' },
      rect,
      budget,
    );
    expect(page.places[0]).toMatchObject({
      id: 'p',
      name: 'P',
      website: 'https://p.ca',
      rating: null,
    });
    expect(budget.spentUsd).toBeCloseTo(0.035);

    await expect(
      client.searchEnterprise({ textQuery: 'dentist' }, rect, budget),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const mask = (fetchFn.mock.calls[1][1] as RequestInit).headers as Record<
      string,
      string
    >;
    expect(mask['X-Goog-FieldMask']).toContain('places.websiteUri');
  });

  it('reserves a monthly slot before each paid call and stops when the month is used up', async () => {
    class OneLeft extends PlacesPaidQuota {
      used: string[] = [];
      async reserve(
        sku: 'textSearchEnterprise' | 'placeDetailsEnterprise',
      ): Promise<void> {
        if (this.used.length >= 1) throw new MonthlyPaidCapReachedError(sku, 1);
        this.used.push(sku);
      }
    }
    const quota = new OneLeft();
    const capped = new TestClient(
      config,
      new NoopPlacesRateLimiter(),
      quota,
      fetchFn as unknown as typeof fetch,
    );
    fetchFn.mockImplementation(async () =>
      json(200, { places: [{ id: 'a' }] }),
    );

    await capped.searchIds({ textQuery: 'dentist' }, rect); // free: no slot
    await capped.details('a', new PlacesBudget(true, 1));
    await expect(
      capped.details('b', new PlacesBudget(true, 1)),
    ).rejects.toBeInstanceOf(MonthlyPaidCapReachedError);
    expect(quota.used).toEqual(['placeDetailsEnterprise']);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('retries 429 and fails fast on 400', async () => {
    fetchFn
      .mockResolvedValueOnce(json(429, {}))
      .mockResolvedValueOnce(json(200, { places: [] }));
    await expect(client.searchIds({ textQuery: 'x' }, rect)).resolves.toEqual({
      ids: [],
      nextPageToken: undefined,
    });

    fetchFn.mockResolvedValueOnce(json(400, { error: { message: 'bad' } }));
    await expect(client.searchIds({ textQuery: 'x' }, rect)).rejects.toThrow(
      PlacesApiError,
    );
  });

  it('returns null for an unknown place id', async () => {
    fetchFn.mockResolvedValue(json(404, { error: { message: 'not found' } }));
    await expect(
      client.details('gone', new PlacesBudget(true, 1)),
    ).resolves.toBeNull();
  });
});
