import { validateEnv } from '../env.schema.js';

const SECRET = 'a'.repeat(32);

describe('validateEnv', () => {
  it('defaults to port 3100 and the fake model', () => {
    expect(validateEnv({ SCORING_SERVICE_SECRET: SECRET })).toMatchObject({
      PORT: 3100,
      SCORING_MODEL: 'fake',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      SCORING_BATCH_SIZE: 10,
    });
  });

  it('refuses a secret under 32 bytes (and keeps a valid one unchanged)', () => {
    expect(() =>
      validateEnv({ SCORING_SERVICE_SECRET: 'a'.repeat(31) }),
    ).toThrow(/32 bytes/);
    expect(() => validateEnv({})).toThrow(/SCORING_SERVICE_SECRET/);
    expect(
      validateEnv({ SCORING_SERVICE_SECRET: SECRET }).SCORING_SERVICE_SECRET,
    ).toBe(SECRET);
  });

  it('requires GEMINI_API_KEY only with SCORING_MODEL=gemini', () => {
    expect(() =>
      validateEnv({ SCORING_SERVICE_SECRET: SECRET, SCORING_MODEL: 'gemini' }),
    ).toThrow(/GEMINI_API_KEY/);
    expect(() =>
      validateEnv({
        SCORING_SERVICE_SECRET: SECRET,
        SCORING_MODEL: 'gemini',
        GEMINI_API_KEY: '',
      }),
    ).toThrow(/GEMINI_API_KEY/);
    expect(
      validateEnv({
        SCORING_SERVICE_SECRET: SECRET,
        SCORING_MODEL: 'gemini',
        GEMINI_API_KEY: 'k',
      }).GEMINI_API_KEY,
    ).toBe('k');
  });
});
