import type { ScoreProfile } from '../dto/scoring.contract.js';
import type { PromptPlace } from '../services/place-facts.js';

/** DI token for the active ScoringModel (fake or gemini, by SCORING_MODEL). */
export const SCORING_MODEL = Symbol('SCORING_MODEL');

/** One model call: a profile and up to SCORING_BATCH_SIZE places. */
export interface ScoringBatch {
  profile: ScoreProfile;
  /** signal ids weighted `must`/`nice`, which the model answers per place */
  signals: string[];
  places: PromptPlace[];
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface ModelCallResult {
  /**
   * Parsed JSON as the model returned it, NOT validated yet
   * (`null` when the reply was empty or not JSON). The use case validates it
   * with Zod and turns anything invalid into verdict `unknown`.
   */
  output: unknown;
  usage: TokenUsage;
}

export interface ScoringModel {
  /** reported in the response (`model`) and stored by the main API */
  readonly name: string;
  /** Throws ScoringModelError when the model can't be reached (→ 502). */
  scoreBatch(batch: ScoringBatch): Promise<ModelCallResult>;
}

/** The model call itself failed (network, timeout, HTTP error). */
export class ScoringModelError extends Error {
  override name = 'ScoringModelError';
}
