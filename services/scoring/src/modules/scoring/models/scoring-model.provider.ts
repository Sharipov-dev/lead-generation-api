import { Logger, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import { FakeScoringModel } from './fake-scoring.model.js';
import { GeminiScoringModel } from './gemini-scoring.model.js';
import { SCORING_MODEL, type ScoringModel } from './scoring-model.js';

/** SCORING_MODEL=fake (default) | gemini. Gemini is billed per token. */
export const scoringModelProvider: Provider = {
  provide: SCORING_MODEL,
  inject: [ConfigService],
  useFactory: (config: ConfigService<AppConfig, true>): ScoringModel => {
    const logger = new Logger('ScoringModel');
    if (config.get('scoring.model', { infer: true }) !== 'gemini') {
      logger.log('Using the fake scoring model (no AI calls)');
      return new FakeScoringModel();
    }

    const gemini = config.get('gemini', { infer: true });
    // env validation guarantees the key when SCORING_MODEL=gemini
    if (!gemini.apiKey) throw new Error('GEMINI_API_KEY is not set');
    logger.warn(`Using ${gemini.model}: real, billed Gemini API calls`);
    return new GeminiScoringModel({
      apiKey: gemini.apiKey,
      model: gemini.model,
      timeoutMs: gemini.timeoutMs,
    });
  },
};
