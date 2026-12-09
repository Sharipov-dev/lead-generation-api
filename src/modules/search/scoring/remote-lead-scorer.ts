import { Injectable } from '@nestjs/common';
import type {
  Place,
  SearchProfile,
  SiteAnalysis,
} from '../../../generated/prisma/client.js';
import {
  SITE_TEXT_MAX_CHARS,
  type ScorePlace,
} from '../../scoring/dto/scoring.contract.js';
import { ScoringClient } from '../../scoring/services/scoring.client.js';
import { storedSocials } from '../../site-analysis/services/socials.js';
import { type AiScoringResult, LeadScorer } from './lead-scorer.js';

/**
 * Signals code can't check (Places and the site analysis don't answer them).
 * Only these go to the model; the rest are checked in code (selection.ts).
 */
const AI_SIGNALS = [
  'projects',
  'mentions',
  'multisite',
  'growing',
  'claimed',
  'new',
] as const;

/** Places per call to the scoring service (its limit is 50). */
const CHUNK = 25;

/** LeadScorer backed by the scoring microservice (services/scoring). */
@Injectable()
export class RemoteLeadScorer extends LeadScorer {
  constructor(private readonly client: ScoringClient) {
    super();
  }

  isEnabled(): boolean {
    return this.client.isEnabled();
  }

  async score(
    profile: SearchProfile,
    places: readonly { place: Place; site: SiteAnalysis | null }[],
  ): Promise<AiScoringResult> {
    const result: AiScoringResult = { scores: new Map(), usage: null };
    if (profile.services.length === 0 || places.length === 0) return result;

    const weights = (profile.signals ?? {}) as Record<string, string>;
    const signals = Object.fromEntries(
      AI_SIGNALS.filter(
        (s) => weights[s] === 'must' || weights[s] === 'nice',
      ).map((s) => [s, weights[s] as 'must' | 'nice']),
    );
    const scoreProfile = {
      services: profile.services,
      offer: profile.offer,
      price: profile.price,
      industries: profile.industries,
      signals,
      languages: profile.languages,
      notes: profile.otherService,
    };

    for (let i = 0; i < places.length; i += CHUNK) {
      const chunk = places.slice(i, i + CHUNK);
      const response = await this.client.score({
        profile: scoreProfile,
        places: chunk.map(toScorePlace),
      });
      if (!response) return result; // service down or failed: rank by code score only
      result.usage = {
        model: response.model,
        inputTokens:
          (result.usage?.inputTokens ?? 0) + response.usage.inputTokens,
        outputTokens:
          (result.usage?.outputTokens ?? 0) + response.usage.outputTokens,
      };
      for (const s of response.scores) {
        // a must-have signal the model answered "no" makes the place a no-fit
        const mustFailed = Object.entries(signals).some(
          ([id, w]) => w === 'must' && s.signals[id] === 'no',
        );
        result.scores.set(s.placeId, {
          score: s.score,
          verdict: mustFailed ? 'no_fit' : s.verdict,
          reasons: s.reasons,
        });
      }
    }
    return result;
  }
}

export function toScorePlace({
  place,
  site,
}: {
  place: Place;
  site: SiteAnalysis | null;
}): ScorePlace {
  return {
    placeId: place.id,
    name: place.name ?? place.id,
    primaryType: place.primaryType,
    types: place.types.slice(0, 50),
    rating: place.rating,
    userRatingCount: place.userRatingCount,
    website: place.website,
    domain: place.domain,
    site: site && {
      status: site.status,
      emailsCount: site.emails.length,
      bookingTools: site.bookingTools.slice(0, 20),
      adPixels: site.adPixels.slice(0, 20),
      socials: Object.keys(storedSocials(site)).slice(0, 10),
      hasVideo: site.hasVideo,
      mobileReady: site.mobileReady,
      footerYear:
        site.footerYear && site.footerYear >= 1990 && site.footerYear <= 2100
          ? site.footerYear
          : null,
      platform: site.platform,
    },
    siteText: site?.text ? site.text.slice(0, SITE_TEXT_MAX_CHARS) : null,
  };
}
