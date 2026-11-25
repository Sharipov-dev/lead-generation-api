import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Отключает глобальный FirebaseAuthGuard для роута/контроллера. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
