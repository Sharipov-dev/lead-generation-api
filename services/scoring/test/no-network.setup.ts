// Safety net: no test may call a real API (Gemini costs money).
// Tests that exercise HTTP clients pass their own stubbed fetch.
globalThis.fetch = (() => {
  throw new Error('Network is disabled in tests: pass a stubbed fetch');
}) as typeof fetch;
