import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard.js';

/**
 * Регистрирует SupabaseAuthGuard глобально. Открыть роут — @Public().
 * useExisting — чтобы guard можно было подменить в тестах через overrideProvider(SupabaseAuthGuard).
 */
@Module({
  providers: [
    SupabaseAuthGuard,
    { provide: APP_GUARD, useExisting: SupabaseAuthGuard },
  ],
})
export class AuthModule {}
