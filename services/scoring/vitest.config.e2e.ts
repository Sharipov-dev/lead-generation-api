import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    setupFiles: ['./test/no-network.setup.ts'],
    // explicit env (the local .env is ignored in tests): fake model, test secret
    env: {
      NODE_ENV: 'test',
      SCORING_SERVICE_SECRET: 'test-secret-test-secret-test-secret-0123',
      SCORING_MODEL: 'fake',
    },
  },
});
