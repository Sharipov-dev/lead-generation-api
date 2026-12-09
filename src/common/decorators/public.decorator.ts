import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';

export const IS_PUBLIC_KEY = 'isPublic';
/** OpenAPI marker read by applyCommonDocs(): no bearer auth / 401 for this route. */
export const OPENAPI_PUBLIC_EXTENSION = 'x-public';

/** Disables the global FirebaseAuthGuard for a route/controller. */
export const Public = () =>
  applyDecorators(
    SetMetadata(IS_PUBLIC_KEY, true),
    ApiExtension(OPENAPI_PUBLIC_EXTENSION, true),
  );
