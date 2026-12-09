import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url(),
    DIRECT_URL: z.url().optional(),

    // Firebase Auth
    FIREBASE_PROJECT_ID: z.string().min(1),
    // Service account is optional. Without it ID tokens are still verified
    // (against Google's public keys), but there is no revocation check or Admin API.
    FIREBASE_CLIENT_EMAIL: z.email().optional(),
    FIREBASE_PRIVATE_KEY: z.string().min(1).optional(),

    // Google Places API (New) — server key restricted to places.googleapis.com
    GOOGLE_PLACES_API_KEY: z.string().min(1).optional(),
    // Paid Places calls (Enterprise fields) are off unless explicitly enabled.
    // IDs-only sweeps are free and always allowed.
    PLACES_PAID_ENABLED: z.stringbool().default(false),
    // Spend cap per search run, USD at list prices (before Google's free usage)
    PLACES_MAX_USD_PER_RUN: z.coerce.number().nonnegative().default(1),
    // Google allows 600 Text Search requests per minute per project; stay below it
    PLACES_REQUESTS_PER_MINUTE: z.coerce.number().int().positive().default(500),
    // Our own daily cap on all Places requests (the Cloud quota is the hard one)
    PLACES_DAILY_REQUEST_CAP: z.coerce.number().int().positive().default(2500),
    // paid requests per month and SKU, all users together; Google gives 1000 free per SKU,
    // so the default stays under it and paid search costs nothing
    PLACES_MONTHLY_PAID_CAP: z.coerce.number().int().nonnegative().default(900),

    // Redis: search-run queue, Places rate limit
    REDIS_URL: z.url().default('redis://localhost:6380'),

    // AI scoring microservice (services/scoring). Unset = search runs without AI scoring.
    SCORING_SERVICE_URL: z.url().optional(),
    // Shared HS256 secret for the service token; at least 32 bytes
    SCORING_SERVICE_SECRET: z.string().min(32).optional(),
  })
  .refine((env) => !env.SCORING_SERVICE_URL || !!env.SCORING_SERVICE_SECRET, {
    message:
      'SCORING_SERVICE_SECRET is required when SCORING_SERVICE_URL is set',
    path: ['SCORING_SERVICE_SECRET'],
  })
  .refine((env) => !!env.FIREBASE_CLIENT_EMAIL === !!env.FIREBASE_PRIVATE_KEY, {
    message:
      'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be set together',
    path: ['FIREBASE_PRIVATE_KEY'],
  });

type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
