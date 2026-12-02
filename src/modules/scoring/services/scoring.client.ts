import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  scoreRequestSchema,
  scoreResponseSchema,
  type ScoreRequestInput,
  type ScoreResponse,
} from '../dto/scoring.contract.js';
import { SCORING_CONFIG, type ScoringConfig } from '../scoring.config.js';
import { signServiceToken } from './service-token.js';

type Attempt =
  | { kind: 'ok'; data: ScoreResponse }
  | { kind: 'retry'; reason: string }
  | { kind: 'fail'; reason: string };

/**
 * Calls the AI scoring service (services/scoring). AI scoring is optional:
 * - disabled (no SCORING_SERVICE_URL) → `score()` returns null at once;
 * - service down, 4xx/5xx, timeout or a reply that breaks the contract →
 *   logged, returns null; the pipeline goes on without AI scores.
 * One retry, for 5xx and connection errors (not for timeouts or 4xx).
 * Input that breaks the contract throws: that's a bug in the caller.
 */
@Injectable()
export class ScoringClient {
  private readonly logger = new Logger(ScoringClient.name);

  constructor(@Inject(SCORING_CONFIG) private readonly config: ScoringConfig) {}

  isEnabled(): boolean {
    return this.config.url !== null;
  }

  async score(input: ScoreRequestInput): Promise<ScoreResponse | null> {
    const { url, secret } = this.config;
    if (!url || !secret) return null;

    const request = scoreRequestSchema.parse(input);
    const endpoint = new URL('score', url.endsWith('/') ? url : `${url}/`);
    const body = JSON.stringify(request);

    let attempt = await this.post(
      endpoint,
      body,
      secret,
      request.places.length,
    );
    if (attempt.kind === 'retry') {
      this.logger.warn(`Scoring failed (${attempt.reason}), retrying once`);
      await sleep(this.config.retryDelayMs);
      attempt = await this.post(endpoint, body, secret, request.places.length);
    }
    if (attempt.kind === 'ok') return attempt.data;

    this.logger.error(`Scoring skipped: ${attempt.reason}`);
    return null;
  }

  private async post(
    endpoint: URL,
    body: string,
    secret: string,
    placeCount: number,
  ): Promise<Attempt> {
    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          // fresh token per attempt (60 s lifetime)
          authorization: `Bearer ${signServiceToken(secret)}`,
          'content-type': 'application/json',
        },
        body,
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      const e = err as Error;
      return e.name === 'TimeoutError'
        ? {
            kind: 'fail',
            reason: `timed out after ${this.config.timeoutMs} ms`,
          }
        : { kind: 'retry', reason: `request failed: ${e.message}` };
    }

    if (res.status >= 500)
      return { kind: 'retry', reason: `HTTP ${res.status}` };
    // 401 = secret/clock mismatch, 400 = contract mismatch between the copies
    if (!res.ok) return { kind: 'fail', reason: `HTTP ${res.status}` };

    const parsed = scoreResponseSchema.safeParse(
      await res.json().catch(() => null),
    );
    if (!parsed.success)
      return { kind: 'fail', reason: 'reply does not match the contract' };
    if (parsed.data.scores.length !== placeCount)
      return {
        kind: 'fail',
        reason: `expected ${placeCount} scores, got ${parsed.data.scores.length}`,
      };
    return { kind: 'ok', data: parsed.data };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
