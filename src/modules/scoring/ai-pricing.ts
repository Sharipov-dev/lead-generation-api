/**
 * List prices of the scoring models, USD per 1M tokens (standard tier, no
 * batch or cache discounts). Used to estimate what a run spent on AI; the
 * Google bill is the source of truth. Check https://ai.google.dev/pricing
 * when adding a model.
 */
const AI_PRICES_PER_MILLION: Readonly<
  Record<string, { input: number; output: number }>
> = {
  fake: { input: 0, output: 0 },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
  'gemini-3.5-flash': { input: 1.5, output: 9 },
};

export interface AiUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Estimated USD cost of the usage; null for a model with no known price. */
export function aiCostUsd(usage: AiUsage): number | null {
  // versioned ids (`gemini-3.5-flash-lite-001`) price like their base model
  const key = Object.keys(AI_PRICES_PER_MILLION)
    .sort((a, b) => b.length - a.length)
    .find((k) => usage.model === k || usage.model.startsWith(`${k}-`));
  if (!key) return null;
  const price = AI_PRICES_PER_MILLION[key]!;
  return (
    (usage.inputTokens * price.input + usage.outputTokens * price.output) /
    1_000_000
  );
}
