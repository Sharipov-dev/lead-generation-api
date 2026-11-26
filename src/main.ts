import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp, setupSwagger } from './app.setup.js';
import type { AppConfig } from './config/configuration.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  configureApp(app);
  app.enableShutdownHooks();
  app.enableCors();

  const isProd = config.get('nodeEnv', { infer: true }) === 'production';
  if (!isProd) setupSwagger(app);

  const port = config.get('port', { infer: true });
  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`API: http://localhost:${port}`);
  if (!isProd) logger.log(`Swagger: http://localhost:${port}/docs`);
}
await bootstrap();
