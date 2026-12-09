import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  Exclusion,
  Place,
  SearchProfile,
} from '../../../generated/prisma/client.js';

/** Everything a run needs to know about the user. */
export interface SearchInputs {
  profile: SearchProfile & { exclusions: Exclusion[] };
  /** every place the user has an owner_places row for */
  seenPlaceIds: Set<string>;
  /** seen places with data, to recognise the same business under another listing */
  seenPlaces: Place[];
}

@Injectable()
export class SearchInputsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async load(ownerId: string): Promise<SearchInputs | null> {
    const profile = await this.prisma.searchProfile.findUnique({
      where: { userId: ownerId },
      include: { exclusions: true },
    });
    if (!profile) return null;
    const seen = await this.prisma.ownerPlace.findMany({
      where: { ownerId },
      include: { place: true },
    });
    return {
      profile,
      seenPlaceIds: new Set(seen.map((s) => s.placeId)),
      seenPlaces: seen
        .map((s) => s.place)
        .filter((p) => p.dataTier === 'enterprise'),
    };
  }
}
