import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Disables the global ServiceTokenGuard for a route/controller. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
