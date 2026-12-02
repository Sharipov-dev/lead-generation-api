import { validateEnv } from './env.schema.js';

const configuration = () => {
  const env = validateEnv(process.env);

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    serviceToken: {
      secret: env.SCORING_SERVICE_SECRET,
    },
    scoring: {
      model: env.SCORING_MODEL,
      batchSize: env.SCORING_BATCH_SIZE,
    },
    gemini: {
      apiKey: env.GEMINI_API_KEY ?? null,
      model: env.GEMINI_MODEL,
      timeoutMs: env.GEMINI_TIMEOUT_MS,
    },
  };
};

export default configuration;
export type AppConfig = ReturnType<typeof configuration>;
