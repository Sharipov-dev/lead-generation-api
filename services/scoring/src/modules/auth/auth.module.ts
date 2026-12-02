import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { AppConfig } from '../../config/configuration.js';
import { ServiceTokenGuard } from './guards/service-token.guard.js';

/**
 * Registers ServiceTokenGuard globally. Use @Public() to open a route.
 * useExisting lets tests replace the guard via overrideProvider(ServiceTokenGuard).
 * This service only verifies tokens; it never signs them.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        // the secret exactly as configured (validated ≥ 32 bytes at startup)
        secret: config.get('serviceToken.secret', { infer: true }),
      }),
    }),
  ],
  providers: [
    ServiceTokenGuard,
    { provide: APP_GUARD, useExisting: ServiceTokenGuard },
  ],
})
export class AuthModule {}
