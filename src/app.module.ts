import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { LeadsModule } from './modules/leads/leads.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      // в тестах окружение задаётся явно (vitest env), локальный .env не читаем
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    LeadsModule,
  ],
})
export class AppModule {}
