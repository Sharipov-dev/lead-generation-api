import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI (migrate, studio, db push) ходит в БД напрямую, минуя pooler,
// поэтому здесь DIRECT_URL. Рантайм приложения использует DATABASE_URL.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? '',
  },
});
