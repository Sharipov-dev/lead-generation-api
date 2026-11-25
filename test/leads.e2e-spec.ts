import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaExceptionFilter } from '../src/common/filters/prisma-exception.filter.js';
import type { AuthUser } from '../src/common/types/auth-user.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { SupabaseAuthGuard } from '../src/modules/auth/guards/supabase-auth.guard.js';
import { LeadsRepository } from '../src/modules/leads/repositories/leads.repository.js';
import { UsersRepository } from '../src/modules/users/repositories/users.repository.js';

/**
 * E2E без реальной БД и Supabase: Prisma и репозитории подменены,
 * guard пропускает запросы с заголовком x-test-user.
 */
describe('Leads (e2e)', () => {
  let app: INestApplication<App>;
  const owner: AuthUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'owner@example.com',
    role: 'authenticated',
  };

  const leadsRepo = {
    create: vi.fn(async (data: Record<string, unknown>) => ({
      id: 'lead-1',
      ...data,
    })),
    findOwned: vi.fn(async () => null),
  };
  const usersRepo = {
    findById: vi.fn(async () => ({ id: owner.id, email: owner.email })),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(LeadsRepository)
      .useValue(leadsRepo)
      .overrideProvider(UsersRepository)
      .useValue(usersRepo)
      .overrideProvider(SupabaseAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          if (req.headers['x-test-user'] !== 'owner')
            throw new UnauthorizedException();
          req.user = owner;
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects unauthenticated requests', () =>
    request(app.getHttpServer()).get('/leads').expect(401));

  it('POST /leads creates a lead owned by the current user', async () => {
    const res = await request(app.getHttpServer())
      .post('/leads')
      .set('x-test-user', 'owner')
      .send({ name: 'Acme', email: 'CEO@Acme.io' })
      .expect(201);

    expect(res.body).toMatchObject({
      name: 'Acme',
      email: 'ceo@acme.io',
      ownerId: owner.id,
    });
  });

  it('POST /leads validates the body', () =>
    request(app.getHttpServer())
      .post('/leads')
      .set('x-test-user', 'owner')
      .send({ email: 'not-an-email' })
      .expect(400));

  it('GET /leads/:id returns 404 for a foreign/missing lead', () =>
    request(app.getHttpServer())
      .get('/leads/22222222-2222-4222-8222-222222222222')
      .set('x-test-user', 'owner')
      .expect(404));
});
