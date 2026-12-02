import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * 50 places × 4000 chars of site text ≈ 250 KB of JSON: above Express's
 * default 100 KB limit, so the limit is raised (and kept bounded).
 */
export const BODY_LIMIT = '1mb';

/** Global pipes and parsers. Shared by main.ts and e2e tests so they behave the same. */
export function configureApp(app: NestExpressApplication): void {
  app.useBodyParser('json', { limit: BODY_LIMIT });
  // validates every @Body/@Query/@Param that declares `{ schema }` (Zod)
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
