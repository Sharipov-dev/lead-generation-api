import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import { applyApiDocs } from './common/swagger/api-docs.js';
import { applyCommonDocs, BEARER } from './common/swagger/common-docs.js';
import { leadsDocs } from './modules/leads/controllers/leads.docs.js';
import { exclusionsDocs } from './modules/search-profile/controllers/exclusions.docs.js';
import { searchProfileDocs } from './modules/search-profile/controllers/search-profile.docs.js';
import { searchRunsDocs } from './modules/search/controllers/search-runs.docs.js';
import { usersDocs } from './modules/users/controllers/users.docs.js';

/** Global pipes/filters. Shared by main.ts and e2e tests so they behave the same. */
export function configureApp(app: INestApplication): void {
  // validates every @Body/@Query/@Param that declares `{ schema }` (Zod)
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalFilters(new PrismaExceptionFilter());
}

/** Swagger UI at /docs, OpenAPI JSON at /docs-json. */
export function setupSwagger(app: INestApplication): void {
  // route docs live in `*.docs.ts` next to each controller — register new ones here
  applyApiDocs([
    usersDocs,
    leadsDocs,
    searchProfileDocs,
    exclusionsDocs,
    searchRunsDocs,
  ]);

  const config = new DocumentBuilder()
    .setTitle('Lead Generation API')
    .setDescription(
      'All endpoints require a Firebase ID token: click **Authorize** and paste the token ' +
        '(frontend: `await auth.currentUser.getIdToken()`, CLI: `npm run token`).',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'Firebase ID token' },
      BEARER,
    )
    .build();

  SwaggerModule.setup('docs', app, () =>
    applyCommonDocs(
      // tags come from the path (see applyCommonDocs), not from controller class names
      SwaggerModule.createDocument(app, config, { autoTagControllers: false }),
    ),
  );
}
