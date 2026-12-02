import { SIGNAL_ANSWERS, VERDICTS } from '../dto/scoring.contract.js';
import { ALL_FACT_KEYS } from '../services/place-facts.js';
import {
  buildUserPrompt,
  SYSTEM_INSTRUCTION,
} from '../services/scoring-prompt.js';
import {
  ScoringModelError,
  type ModelCallResult,
  type ScoringBatch,
  type ScoringModel,
} from './scoring-model.js';

export const GEMINI_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta';

export interface GeminiOptions {
  apiKey: string;
  /** e.g. `gemini-3.5-flash`, `gemini-3.5-flash-lite` */
  model: string;
  timeoutMs: number;
  /** injectable for tests: they pass a stub and never reach Google */
  fetch?: typeof fetch;
  baseUrl?: string;
}

/**
 * Structured output (Gemini's OpenAPI subset). Evidence comes before the
 * verdict in `propertyOrdering`, so the model writes reasons and signal
 * answers first and decides after. `fact` is limited to known keys; whether
 * the fact was actually given for that place is checked by normalizeModelOutput.
 */
export const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    results: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          ref: { type: 'STRING' },
          reasons: {
            type: 'ARRAY',
            maxItems: 3,
            items: {
              type: 'OBJECT',
              properties: {
                fact: { type: 'STRING', enum: [...ALL_FACT_KEYS] },
                text: { type: 'STRING' },
              },
              required: ['fact', 'text'],
              propertyOrdering: ['fact', 'text'],
            },
          },
          signals: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                answer: { type: 'STRING', enum: [...SIGNAL_ANSWERS] },
                fact: {
                  type: 'STRING',
                  enum: [...ALL_FACT_KEYS],
                  nullable: true,
                },
              },
              required: ['id', 'answer', 'fact'],
              propertyOrdering: ['id', 'fact', 'answer'],
            },
          },
          verdict: { type: 'STRING', enum: [...VERDICTS] },
          score: { type: 'INTEGER', minimum: 0, maximum: 100, nullable: true },
        },
        required: ['ref', 'reasons', 'signals', 'verdict', 'score'],
        propertyOrdering: ['ref', 'reasons', 'signals', 'verdict', 'score'],
      },
    },
  },
  required: ['results'],
} as const;

/**
 * Real model via the Generative Language REST API. Costs money: used only
 * when SCORING_MODEL=gemini. Tests pass a stubbed `fetch`.
 */
export class GeminiScoringModel implements ScoringModel {
  readonly name: string;
  private readonly fetch: typeof fetch;
  private readonly url: string;

  constructor(private readonly opts: GeminiOptions) {
    this.name = opts.model;
    this.fetch = opts.fetch ?? globalThis.fetch;
    const base = opts.baseUrl ?? GEMINI_BASE_URL;
    this.url = `${base}/models/${encodeURIComponent(opts.model)}:generateContent`;
  }

  async scoreBatch(batch: ScoringBatch): Promise<ModelCallResult> {
    let res: Response;
    try {
      res = await this.fetch(this.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': this.opts.apiKey,
        },
        body: JSON.stringify(buildGeminiRequest(batch)),
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch (err) {
      const reason =
        (err as Error).name === 'TimeoutError' ? 'timed out' : 'failed';
      throw new ScoringModelError(
        `Gemini request ${reason}: ${(err as Error).message}`,
      );
    }

    if (!res.ok) {
      const body = (await res.text().catch(() => '')).slice(0, 300);
      throw new ScoringModelError(`Gemini HTTP ${res.status}: ${body}`);
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new ScoringModelError('Gemini returned a non-JSON HTTP body');
    }
    return parseGeminiResponse(json);
  }
}

export function buildGeminiRequest(batch: ScoringBatch) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{ role: 'user', parts: [{ text: buildUserPrompt(batch) }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: GEMINI_RESPONSE_SCHEMA,
    },
  };
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

/**
 * Extracts the JSON answer and token usage from a generateContent reply.
 * A blocked, empty or truncated (non-JSON) answer gives `output: null`, which
 * makes every place of the batch `unknown`. Thinking tokens are billed as
 * output, so they count as output here.
 */
export function parseGeminiResponse(json: unknown): ModelCallResult {
  const res = (json ?? {}) as GeminiResponse;
  const usage = {
    inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
    outputTokens:
      (res.usageMetadata?.candidatesTokenCount ?? 0) +
      (res.usageMetadata?.thoughtsTokenCount ?? 0),
  };

  const text = (res.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  if (!text) return { output: null, usage };

  try {
    return { output: JSON.parse(stripCodeFence(text)), usage };
  } catch {
    return { output: null, usage };
  }
}

/** JSON mode shouldn't wrap the answer in ```json fences, but some models do. */
function stripCodeFence(text: string): string {
  const m = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(text);
  return m ? m[1] : text;
}
