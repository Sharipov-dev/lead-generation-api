import { createHmac } from 'node:crypto';
import type {
  ScoreRequestInput,
  ScoreResponse,
} from '../../dto/scoring.contract.js';
import { loadScoringConfig, type ScoringConfig } from '../../scoring.config.js';
import { ScoringClient } from '../scoring.client.js';
import { signServiceToken } from '../service-token.js';

const SECRET = 'client-test-secret-client-test-secret-01';
const URL_BASE = 'http://scoring.internal:3100';

const input: ScoreRequestInput = {
  profile: { services: ['web'], signals: { booking: 'must' } },
  places: [{ placeId: 'ChIJ-1', name: 'Ace Plumbing', rating: 4.6 }],
};

const reply: ScoreResponse = {
  model: 'fake',
  scores: [
    {
      placeId: 'ChIJ-1',
      score: 80,
      verdict: 'fit',
      reasons: ['Google rating is 4.6.'],
      signals: { booking: 'unknown' },
    },
  ],
  usage: { inputTokens: 300, outputTokens: 40 },
};

function client(overrides: Partial<ScoringConfig> = {}) {
  return new ScoringClient({
    url: URL_BASE,
    secret: SECRET,
    timeoutMs: 1000,
    retryDelayMs: 0,
    ...overrides,
  });
}

let fetchStub: ReturnType<typeof vi.fn<typeof fetch>>;
const respondWith = (...responses: (Response | Error)[]) => {
  for (const r of responses)
    fetchStub.mockImplementationOnce(async () => {
      if (r instanceof Error) throw r;
      return r;
    });
};

/** The i-th fetch call (the client always passes a URL object and init). */
const call = (i = 0) => {
  const [url, init] = fetchStub.mock.calls[i] as [URL, RequestInit];
  return {
    url: url.href,
    init,
    headers: init.headers as Record<string, string>,
    body: JSON.parse(init.body as string),
  };
};

beforeEach(() => {
  fetchStub = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ScoringClient', () => {
  it('is disabled and returns null without a URL, without calling anything', async () => {
    const c = client({ url: null, secret: null });
    expect(c.isEnabled()).toBe(false);
    await expect(c.score(input)).resolves.toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('POSTs to /score with a signed service token and returns the scores', async () => {
    respondWith(Response.json(reply));
    const c = client();

    expect(c.isEnabled()).toBe(true);
    await expect(c.score(input)).resolves.toEqual(reply);

    const { url, init, headers, body } = call();
    expect(url).toBe(`${URL_BASE}/score`);
    expect(init.method).toBe('POST');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    // defaults applied before sending
    expect(body.profile.industries).toEqual([]);

    const [h, p, s] = headers.authorization.replace('Bearer ', '').split('.');
    expect(
      createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url'),
    ).toBe(s);
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
    expect(claims).toMatchObject({ iss: 'lead-api', aud: 'lead-scoring' });
    expect(claims.exp - claims.iat).toBe(60);
  });

  it('keeps a base path in the URL', async () => {
    respondWith(Response.json(reply));
    await client({ url: 'http://gw.internal/scoring' }).score(input);
    expect(call().url).toBe('http://gw.internal/scoring/score');
  });

  it('retries once on 5xx with a fresh request', async () => {
    respondWith(new Response('busy', { status: 503 }), Response.json(reply));
    await expect(client().score(input)).resolves.toEqual(reply);
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('retries once on a connection error', async () => {
    respondWith(new TypeError('fetch failed'), Response.json(reply));
    await expect(client().score(input)).resolves.toEqual(reply);
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('returns null after two 5xx', async () => {
    respondWith(
      new Response('', { status: 502 }),
      new Response('', { status: 502 }),
    );
    await expect(client().score(input)).resolves.toBeNull();
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it.each([401, 400])(
    'does not retry on %i and returns null',
    async (status) => {
      respondWith(new Response('', { status }));
      await expect(client().score(input)).resolves.toBeNull();
      expect(fetchStub).toHaveBeenCalledTimes(1);
    },
  );

  it('does not retry on a timeout', async () => {
    respondWith(new DOMException('The operation timed out.', 'TimeoutError'));
    await expect(client().score(input)).resolves.toBeNull();
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('returns null when the reply breaks the contract', async () => {
    respondWith(
      Response.json({
        ...reply,
        scores: [{ placeId: 'ChIJ-1', verdict: 'great' }],
      }),
    );
    await expect(client().score(input)).resolves.toBeNull();
  });

  it('returns null when the reply has a different number of scores', async () => {
    respondWith(Response.json({ ...reply, scores: [] }));
    await expect(client().score(input)).resolves.toBeNull();
  });

  it('throws on input that breaks the contract (caller bug)', async () => {
    await expect(client().score({ ...input, places: [] })).rejects.toThrow();
    expect(fetchStub).not.toHaveBeenCalled();
  });
});

describe('signServiceToken', () => {
  it('signs HS256 with iss/aud, a 60 s lifetime and a unique jti', () => {
    const now = Date.UTC(2026, 11, 2, 12, 0, 0);
    const a = signServiceToken(SECRET, now);
    const b = signServiceToken(SECRET, now);
    const [h, p] = a.split('.');

    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({
      alg: 'HS256',
      typ: 'JWT',
    });
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
    expect(claims).toMatchObject({
      iss: 'lead-api',
      aud: 'lead-scoring',
      iat: now / 1000,
      exp: now / 1000 + 60,
    });
    expect(a).not.toBe(b);
  });
});

describe('loadScoringConfig', () => {
  it('disables scoring without a URL (blank counts as unset)', () => {
    expect(loadScoringConfig({}).url).toBeNull();
    expect(loadScoringConfig({ url: '  ', secret: SECRET }).url).toBeNull();
  });

  it('requires a ≥ 32-byte secret when the URL is set', () => {
    expect(() => loadScoringConfig({ url: URL_BASE })).toThrow(/32 bytes/);
    expect(() => loadScoringConfig({ url: URL_BASE, secret: 'short' })).toThrow(
      /32 bytes/,
    );
    expect(loadScoringConfig({ url: URL_BASE, secret: SECRET })).toMatchObject({
      url: URL_BASE,
      secret: SECRET,
    });
  });

  it('rejects a URL that is not http(s)', () => {
    expect(() =>
      loadScoringConfig({ url: 'scoring:3100', secret: SECRET }),
    ).toThrow(/http/);
  });
});
