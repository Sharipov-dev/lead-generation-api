import type { Place, SearchProfile, SiteAnalysis } from '../../../generated/prisma/client.js';
import type { AiUsage } from '../../scoring/ai-pricing.js';

export interface AiScore {
  /** 0..100, null when the model could not tell */
  score: number | null;
  verdict: 'fit' | 'maybe' | 'no_fit' | 'unknown';
  reasons: string[];
}

export interface AiScoringResult {
  scores: Map<string, AiScore>;
  /** tokens spent, summed over the calls; null when nothing was called */
  usage: AiUsage | null;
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
  ): Promise<AiScoringResult>;
}

export class DisabledLeadScorer extends LeadScorer {
  isEnabled(): boolean {
    return false;
  }
  async score(): Promise<AiScoringResult> {
    return { scores: new Map(), usage: null };
  }
}
