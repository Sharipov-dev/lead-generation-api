import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import { PlacesBudget } from './places-budget.js';
import { PlacesPaidQuota, type PaidSku } from './places-paid-quota.js';
import { PlacesRateLimiter } from './places-rate-limiter.js';
import {
  ENTERPRISE_FIELDS,
  PAGE_SIZE,
  PLACES_PRICE_USD,
  type IdsPage,
  type PlaceData,
  type PlacesPage,
  type PlacesQuery,
  type Rect,
} from './places.types.js';

/** fetch, injectable so tests never reach Google. */
const PLACES_FETCH = Symbol('PLACES_FETCH');
type FetchFn = typeof fetch;

const BASE_URL = 'https://places.googleapis.com/v1';
const MAX_ATTEMPTS = 8;
const TIMEOUT_MS = 20_000;

export class PlacesApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(`Places API ${status}: ${message}`);
    this.name = 'PlacesApiError';
  }
}

interface RawPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  businessStatus?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

function toPlaceData(p: RawPlace): PlaceData {
  return {
    id: p.id,
    name: p.displayName?.text ?? null,
    address: p.formattedAddress ?? null,
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
    types: p.types ?? [],
    primaryType: p.primaryType ?? null,
    businessStatus: p.businessStatus ?? null,
    phone: p.nationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    rating: p.rating ?? null,
    userRatingCount: p.userRatingCount ?? null,
    mapsUri: p.googleMapsUri ?? null,
  };
}

/**
 * Places API (New) client. Every call goes through the shared rate limiter;
 * paid calls also go through the run's budget, which refuses them unless paid
 * calls are enabled and the run's cap allows it.
 */
@Injectable()
export class PlacesClient {
  private readonly logger = new Logger(PlacesClient.name);
  private readonly apiKey: string | null;
  private readonly fetchFn: FetchFn;

  constructor(
    config: ConfigService<AppConfig, true>,
    private readonly limiter: PlacesRateLimiter,
    private readonly paidQuota: PlacesPaidQuota,
    @Optional() @Inject(PLACES_FETCH) fetchFn?: FetchFn,
  ) {
    this.apiKey = config.get('places', { infer: true }).apiKey;
    this.fetchFn = fetchFn ?? fetch;
  }

  /** Free: Text Search with only place ids in the field mask. */
  async searchIds(
    query: PlacesQuery,
    rect: Rect,
    pageToken?: string,
  ): Promise<IdsPage> {
    const data = await this.request<{
      places?: { id: string }[];
      nextPageToken?: string;
    }>('/places:searchText', {
      body: this.searchBody(query, rect, pageToken),
      fieldMask: 'places.id,nextPageToken',
    });
    return {
      ids: (data.places ?? []).map((p) => p.id),
      nextPageToken: data.nextPageToken,
    };
  }

  /** Paid (Text Search Enterprise): one page of up to 20 places with all our fields. */
  async searchEnterprise(
    query: PlacesQuery,
    rect: Rect,
    budget: PlacesBudget,
    pageToken?: string,
  ): Promise<PlacesPage> {
    const data = await this.request<{
      places?: RawPlace[];
      nextPageToken?: string;
    }>('/places:searchText', {
      body: this.searchBody(query, rect, pageToken),
      fieldMask: [
        ...ENTERPRISE_FIELDS.map((f) => `places.${f}`),
        'nextPageToken',
      ].join(','),
      paid: { sku: 'textSearchEnterprise', budget },
    });
    return {
      places: (data.places ?? []).map(toPlaceData),
      nextPageToken: data.nextPageToken,
    };
  }

  /** Paid (Place Details Enterprise): one place; null if Google no longer knows the id. */
  async details(
    placeId: string,
    budget: PlacesBudget,
  ): Promise<PlaceData | null> {
    try {
      const data = await this.request<RawPlace>(
        `/places/${encodeURIComponent(placeId)}`,
        {
          fieldMask: ENTERPRISE_FIELDS.join(','),
          paid: { sku: 'placeDetailsEnterprise', budget },
        },
      );
      return toPlaceData(data);
    } catch (error) {
      if (error instanceof PlacesApiError && error.status === 404) return null;
      throw error;
    }
  }

  private searchBody(
    query: PlacesQuery,
    [lowLat, lowLng, highLat, highLng]: Rect,
    pageToken?: string,
  ) {
    return {
      textQuery: query.textQuery,
      ...(query.includedType && {
        includedType: query.includedType,
        strictTypeFiltering: true,
      }),
      pageSize: PAGE_SIZE,
      regionCode: 'CA',
      languageCode: 'en',
      locationRestriction: {
        rectangle: {
          low: { latitude: lowLat, longitude: lowLng },
          high: { latitude: highLat, longitude: highLng },
        },
      },
      ...(pageToken && { pageToken }),
    };
  }

  /**
   * POST when there is a body, GET otherwise. A paid call is checked against
   * the run's budget and takes a slot of the monthly cap once, before the
   * first attempt; the budget is charged only when Google answers.
   */
  private async request<T>(
    path: string,
    opts: {
      body?: unknown;
      fieldMask: string;
      paid?: { sku: PaidSku; budget: PlacesBudget };
    },
  ): Promise<T> {
    if (!this.apiKey) throw new Error('GOOGLE_PLACES_API_KEY is not set');
    const { body, fieldMask, paid } = opts;
    const costUsd = paid ? PLACES_PRICE_USD[paid.sku] : 0;
    if (paid) {
      paid.budget.assertCanSpend(costUsd);
      await this.paidQuota.reserve(paid.sku);
    }

    for (let attempt = 1; ; attempt++) {
      await this.limiter.acquire();
      let res: Response;
      try {
        res = await this.fetchFn(`${BASE_URL}${path}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': fieldMask,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS) throw error;
        await this.backoff(
          attempt,
          `network error: ${(error as Error).message}`,
        );
        continue;
      }

      if (res.ok) {
        paid?.budget.charge(costUsd);
        return (await res.json()) as T;
      }
      const text = await res.text().catch(() => '');
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= MAX_ATTEMPTS) {
        let message = text;
        try {
          message =
            (JSON.parse(text) as { error?: { message?: string } }).error
              ?.message ?? text;
        } catch {
          /* not JSON */
        }
        throw new PlacesApiError(res.status, message.slice(0, 300));
      }
      await this.backoff(attempt, `HTTP ${res.status}`);
    }
  }

  protected async backoff(attempt: number, reason: string): Promise<void> {
    const ms = Math.min(1000 * 2 ** (attempt - 1), 30_000);
    this.logger.warn(
      `Places request failed (${reason}); retry ${attempt} in ${ms} ms`,
    );
    await new Promise((r) => setTimeout(r, ms));
  }
}
