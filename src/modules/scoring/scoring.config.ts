import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../../config/configuration.js';

export const SCORING_CONFIG = Symbol('SCORING_CONFIG');

export interface ScoringConfig {
  /** base URL of the scoring service; null = AI scoring is off */
  url: string | null;
  /** HS256 secret shared with the service; set whenever `url` is */
  secret: string | null;
  /** per attempt; a 50-place call is up to 5 model calls on the service side */
  timeoutMs: number;
  retryDelayMs: number;
}

export const SCORING_DEFAULTS = { timeoutMs: 60_000, retryDelayMs: 500 };

/**
 * Reads SCORING_SERVICE_URL / SCORING_SERVICE_SECRET. Without a URL scoring is
 * disabled; with a URL, a missing or short secret stops the app at startup
 * rather than failing on every call later.
 */
export function loadScoringConfig(raw: {
  url?: string | null;
  secret?: string | null;
}): ScoringConfig {
  const url = raw.url?.trim() || null;
  if (!url) return { url: null, secret: null, ...SCORING_DEFAULTS };

  if (!/^https?:\/\//.test(url) || !URL.canParse(url))
    throw new Error('SCORING_SERVICE_URL must be an http(s) URL');
  const secret = raw.secret ?? '';
  if (Buffer.byteLength(secret, 'utf8') < 32)
    throw new Error(
      'SCORING_SERVICE_SECRET must be at least 32 bytes when SCORING_SERVICE_URL is set',
    );
  return { url, secret, ...SCORING_DEFAULTS };
}

export const scoringConfigProvider: Provider = {
  provide: SCORING_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService<AppConfig, true>) =>
    loadScoringConfig(config.get('scoring', { infer: true })),
};
