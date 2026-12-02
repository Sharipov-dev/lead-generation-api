import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { AppConfig } from './config/configuration.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  configureApp(app);
  app.enableShutdownHooks();
  // no CORS: only the main API calls this service, never a browser

  const port = config.get('port', { infer: true });
  await app.listen(port);
  new Logger('Bootstrap').log(`Scoring service: http://localhost:${port}`);
}
await bootstrap();
