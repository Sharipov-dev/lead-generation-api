import type { SignalAnswer } from '../dto/scoring.contract.js';
import type { ModelPlaceResult } from '../services/model-output.js';
import type { FactKey, PromptPlace } from '../services/place-facts.js';
import type {
  ModelCallResult,
  ScoringBatch,
  ScoringModel,
} from './scoring-model.js';

interface SiteFacts {
  status?: string;
  bookingTools?: string[];
  adPixels?: string[];
  mobileReady?: boolean;
}

/**
 * Deterministic stand-in for a real model (default; tests and local dev).
 * Free, no network. Plain rules over the given facts, returned in the same
 * raw shape a real model returns, so it goes through the same validation.
 * Not meant to be a good scorer.
 */
export class FakeScoringModel implements ScoringModel {
  readonly name = 'fake';

  scoreBatch(batch: ScoringBatch): Promise<ModelCallResult> {
    const output = {
      results: batch.places.map((place) => scorePlace(place, batch)),
    };
    return Promise.resolve({
      output,
      usage: {
        inputTokens: approxTokens(batch),
        outputTokens: approxTokens(output),
      },
    });
  }
}

function scorePlace(place: PromptPlace, batch: ScoringBatch): ModelPlaceResult {
  const f = place.facts;
  const rating = typeof f.rating === 'number' ? f.rating : null;
  const count =
    typeof f.userRatingCount === 'number' ? f.userRatingCount : null;
  const site = (f.site ?? null) as SiteFacts | null;

  const signals = batch.signals.map((id) => {
    const [answer, fact] = answerSignal(id, f.website, rating, site);
    return { id, answer, fact };
  });

  // too thin to judge: nothing beyond name/type/website
  if (rating === null && count === null && !site && !f.siteText)
    return {
      ref: place.ref,
      score: null,
      verdict: 'unknown',
      reasons: [],
      signals,
    };

  const reasons: { fact: FactKey; text: string }[] = [];
  let score = 50;
  if (rating !== null) {
    score += rating >= 4.5 ? 10 : rating < 4 ? -10 : 0;
    reasons.push({ fact: 'rating', text: `Google rating is ${rating}.` });
  }
  if (count !== null) {
    score += count >= 50 ? 10 : count < 10 ? -10 : 0;
    reasons.push({ fact: 'userRatingCount', text: `${count} Google reviews.` });
  }
  if (f.website === null) {
    reasons.push({ fact: 'website', text: 'No website listed on Google.' });
  } else if (site?.status === 'ok' && site.bookingTools?.length) {
    reasons.push({
      fact: 'site.bookingTools',
      text: `Takes bookings online (${site.bookingTools.join(', ')}).`,
    });
  }
  for (const s of signals) {
    const weight = batch.profile.signals[s.id];
    if (s.answer === 'yes') score += weight === 'must' ? 15 : 5;
    if (s.answer === 'no' && weight === 'must') score -= 40;
  }

  score = Math.max(0, Math.min(100, score));
  const verdict = score >= 70 ? 'fit' : score >= 40 ? 'maybe' : 'no_fit';
  return {
    ref: place.ref,
    score,
    verdict,
    reasons: reasons.slice(0, 3),
    signals,
  };
}

/** Only signals that the given facts decide; the rest stay unknown. */
function answerSignal(
  id: string,
  website: unknown,
  rating: number | null,
  site: SiteFacts | null,
): [SignalAnswer, FactKey | null] {
  switch (id) {
    case 'site':
      if (website === null) return ['yes', 'website'];
      if (site?.mobileReady === false) return ['yes', 'site.mobileReady'];
      if (site?.mobileReady === true) return ['no', 'site.mobileReady'];
      break;
    case 'rating':
      if (rating !== null) return [rating < 4 ? 'yes' : 'no', 'rating'];
      break;
    case 'booking':
      if (site?.status === 'ok')
        return [site.bookingTools?.length ? 'no' : 'yes', 'site.bookingTools'];
      break;
    case 'ads':
      if (site?.status === 'ok')
        return [site.adPixels?.length ? 'no' : 'yes', 'site.adPixels'];
      break;
  }
  return ['unknown', null];
}

function approxTokens(value: unknown): number {
  return Math.ceil(JSON.stringify(value).length / 4);
}
