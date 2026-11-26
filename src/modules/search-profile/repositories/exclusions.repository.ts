import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  Exclusion,
  ExclusionSource,
} from '../../../generated/prisma/client.js';
import type { ExclusionItem } from '../dto/exclusions.dto.js';

@Injectable()
export class ExclusionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listByUserId(userId: string): Promise<Exclusion[]> {
    return this.prisma.exclusion.findMany({
      where: { searchProfile: { userId } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addMany(
    searchProfileId: string,
    source: ExclusionSource,
    items: ExclusionItem[],
  ): Promise<number> {
    if (items.length === 0) return 0;

    const { count } = await this.prisma.exclusion.createMany({
      data: items.map((item) => ({
        searchProfileId,
        source,
        name: item.name ?? null,
        domain: item.domain ?? null,
        mapsUrl: item.mapsUrl ?? null,
      })),
    });
    return count;
  }

  /** Deletes an exclusion only if it belongs to the user. Returns false otherwise. */
  async deleteOwned(id: string, userId: string): Promise<boolean> {
    const { count } = await this.prisma.exclusion.deleteMany({
      where: { id, searchProfile: { userId } },
    });
    return count > 0;
  }
}
