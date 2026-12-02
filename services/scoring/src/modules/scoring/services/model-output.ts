import { z } from 'zod';
import {
  REASON_MAX_CHARS,
  REASONS_MAX,
  SIGNAL_ANSWERS,
  VERDICTS,
  type PlaceScore,
  type SignalAnswer,
} from '../dto/scoring.contract.js';
import type { ScoringBatch } from '../models/scoring-model.js';
import type { FactKey, PromptPlace } from './place-facts.js';

/** What a model must return for a batch (checked per place, see below). */
export const modelPlaceResultSchema = z.object({
  ref: z.string(),
  score: z.number().min(0).max(100).nullable(),
  verdict: z.enum(VERDICTS),
  reasons: z.array(z.object({ fact: z.string(), text: z.string() })),
  signals: z.array(
    z.object({
      id: z.string(),
      answer: z.enum(SIGNAL_ANSWERS),
      fact: z.string().nullish(),
    }),
  ),
});
export type ModelPlaceResult = z.infer<typeof modelPlaceResultSchema>;

const modelOutputSchema = z.object({ results: z.array(z.unknown()) });

/**
 * Turns raw model output into one PlaceScore per place, in batch order.
 * Nothing the model says is trusted:
 * - output that isn't `{ results: [...] }` → every place `unknown`;
 * - a result that fails the schema, has an unknown ref or repeats one → ignored
 *   (its place ends up `unknown`);
 * - a reason citing a fact that wasn't given for that place → dropped;
 * - a yes/no signal without a given fact → `unknown`;
 * - a verdict other than `unknown` with no reason left → `unknown`.
 */
export function normalizeModelOutput(
  output: unknown,
  batch: ScoringBatch,
): PlaceScore[] {
  const byRef = new Map<string, ModelPlaceResult>();
  const parsed = modelOutputSchema.safeParse(output);
  if (parsed.success) {
    for (const item of parsed.data.results) {
      const result = modelPlaceResultSchema.safeParse(item);
      if (result.success && !byRef.has(result.data.ref))
        byRef.set(result.data.ref, result.data);
    }
  }

  return batch.places.map((place) => {
    const result = byRef.get(place.ref);
    return result
      ? toPlaceScore(result, place, batch.signals)
      : unknownScore(place, batch.signals);
  });
}

export function unknownScore(
  place: PromptPlace,
  signals: string[],
): PlaceScore {
  return {
    placeId: place.placeId,
    score: null,
    verdict: 'unknown',
    reasons: [],
    signals: Object.fromEntries(signals.map((id) => [id, 'unknown' as const])),
  };
}

function toPlaceScore(
  result: ModelPlaceResult,
  place: PromptPlace,
  signals: string[],
): PlaceScore {
  const cites = (fact: string | null | undefined) =>
    !!fact && place.factKeys.has(fact as FactKey);

  const answers = new Map(result.signals.map((s) => [s.id, s]));
  const signalAnswers: Record<string, SignalAnswer> = {};
  for (const id of signals) {
    const a = answers.get(id);
    signalAnswers[id] =
      a && a.answer !== 'unknown' && cites(a.fact) ? a.answer : 'unknown';
  }

  const reasons = result.reasons
    .filter((r) => cites(r.fact))
    .map((r) => r.text.trim())
    .filter(Boolean)
    .slice(0, REASONS_MAX)
    .map((text) => text.slice(0, REASON_MAX_CHARS));

  if (
    result.verdict === 'unknown' ||
    result.score === null ||
    reasons.length === 0
  )
    return { ...unknownScore(place, signals), signals: signalAnswers };

  return {
    placeId: place.placeId,
    score: Math.round(result.score),
    verdict: result.verdict,
    reasons,
    signals: signalAnswers,
  };
}
