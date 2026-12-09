import { validateEnv } from './env.schema.js';

const configuration = () => {
  const env = validateEnv(process.env);

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    database: {
      url: env.DATABASE_URL,
    },
    redis: {
      url: env.REDIS_URL,
    },
    places: {
      apiKey: env.GOOGLE_PLACES_API_KEY ?? null,
      paidEnabled: env.PLACES_PAID_ENABLED,
      maxUsdPerRun: env.PLACES_MAX_USD_PER_RUN,
      requestsPerMinute: env.PLACES_REQUESTS_PER_MINUTE,
      dailyRequestCap: env.PLACES_DAILY_REQUEST_CAP,
      monthlyPaidCap: env.PLACES_MONTHLY_PAID_CAP,
    },
    scoring: {
      url: env.SCORING_SERVICE_URL ?? null,
      secret: env.SCORING_SERVICE_SECRET ?? null,
    },
    firebase: {
      projectId: env.FIREBASE_PROJECT_ID,
      serviceAccount:
        env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY
          ? {
              clientEmail: env.FIREBASE_CLIENT_EMAIL,
              // in .env the key is stored on one line with literal \n
              privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            }
          : null,
    },
  };
};

export default configuration;
export type AppConfig = ReturnType<typeof configuration>;
