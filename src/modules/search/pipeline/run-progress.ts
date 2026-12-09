/** Stages of a search run, in order; `search_runs.progress.stage`. */
export const RUN_STAGES = [
  'queued',
  'coverage',
  'enrichment',
  'selection',
  'sites',
  'scoring',
  'delivery',
  'done',
] as const;

/** Why a run stopped buying place data: paid calls are off, the run's budget, or this month's free usage. */
export const PAID_STOP_REASONS = [
  'paid_disabled',
  'budget',
  'monthly_cap',
] as const;
export type PaidStopReason = (typeof PAID_STOP_REASONS)[number];

/** What a run reports while it works; stored as JSON in `search_runs.progress`. */
export interface RunProgress {
  stage: (typeof RUN_STAGES)[number];
  /** radius the search has grown to, km (it goes from the centre out) */
  radiusKm?: number;
  cellsVisited?: number;
  cellsSwept?: number;
  freeRequests?: number;
  placesFound?: number;
  placesWithData?: number;
  candidates?: number;
  sitesAnalyzed?: number;
  /** businesses the AI scoring service rated */
  aiScored?: number;
  /** set when paid data could not be bought */
  paidStoppedBy?: PaidStopReason;
  /** niches or areas we could not search */
  unsupportedNiches?: string[];
  unknownAreas?: string[];
}
