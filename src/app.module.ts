import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  RedisModule,
  redisOptionsFromUrl,
} from './common/redis/redis.module.js';
import configuration, { type AppConfig } from './config/configuration.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { LeadsModule } from './modules/leads/leads.module.js';
import { SearchProfileModule } from './modules/search-profile/search-profile.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      // in tests the env is set explicitly (vitest env); skip the local .env
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    DatabaseModule,
    RedisModule,
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        connection: redisOptionsFromUrl(
          config.get('redis.url', { infer: true }),
        ),
      }),
    }),
    AuthModule,
    UsersModule,
    LeadsModule,
    SearchProfileModule,
    SearchModule,
  ],
})
export class AppModule {}
