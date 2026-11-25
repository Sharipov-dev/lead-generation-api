import { validateEnv } from './env.schema.js';

const configuration = () => {
  const env = validateEnv(process.env);

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    database: {
      url: env.DATABASE_URL,
    },
    supabase: {
      url: env.SUPABASE_URL,
      jwksUrl: new URL(
        '/auth/v1/.well-known/jwks.json',
        env.SUPABASE_URL,
      ).toString(),
      issuer: new URL('/auth/v1', env.SUPABASE_URL).toString(),
    },
  };
};

export default configuration;
export type AppConfig = ReturnType<typeof configuration>;
