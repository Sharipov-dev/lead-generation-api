import type { Place, SearchProfile, SiteAnalysis } from '../../../generated/prisma/client.js';

export interface AiScore {
  /** 0..100, null when the model could not tell */
  score: number | null;
  verdict: 'fit' | 'maybe' | 'no_fit' | 'unknown';
  reasons: string[];
}

/**
 * AI scoring of candidates (stage 4, the scoring microservice). The search
 * works without it: when it's disabled the code score alone ranks places.
 */
export abstract class LeadScorer {
  abstract isEnabled(): boolean;
  abstract score(
    profile: SearchProfile,
    places: readonly { place: Place; site: SiteAnalysis | null }[],
  ): Promise<Map<string, AiScore>>;
}

export class DisabledLeadScorer extends LeadScorer {
  isEnabled(): boolean {
    return false;
  }
  async score(): Promise<Map<string, AiScore>> {
    return new Map();
  }
}
