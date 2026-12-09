import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Place } from '../../../generated/prisma/client.js';
import type { PlaceData } from '../api/places.types.js';
import { normalizeDomain } from '../services/business-grouping.js';

/** The shared cache of Google places. */
@Injectable()
export class PlacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByIds(ids: readonly string[]): Promise<Place[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.prisma.place.findMany({ where: { id: { in: [...ids] } } });
  }

  /** Ids among `ids` whose paid fields we don't have yet. */
  async unknownIds(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const known = await this.prisma.place.findMany({
      where: { id: { in: [...ids] }, dataTier: 'enterprise' },
      select: { id: true },
    });
    const set = new Set(known.map((p) => p.id));
    return ids.filter((id) => !set.has(id));
  }

  /** Stores bought data (insert or overwrite). */
  async saveEnterprise(
    places: readonly PlaceData[],
    fetchedAt = new Date(),
  ): Promise<void> {
    if (places.length === 0) return;
    await this.prisma.$transaction(
      places.map((p) => {
        const data = {
          dataTier: 'enterprise' as const,
          name: p.name,
          address: p.address,
          lat: p.lat,
          lng: p.lng,
          types: p.types,
          primaryType: p.primaryType,
          businessStatus: p.businessStatus,
          phone: p.phone,
          website: p.website,
          domain: normalizeDomain(p.website ?? undefined) ?? null,
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          mapsUri: p.mapsUri,
          fetchedAt,
        };
        return this.prisma.place.upsert({
          where: { id: p.id },
          create: { id: p.id, ...data },
          update: data,
        });
      }),
    );
  }

  /** Every known listing of these domains, for the chain check (one domain at 3+ addresses). */
  findByDomains(domains: readonly string[]): Promise<Place[]> {
    if (domains.length === 0) return Promise.resolve([]);
    return this.prisma.place.findMany({
      where: { domain: { in: [...domains] }, dataTier: 'enterprise' },
    });
  }
}
