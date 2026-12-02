import { createHmac } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import {
  SCORE_MAX_PLACES,
  SITE_TEXT_MAX_CHARS,
  scoreResponseSchema,
} from '../src/modules/scoring/dto/scoring.contract.js';
import {
  placeInput,
  requestInput,
} from '../src/modules/scoring/__tests__/fixtures.js';

/**
 * Whole app with the real guard and the fake model (vitest.config.e2e.ts sets
 * SCORING_MODEL=fake and the secret). No network: fetch throws in tests.
 */
describe('Scoring service (e2e)', () => {
  let app: NestExpressApplication;
  const secret = process.env.SCORING_SERVICE_SECRET!;

  function token(claims: Record<string, unknown> = {}) {
    const iat = Math.floor(Date.now() / 1000);
    const enc = (v: object) =>
      Buffer.from(JSON.stringify(v)).toString('base64url');
    const input = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({
      iss: 'lead-api',
      aud: 'lead-scoring',
      iat,
      exp: iat + 60,
      ...claims,
    })}`;
    return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
  }

  const score = (body: unknown, bearer: string | null = token()) => {
    const req = request(app.getHttpServer()).post('/score');
    if (bearer) req.set('authorization', `Bearer ${bearer}`);
    return req.send(body as object);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /health is public', () =>
    request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }));

  describe('auth', () => {
    it('401 without a token', async () => {
      const res = await score(requestInput(), null).expect(401);
      expect(res.body).toEqual({
        statusCode: 401,
        message: 'Missing bearer token',
        error: 'Unauthorized',
      });
    });

    it('401 with a token for another audience', async () => {
      const res = await score(
        requestInput(),
        token({ aud: 'lead-api' }),
      ).expect(401);
      expect(res.body.message).toBe('Invalid service token');
    });

    it('401 before validation: a bad body without a token is not a 400', () =>
      score({ nope: true }, null).expect(401));
  });

  describe('validation', () => {
    it.each([
      ['an empty body', {}],
      ['no places', requestInput([])],
      [
        'more than 50 places',
        requestInput(
          Array.from({ length: SCORE_MAX_PLACES + 1 }, (_, i) =>
            placeInput({ placeId: `p-${i}` }),
          ),
        ),
      ],
      ['duplicate placeIds', requestInput([placeInput(), placeInput()])],
      ['a rating above 5', requestInput([placeInput({ rating: 7 })])],
      [
        'siteText over the cap',
        requestInput([
          placeInput({ siteText: 'x'.repeat(SITE_TEXT_MAX_CHARS + 1) }),
        ]),
      ],
      [
        'an unknown signal weight',
        {
          ...requestInput(),
          profile: { ...requestInput().profile, signals: { booking: 'maybe' } },
        },
      ],
      [
        'a profile without services',
        {
          ...requestInput(),
          profile: { ...requestInput().profile, services: [] },
        },
      ],
    ])('400 for %s', async (_, body) => {
      await score(body).expect(400);
    });
  });

  describe('POST /score', () => {
    it('200 with one score per place, in request order, matching the contract', async () => {
      const places = [
        placeInput(),
        placeInput({
          placeId: 'no-site',
          name: 'No Site Inc',
          website: null,
          domain: null,
          site: null,
          siteText: null,
        }),
        placeInput({
          placeId: 'thin',
          name: 'Thin Data',
          rating: null,
          userRatingCount: null,
          site: null,
          siteText: null,
        }),
      ];
      const res = await score(requestInput(places)).expect(200);

      expect(scoreResponseSchema.safeParse(res.body).success).toBe(true);
      expect(res.body.model).toBe('fake');
      expect(
        res.body.scores.map((s: { placeId: string }) => s.placeId),
      ).toEqual(['ChIJ-plumber-1', 'no-site', 'thin']);
      expect(res.body.scores[0]).toMatchObject({
        verdict: 'fit',
        signals: { booking: 'yes', site: 'no' },
      });
      expect(res.body.scores[1].signals).toEqual({
        booking: 'unknown',
        site: 'yes',
      });
      expect(res.body.scores[2]).toEqual({
        placeId: 'thin',
        score: null,
        verdict: 'unknown',
        reasons: [],
        signals: { booking: 'unknown', site: 'unknown' },
      });
      expect(res.body.usage.inputTokens).toBeGreaterThan(0);
    });

    it('accepts the maximum request (50 places with full site text)', async () => {
      const places = Array.from({ length: SCORE_MAX_PLACES }, (_, i) =>
        placeInput({
          placeId: `place-${i}`,
          siteText: 'y'.repeat(SITE_TEXT_MAX_CHARS),
        }),
      );
      const res = await score(requestInput(places)).expect(200);
      expect(res.body.scores).toHaveLength(SCORE_MAX_PLACES);
    });
  });
});
