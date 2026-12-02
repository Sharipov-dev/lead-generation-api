import { createHmac, randomUUID } from 'node:crypto';

/** Must match services/scoring/src/modules/auth/service-token.constants.ts. */
export const SERVICE_TOKEN = {
  issuer: 'lead-api',
  audience: 'lead-scoring',
  /** the scoring service refuses lifetimes over 300 s */
  ttlSec: 60,
} as const;

const b64url = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * HS256 JWT for calls to the scoring service, signed with the raw secret
 * (no padding or hashing: the service verifies with the same bytes).
 * Plain node:crypto, so the main API needs no JWT library for this.
 */
export function signServiceToken(secret: string, nowMs = Date.now()): string {
  const iat = Math.floor(nowMs / 1000);
  const input = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    iss: SERVICE_TOKEN.issuer,
    aud: SERVICE_TOKEN.audience,
    iat,
    exp: iat + SERVICE_TOKEN.ttlSec,
    jti: randomUUID(),
  })}`;
  const signature = createHmac('sha256', secret)
    .update(input)
    .digest('base64url');
  return `${input}.${signature}`;
}
