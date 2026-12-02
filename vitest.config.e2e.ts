import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    exclude: ['**/node_modules/**', 'dist/**', 'services/**'],
    // dummy values so the Zod env validation passes; DB and Firebase are mocked
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      FIREBASE_PROJECT_ID: 'test-project',
    },
  },
});
