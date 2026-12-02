import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../../config/configuration.js';
import type { ScoreRequest, ScoreResponse } from '../dto/scoring.contract.js';
import {
  SCORING_MODEL,
  ScoringModelError,
  type ScoringBatch,
  type ScoringModel,
} from '../models/scoring-model.js';
import { normalizeModelOutput } from '../services/model-output.js';
import { signalsToAnswer, toPromptPlace } from '../services/place-facts.js';

/** model calls in flight per request */
const MAX_PARALLEL_BATCHES = 3;

/**
 * Scores up to 50 places for one profile: splits them into batches
 * (SCORING_BATCH_SIZE per model call, so the instructions and the profile are
 * paid for once per batch), validates every answer, and keeps request order.
 * If any model call fails, the whole request fails with 502: the main API
 * then goes on without AI scores rather than storing partial "unknown"s.
 */
@Injectable()
export class ScorePlacesUseCase {
  private readonly logger = new Logger(ScorePlacesUseCase.name);
  private readonly batchSize: number;

  constructor(
    @Inject(SCORING_MODEL) private readonly model: ScoringModel,
    config: ConfigService<AppConfig, true>,
  ) {
    this.batchSize = config.get('scoring.batchSize', { infer: true });
  }

  async execute(request: ScoreRequest): Promise<ScoreResponse> {
    const signals = signalsToAnswer(request.profile);
    const places = request.places.map((p, i) => toPromptPlace(p, i));

    const batches: ScoringBatch[] = [];
    for (let i = 0; i < places.length; i += this.batchSize) {
      batches.push({
        profile: request.profile,
        signals,
        // refs restart at p1 in every batch: short and unambiguous for the model
        places: places
          .slice(i, i + this.batchSize)
          .map((p, j) => ({ ...p, ref: `p${j + 1}` })),
      });
    }

    const results = await mapLimit(batches, MAX_PARALLEL_BATCHES, (batch) =>
      this.scoreBatch(batch),
    );

    return {
      model: this.model.name,
      scores: results.flatMap((r) => r.scores),
      usage: {
        inputTokens: sum(results.map((r) => r.usage.inputTokens)),
        outputTokens: sum(results.map((r) => r.usage.outputTokens)),
      },
    };
  }

  private async scoreBatch(batch: ScoringBatch) {
    try {
      const { output, usage } = await this.model.scoreBatch(batch);
      return { scores: normalizeModelOutput(output, batch), usage };
    } catch (err) {
      if (err instanceof ScoringModelError) {
        this.logger.error(err.message);
        throw new BadGatewayException('Scoring model is unavailable');
      }
      throw err;
    }
  }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return out;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
