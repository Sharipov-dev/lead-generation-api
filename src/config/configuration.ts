import { validateEnv } from './env.schema.js';

const configuration = () => {
  const env = validateEnv(process.env);

  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    database: {
      url: env.DATABASE_URL,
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
