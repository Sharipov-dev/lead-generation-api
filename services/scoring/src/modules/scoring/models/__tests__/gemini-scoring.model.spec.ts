import { batchOf, placeInput, request } from '../../__tests__/fixtures.js';
import { normalizeModelOutput } from '../../services/model-output.js';
import {
  GeminiScoringModel,
  parseGeminiResponse,
} from '../gemini-scoring.model.js';
import { ScoringModelError } from '../scoring-model.js';

const API_KEY = 'test-key-not-real';

/** A generateContent reply whose text is `answer` (stringified when not a string). */
function geminiReply(answer: unknown, extra: Record<string, unknown> = {}) {
  return {
    candidates: [
      {
        content: {
          role: 'model',
          parts: [
            { text: 'thinking about it', thought: true },
            {
              text:
                typeof answer === 'string' ? answer : JSON.stringify(answer),
            },
          ],
        },
        finishReason: 'STOP',
      },
    ],
    usageMetadata: {
      promptTokenCount: 1200,
      candidatesTokenCount: 150,
      thoughtsTokenCount: 50,
      totalTokenCount: 1400,
    },
    ...extra,
  };
}

function stubFetch(
  impl: () => Promise<Response> | Response = () =>
    Response.json(geminiReply({ results: [] })),
) {
  return vi.fn<typeof fetch>(async () => impl());
}

function makeModel(fetchStub: typeof fetch) {
  return new GeminiScoringModel({
    apiKey: API_KEY,
    model: 'gemini-3.5-flash',
    timeoutMs: 5000,
    fetch: fetchStub,
  });
}

describe('GeminiScoringModel (stubbed fetch, no network)', () => {
  it('posts one generateContent request with JSON mode, schema and temperature 0', async () => {
    const fetchStub = stubFetch();
    await makeModel(fetchStub).scoreBatch(batchOf());

    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',
    );
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      API_KEY,
    );
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const body = JSON.parse(init.body as string);
    expect(body.generationConfig).toMatchObject({
      temperature: 0,
      responseMimeType: 'application/json',
    });
    expect(body.generationConfig.responseSchema.required).toEqual(['results']);
    expect(body.systemInstruction.parts[0].text).toMatch(
      /not given is unknown/,
    );
    const prompt: string = body.contents[0].parts[0].text;
    expect(prompt).toContain('"ref":"p1"');
    expect(prompt).toContain('booking (must)');
    expect(prompt).not.toContain('rating (ignore)');
    // the long Google id never reaches the model
    expect(prompt).not.toContain('ChIJ-plumber-1');
  });

  it('returns the parsed answer and token usage (thinking counted as output)', async () => {
    const answer = { results: [{ ref: 'p1' }] };
    const fetchStub = stubFetch(() => Response.json(geminiReply(answer)));
    const result = await makeModel(fetchStub).scoreBatch(batchOf());

    expect(result.output).toEqual(answer);
    expect(result.usage).toEqual({ inputTokens: 1200, outputTokens: 200 });
  });

  it('throws ScoringModelError on an HTTP error (→ 502 upstream)', async () => {
    const fetchStub = stubFetch(
      () => new Response('{"error":{"code":429}}', { status: 429 }),
    );
    await expect(makeModel(fetchStub).scoreBatch(batchOf())).rejects.toThrow(
      ScoringModelError,
    );
  });

  it('throws ScoringModelError on a timeout or network error', async () => {
    const timeout = stubFetch(() => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    await expect(makeModel(timeout).scoreBatch(batchOf())).rejects.toThrow(
      /timed out/,
    );

    const down = stubFetch(() => {
      throw new TypeError('fetch failed');
    });
    await expect(makeModel(down).scoreBatch(batchOf())).rejects.toThrow(
      ScoringModelError,
    );
  });

  it('turns invalid model output into verdict unknown for those places only', async () => {
    const req = request([
      placeInput(),
      placeInput({ placeId: 'ChIJ-2', name: 'Bad Output Co' }),
    ]);
    const batch = batchOf(req);
    const answer = {
      results: [
        {
          ref: 'p1',
          reasons: [{ fact: 'site.bookingTools', text: 'No online booking.' }],
          signals: [
            { id: 'booking', answer: 'yes', fact: 'site.bookingTools' },
          ],
          verdict: 'fit',
          score: 85,
        },
        { ref: 'p2', verdict: 'fit', score: 'high' }, // invalid
      ],
    };
    const fetchStub = stubFetch(() => Response.json(geminiReply(answer)));
    const { output } = await makeModel(fetchStub).scoreBatch(batch);
    const scores = normalizeModelOutput(output, batch);

    expect(scores.map((s) => [s.placeId, s.verdict, s.score])).toEqual([
      ['ChIJ-plumber-1', 'fit', 85],
      ['ChIJ-2', 'unknown', null],
    ]);
  });
});

describe('parseGeminiResponse', () => {
  it('gives output null for a blocked prompt (no candidates)', () => {
    const r = parseGeminiResponse({
      promptFeedback: { blockReason: 'SAFETY' },
      usageMetadata: { promptTokenCount: 900 },
    });
    expect(r).toEqual({
      output: null,
      usage: { inputTokens: 900, outputTokens: 0 },
    });
  });

  it('gives output null for truncated JSON (MAX_TOKENS)', () => {
    const r = parseGeminiResponse(geminiReply('{"results":[{"ref":"p1","rea'));
    expect(r.output).toBeNull();
  });

  it('parses JSON wrapped in a code fence', () => {
    const r = parseGeminiResponse(geminiReply('```json\n{"results":[]}\n```'));
    expect(r.output).toEqual({ results: [] });
  });

  it('survives a reply with no usage metadata', () => {
    const r = parseGeminiResponse({});
    expect(r).toEqual({
      output: null,
      usage: { inputTokens: 0, outputTokens: 0 },
    });
  });
});
