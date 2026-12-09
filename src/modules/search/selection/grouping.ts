import type { Place } from '../../../generated/prisma/client.js';
import {
  groupBusinesses,
  type BusinessGroup,
  type BusinessListing,
} from '../../places/services/business-grouping.js';

export function toListing(place: Place): BusinessListing {
  return {
    id: place.id,
    name: place.name ?? '',
    phone: place.phone ?? undefined,
    website: place.website ?? undefined,
    address: place.address ?? undefined,
    reviewCount: place.userRatingCount ?? undefined,
  };
}

/**
 * Groups candidates into businesses (a clinic and its practitioners' listings
 * are one business). A business with any listing the user has already seen is
 * dropped entirely.
 */
export function candidateBusinesses(
  candidates: readonly Place[],
  seen: readonly Place[],
): { groups: BusinessGroup[]; seenBusinessIds: Set<string> } {
  const seenIds = new Set(seen.map((p) => p.id));
  const candidateIds = new Set(candidates.map((p) => p.id));
  const all = [...candidates, ...seen.filter((p) => !candidateIds.has(p.id))];
  const groups: BusinessGroup[] = [];
  const seenBusinessIds = new Set<string>();
  for (const group of groupBusinesses(all.map(toListing))) {
    if (group.listings.some((l) => seenIds.has(l.id))) {
      for (const l of group.listings)
        if (!seenIds.has(l.id)) seenBusinessIds.add(l.id);
      continue;
    }
    groups.push(group);
  }
  return { groups, seenBusinessIds };
}
