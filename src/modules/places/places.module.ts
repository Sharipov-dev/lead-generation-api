import { Module } from '@nestjs/common';
import {
  PlacesPaidQuota,
  PrismaPlacesPaidQuota,
} from './api/places-paid-quota.js';
import {
  PlacesRateLimiter,
  RedisPlacesRateLimiter,
} from './api/places-rate-limiter.js';
import { PlacesClient } from './api/places.client.js';
import { PlacesRepository } from './repositories/places.repository.js';

/** Google Places client and the shared place cache. */
@Module({
  providers: [
    PlacesClient,
    PlacesRepository,
    { provide: PlacesRateLimiter, useClass: RedisPlacesRateLimiter },
    { provide: PlacesPaidQuota, useClass: PrismaPlacesPaidQuota },
  ],
  exports: [PlacesClient, PlacesRepository],
})
export class PlacesModule {}
