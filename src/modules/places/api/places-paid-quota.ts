import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { pacificMonth } from './pacific-time.js';
import type { PLACES_PRICE_USD } from './places.types.js';

export type PaidSku = Exclude<keyof typeof PLACES_PRICE_USD, 'textSearchIds'>;

/** This month's paid requests of a SKU are used up (PLACES_MONTHLY_PAID_CAP). */
export class MonthlyPaidCapReachedError extends Error {
  constructor(
    readonly sku: PaidSku,
    readonly cap: number,
  ) {
    super(
      `Monthly cap of ${cap} paid Places requests (${sku}) is reached; it resets on the 1st, Pacific time`,
    );
    this.name = 'MonthlyPaidCapReachedError';
  }
}

/**
 * Monthly count of paid Places requests per SKU, shared by all users. A slot
 * is reserved before each paid call, so the count can't pass the cap even with
 * several workers; a call that then fails still counts (errs on the safe side).
 */
export abstract class PlacesPaidQuota {
  /** Takes one paid request of this SKU; throws MonthlyPaidCapReachedError when none is left. */
  abstract reserve(sku: PaidSku): Promise<void>;
}

@Injectable()
export class PrismaPlacesPaidQuota extends PlacesPaidQuota {
  private readonly cap: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<AppConfig, true>,
  ) {
    super();
    this.cap = config.get('places', { infer: true }).monthlyPaidCap;
  }

  async reserve(sku: PaidSku): Promise<void> {
    if (this.cap <= 0) throw new MonthlyPaidCapReachedError(sku, this.cap);
    const rows = await this.prisma.$queryRaw<{ requests: number }[]>`
      INSERT INTO places_monthly_usage (month, sku, requests, updated_at)
      VALUES (${pacificMonth(new Date())}, ${sku}, 1, now())
      ON CONFLICT (month, sku) DO UPDATE
        SET requests = places_monthly_usage.requests + 1, updated_at = now()
        WHERE places_monthly_usage.requests < ${this.cap}
      RETURNING requests`;
    if (rows.length === 0) throw new MonthlyPaidCapReachedError(sku, this.cap);
  }
}

/** No monthly cap (tests). */
export class NoopPlacesPaidQuota extends PlacesPaidQuota {
  async reserve(): Promise<void> {}
}
