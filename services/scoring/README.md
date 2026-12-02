# lead-scoring

AI scoring of places (stage 4). A separate NestJS app that only the main API calls. It is not public: every route except `GET /health` needs a short-lived service JWT from the main API.

## Run

```bash
cd services/scoring
npm install
cp .env.example .env            # set SCORING_SERVICE_SECRET (openssl rand -base64 32)
npm run start:dev               # http://localhost:3100
```

`SCORING_MODEL=fake` (the default) is a deterministic stand-in: free, no network. `SCORING_MODEL=gemini` makes real, billed Gemini calls. Turn it on only with the owner's approval.

Try it:

```bash
TOKEN=$(node --env-file=.env scripts/sign-token.mjs)
curl -s localhost:3100/score -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"profile":{"services":["web"],"signals":{"booking":"must"}},"places":[{"placeId":"p","name":"Ace","rating":4.7}]}'
```

Tests (no network: `fetch` throws in tests, and Gemini is tested with a stub):

```bash
npm test             # unit (guard, env, output validation, Gemini parsing, batching, main-API compatibility)
npm run test:e2e     # whole app with supertest, real guard, fake model
npm run typecheck && npm run lint && npm run build
```

Docker (multi-stage, runs as `node`):

```bash
docker build -t lead-scoring services/scoring
docker run --rm -p 3100:3100 -e SCORING_SERVICE_SECRET=... lead-scoring
```

> npm 10.9 (bundled with Node 22) can fail `npm install` here with `Cannot read properties of null (reading 'edgesOut')`. `npx npm@11 install` works. `npm ci` (Docker) uses the lockfile and isn't affected.

## Auth

`Authorization: Bearer <JWT>`, HS256 with `SCORING_SERVICE_SECRET` (the same value in both services, at least 32 bytes, used as is). Required claims: `iss = "lead-api"`, `aud = "lead-scoring"`, `iat`, `exp`. `exp - iat` may not exceed 300 s, and 5 s of clock skew is allowed. Any failure answers `401 {"statusCode":401,"message":"Invalid service token","error":"Unauthorized"}`. The specific reason goes to the log only.

## Contract

`src/modules/scoring/dto/scoring.contract.ts` (Zod). The main API keeps a byte-identical copy in `src/modules/scoring/dto/`. A test fails when the two differ.

`POST /score` → `200`

```jsonc
{
  "profile": {
    "services": ["web"],                  // 1-20
    "offer": "Websites with booking",     // optional
    "price": "2k_5k",                     // optional
    "industries": ["plumbing"],
    "signals": { "booking": "must", "site": "nice", "rating": "ignore" },
    "languages": ["English"],
    "notes": null                         // optional free text
  },
  "places": [{                            // 1-50, unique placeId
    "placeId": "ChIJ…", "name": "Ace Plumbing",
    "primaryType": "plumber", "types": ["plumber"],
    "rating": 4.6, "userRatingCount": 120,
    "website": "https://…", "domain": "ace.example",
    "site": {                             // null = no site or not analysed
      "status": "ok",                     // ok | thin | unreachable | blocked | disallowed
      "emailsCount": 1, "bookingTools": [], "adPixels": ["google_ads"], "socials": ["facebook"],
      "hasVideo": false, "mobileReady": true, "footerYear": 2019, "platform": "wordpress"
    },
    "siteText": "…"                       // ≤ 4000 chars, optional
  }]
}
```

```jsonc
{
  "model": "gemini-3.5-flash",            // or "fake"
  "scores": [{                            // same order as places
    "placeId": "ChIJ…",
    "score": 82,                          // 0-100, null exactly when verdict = unknown
    "verdict": "fit",                     // fit | maybe | no_fit | unknown
    "reasons": ["No online booking on the site."],   // ≤ 3, each backed by a given fact
    "signals": { "booking": "yes", "site": "no" }    // one per must/nice signal: yes | no | unknown
  }],
  "usage": { "inputTokens": 1200, "outputTokens": 200 }
}
```

Errors: `400` (invalid body), `401` (token), `502` (the model call failed; nothing partial is returned).

## How scoring works

- Places are sent in batches of `SCORING_BATCH_SIZE` (10) per model call, up to 3 calls at a time. Each place gets a short ref (`p1`…), so long Google ids never reach the model.
- The model sees only the facts that were given. `website: null` means "no website listed"; any other missing fact is left out.
- The model must cite a fact key for every reason and for every yes/no signal answer. The service then checks every answer:
  - a reason that cites a fact not given for that place is dropped;
  - a yes/no answer without such a fact becomes `unknown`;
  - a verdict with no supported reason left becomes `unknown`;
  - output that is malformed or missing for a place makes that place `unknown`.
- `siteText` is marked as data, not instructions, in the prompt (prompt injection from websites).

## Layout

```
src/
  main.ts, app.module.ts, app.setup.ts     body limit 1 MB, Zod validation pipe
  config/                                  env.schema.ts (Zod), configuration.ts
  common/decorators/public.decorator.ts
  modules/auth/                            ServiceTokenGuard (global), @nestjs/jwt
  modules/health/                          GET /health
  modules/scoring/
    controllers/  dto/scoring.contract.ts  use-cases/score-places.use-case.ts
    models/       ScoringModel interface, FakeScoringModel, GeminiScoringModel, provider
    services/     place-facts (what may be cited), scoring-prompt, model-output (validation)
```
