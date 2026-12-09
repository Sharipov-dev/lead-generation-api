import { aiCostUsd } from '../ai-pricing.js';

describe('aiCostUsd', () => {
  it('prices tokens at the model list price', () => {
    expect(
      aiCostUsd({
        model: 'gemini-3.5-flash-lite',
        inputTokens: 2_000_000,
        outputTokens: 1_000_000,
      }),
    ).toBeCloseTo(3.1, 6);
  });

  it('prices a versioned id like its base model, not a shorter one', () => {
    expect(
      aiCostUsd({
        model: 'gemini-3.5-flash-lite-001',
        inputTokens: 1_000_000,
        outputTokens: 0,
      }),
    ).toBeCloseTo(0.3, 6);
    expect(
      aiCostUsd({
        model: 'gemini-3.5-flash-002',
        inputTokens: 1_000_000,
        outputTokens: 0,
      }),
    ).toBeCloseTo(1.5, 6);
  });

  it('returns null for an unknown model and 0 for the fake one', () => {
    expect(
      aiCostUsd({ model: 'other-model', inputTokens: 10, outputTokens: 10 }),
    ).toBeNull();
    expect(
      aiCostUsd({ model: 'fake', inputTokens: 10, outputTokens: 10 }),
    ).toBe(0);
  });
});
