import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { UsersModule } from '../users/users.module.js';
import {
  firebaseAuthProvider,
  FIREBASE_AUTH,
} from './firebase-admin.provider.js';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard.js';

/**
 * Registers FirebaseAuthGuard globally. Use @Public() to open a route.
 * useExisting lets tests replace the guard via overrideProvider(FirebaseAuthGuard).
 * FIREBASE_AUTH is exported for the Admin API (custom claims, user lookup, etc.).
 */
@Module({
  imports: [UsersModule], // ResolveAuthUserUseCase: firebase_uid → our user
  providers: [
    firebaseAuthProvider,
    FirebaseAuthGuard,
    { provide: APP_GUARD, useExisting: FirebaseAuthGuard },
  ],
  exports: [FIREBASE_AUTH],
})
export class AuthModule {}
