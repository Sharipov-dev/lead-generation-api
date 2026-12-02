import { Module } from '@nestjs/common';
import { scoringConfigProvider } from './scoring.config.js';
import { ScoringClient } from './services/scoring.client.js';

/**
 * Client for the AI scoring microservice (services/scoring).
 * Import it where search results are ranked and inject ScoringClient.
 * Env: SCORING_SERVICE_URL (unset = AI scoring off), SCORING_SERVICE_SECRET.
 */
@Module({
  providers: [scoringConfigProvider, ScoringClient],
  exports: [ScoringClient],
})
export class ScoringModule {}
