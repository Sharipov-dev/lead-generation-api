import type { OpenAPIObject } from '@nestjs/swagger';
import { OPENAPI_PUBLIC_EXTENSION } from '../decorators/public.decorator.js';

export const BEARER = 'bearer';
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

/**
 * Docs shared by every route, so `*.docs.ts` files only describe what is
 * specific to a route:
 * - tag = first path segment (`/search-profile/exclusions` → `search-profile`);
 * - bearer auth + 401, except routes marked `@Public()`;
 * - 400 when the route validates a body, query or path params.
 */
export function applyCommonDocs(document: OpenAPIObject): OpenAPIObject {
  for (const [path, item] of Object.entries(document.paths)) {
    const tag = path.split('/')[1];
    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (!op) continue;
      const ext = op as unknown as Record<string, unknown>;
      const isPublic = ext[OPENAPI_PUBLIC_EXTENSION] === true;
      delete ext[OPENAPI_PUBLIC_EXTENSION];

      if (!op.tags?.length && tag) op.tags = [tag];
      op.security = isPublic ? [] : [{ [BEARER]: [] }];
      if (!isPublic) {
        op.responses['401'] ??= {
          description: 'Missing or invalid Firebase ID token',
        };
      }
      if (op.requestBody || op.parameters?.length) {
        op.responses['400'] ??= { description: 'Validation failed' };
      }
    }
  }
  return document;
}
