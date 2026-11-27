import { z } from 'zod';

export const envSchema = z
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
  })
  .refine((env) => !!env.FIREBASE_CLIENT_EMAIL === !!env.FIREBASE_PRIVATE_KEY, {
    message:
      'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be set together',
    path: ['FIREBASE_PRIVATE_KEY'],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
