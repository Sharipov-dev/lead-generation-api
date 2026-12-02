import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    // fails any test that reaches the network through fetch (no real Gemini calls)
    setupFiles: ['./test/no-network.setup.ts'],
  },
});
