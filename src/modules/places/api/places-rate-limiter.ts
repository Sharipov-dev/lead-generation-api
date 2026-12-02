import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Redis } from 'ioredis';
import type { AppConfig } from '../../../config/configuration.js';
import { REDIS } from '../../../common/redis/redis.module.js';

export class DailyCapReachedError extends Error {
  constructor(readonly cap: number) {
    super(`Daily cap of ${cap} Places requests is reached; it resets at midnight Pacific time`);
    this.name = 'DailyCapReachedError';
  }
}

/** Shared limits on Places requests across all workers: per minute (Google's) and per day (ours). */
export abstract class PlacesRateLimiter {
  /** Waits for a free slot in the current minute; throws DailyCapReachedError when the day is used up. */
  abstract acquire(): Promise<void>;
}

/** Google's daily quotas reset at midnight Pacific time. */
export function pacificDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

@Injectable()
export class RedisPlacesRateLimiter extends PlacesRateLimiter {
  private readonly perMinute: number;
  private readonly perDay: number;

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    config: ConfigService<AppConfig, true>,
  ) {
    super();
    const places = config.get('places', { infer: true });
    this.perMinute = places.requestsPerMinute;
    this.perDay = places.dailyRequestCap;
  }

  async acquire(): Promise<void> {
    const now = new Date();
    const dayKey = `places:requests:day:${pacificDay(now)}`;
    const day = await this.redis.incr(dayKey);
    if (day === 1) await this.redis.expire(dayKey, 2 * 86_400);
    if (day > this.perDay) {
      await this.redis.decr(dayKey);
      throw new DailyCapReachedError(this.perDay);
    }

    for (;;) {
      const minute = Math.floor(Date.now() / 60_000);
      const minuteKey = `places:requests:minute:${minute}`;
      const used = await this.redis.incr(minuteKey);
      if (used === 1) await this.redis.expire(minuteKey, 120);
      if (used <= this.perMinute) return;
      await this.redis.decr(minuteKey);
      await new Promise((r) => setTimeout(r, (minute + 1) * 60_000 - Date.now() + 50));
    }
  }
}

/** No limits; for tests and scripts. */
export class NoopPlacesRateLimiter extends PlacesRateLimiter {
  async acquire(): Promise<void> {}
}
