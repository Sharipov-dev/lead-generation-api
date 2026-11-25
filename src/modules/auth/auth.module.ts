import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  firebaseAuthProvider,
  FIREBASE_AUTH,
} from './firebase-admin.provider.js';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard.js';

/**
 * Регистрирует FirebaseAuthGuard глобально. Открыть роут — @Public().
 * useExisting — чтобы guard можно было подменить в тестах через overrideProvider(FirebaseAuthGuard).
 * FIREBASE_AUTH экспортируется для Admin API (custom claims, поиск пользователей и т.п.).
 */
@Module({
  providers: [
    firebaseAuthProvider,
    FirebaseAuthGuard,
    { provide: APP_GUARD, useExisting: FirebaseAuthGuard },
  ],
  exports: [FIREBASE_AUTH],
})
export class AuthModule {}
