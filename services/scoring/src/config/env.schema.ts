import { z } from 'zod';

/** Empty strings from `.env` (`GEMINI_API_KEY=`) count as unset. */
const optionalString = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z.string().min(1).optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3100),

    // HS256 secret shared with the main API. Used exactly as given: never
    // padded or hashed, or tokens signed with the raw secret would not verify.
    SCORING_SERVICE_SECRET: z
      .string()
      .refine((s) => Buffer.byteLength(s, 'utf8') >= 32, {
        message: 'must be at least 32 bytes (openssl rand -base64 32)',
      }),

    // fake = deterministic, free (default). gemini = real calls, costs money.
    SCORING_MODEL: z.enum(['fake', 'gemini']).default('fake'),
    GEMINI_API_KEY: optionalString,
    GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
    GEMINI_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120_000)
      .default(30_000),
    // places per model call: fewer calls (shared instructions) vs. smaller, safer outputs
    SCORING_BATCH_SIZE: z.coerce.number().int().min(1).max(25).default(10),
  })
  .refine((env) => env.SCORING_MODEL !== 'gemini' || !!env.GEMINI_API_KEY, {
    message: 'GEMINI_API_KEY is required when SCORING_MODEL=gemini',
    path: ['GEMINI_API_KEY'],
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
