import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';

/** Global pipes/filters. Shared by main.ts and e2e tests so they behave the same. */
export function configureApp(app: INestApplication): void {
  // validates every @Body/@Query/@Param that declares `{ schema }` (Zod)
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalFilters(new PrismaExceptionFilter());
}

/** Swagger UI at /docs, OpenAPI JSON at /docs-json. */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Lead Generation API')
    .setDescription(
      'All endpoints require a Firebase ID token: click **Authorize** and paste the token ' +
        '(frontend: `await auth.currentUser.getIdToken()`, CLI: `npm run token`).',
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'Firebase ID token',
    })
    .build();

  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
