/**
 * Service JWT the main API signs for every call (HS256, SCORING_SERVICE_SECRET).
 * The main API's ScoringClient (src/modules/scoring) uses the same values.
 */
export const SERVICE_TOKEN = {
  issuer: 'lead-api',
  audience: 'lead-scoring',
  /** `exp - iat` may not exceed this: tokens are short-lived by contract. */
  maxLifetimeSec: 300,
  /** clock skew allowed between the two services */
  clockToleranceSec: 5,
} as const;
