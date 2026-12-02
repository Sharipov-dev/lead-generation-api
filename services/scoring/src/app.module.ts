import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthController } from './modules/health/health.controller.js';
import { ScoringModule } from './modules/scoring/scoring.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      // in tests the env is set explicitly (vitest env); skip the local .env
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    AuthModule,
    ScoringModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
