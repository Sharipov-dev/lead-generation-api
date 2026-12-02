// Prints a service JWT for manual calls (curl) to a local scoring service:
//   node --env-file=.env scripts/sign-token.mjs
//   curl -H "Authorization: Bearer $(node --env-file=.env scripts/sign-token.mjs)" ...
// Same claims as the main API's ScoringClient: iss lead-api, aud lead-scoring, 60 s.
import { createHmac, randomUUID } from 'node:crypto';

const secret = process.env.SCORING_SERVICE_SECRET;
if (!secret) {
  console.error('SCORING_SERVICE_SECRET is not set');
  process.exit(1);
}

const enc = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const iat = Math.floor(Date.now() / 1000);
const input = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({
  iss: 'lead-api',
  aud: 'lead-scoring',
  iat,
  exp: iat + 60,
  jti: randomUUID(),
})}`;
const sig = createHmac('sha256', secret).update(input).digest('base64url');
console.log(`${input}.${sig}`);
