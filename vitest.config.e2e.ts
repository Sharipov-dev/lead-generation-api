import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // фиктивные значения, чтобы прошла zod-валидация .env; БД и Firebase замоканы
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      FIREBASE_PROJECT_ID: 'test-project',
    },
  },
});
