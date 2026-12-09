import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SiteAnalysis } from '../../../generated/prisma/client.js';
import { SiteAnalysisRepository } from '../../site-analysis/repositories/site-analysis.repository.js';
import { siteDomain } from '../../site-analysis/services/site-domain.js';
import { storedSocials } from '../../site-analysis/services/socials.js';
import { SearchRunsRepository } from '../repositories/search-runs.repository.js';

@Injectable()
export class ListRunPlacesUseCase {
  constructor(
    private readonly runs: SearchRunsRepository,
    private readonly sites: SiteAnalysisRepository,
  ) {}

  async execute(user: AuthUser, runId: string) {
    const run = await this.runs.findOwned(runId, user.id);
    if (!run) throw new NotFoundException('Search run not found');

    const delivered = await this.runs.deliveredPlaces(runId);
    const domains = delivered.map(({ place }) =>
      place.website ? siteDomain(place.website) : null,
    );
    const rows = await this.sites.findByDomains(
      domains.filter((d): d is string => !!d),
    );
    const byDomain = new Map(rows.map((r) => [r.domain, r]));
    const results = await this.runs.aiResults(
      runId,
      delivered.map(({ place }) => place.id),
    );
    const byPlace = new Map(results.map((r) => [r.placeId, r]));

    const places = delivered.map(({ place, duplicates }, i) => ({
      placeId: place.id,
      name: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      primaryType: place.primaryType,
      phone: place.phone,
      website: place.website,
      rating: place.rating,
      userRatingCount: place.userRatingCount,
      mapsUri: place.mapsUri,
      site: siteSummary(domains[i] ? byDomain.get(domains[i]) : undefined),
      otherListings: duplicates.map((d) => ({ placeId: d.id, name: d.name })),
      ai: aiSummary(byPlace.get(place.id)),
      rank: byPlace.get(place.id)?.rank ?? null,
    }));
    // best first: the run's final rank (after the AI re-ranking)
    return places
      .sort((a, b) => (b.rank ?? -Infinity) - (a.rank ?? -Infinity))
      .map(({ rank: _rank, ...place }) => place);
  }
}

function siteSummary(site: SiteAnalysis | undefined) {
  if (!site) return null;
  return {
    status: site.status,
    platform: site.platform,
    emails: site.emails,
    socials: storedSocials(site),
    bookingTools: site.bookingTools,
    adPixels: site.adPixels,
    hasVideo: site.hasVideo,
    mobileReady: site.mobileReady,
    footerYear: site.footerYear,
  };
}

function aiSummary(
  row:
    | { aiScore: number | null; aiVerdict: string | null; aiReasons: string[] }
    | undefined,
) {
  if (!row?.aiVerdict) return null;
  return { score: row.aiScore, verdict: row.aiVerdict, reasons: row.aiReasons };
}
