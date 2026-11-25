# lead-generation

API для лидогенерации: NestJS 12 · Prisma 7 · Supabase Postgres · Firebase Auth · Zod · Vitest.

## Быстрый старт

```bash
cp .env.example .env        # заполнить DATABASE_URL, DIRECT_URL, FIREBASE_PROJECT_ID
npm install                 # postinstall сгенерирует Prisma Client в src/generated/prisma
npm run db:deploy           # применить миграции (или db:migrate в dev)
npm run start:dev
```

## Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run start:dev` | dev-сервер с watch |
| `npm run build` | `prisma generate` + сборка в `dist/` |
| `npm test` / `npm run test:e2e` | unit / e2e тесты (Vitest) |
| `npm run lint` | oxlint |
| `npm run db:migrate` | `prisma migrate dev` — новая миграция |
| `npm run db:deploy` | `prisma migrate deploy` |
| `npm run db:studio` | Prisma Studio |

## Структура

```
prisma/                     schema.prisma, migrations/
prisma.config.ts            конфиг Prisma CLI (v7)
src/
  config/                   zod-валидация .env + типизированный конфиг
  database/                 @Global DatabaseModule → PrismaService
  common/                   decorators, filters, guards, interceptors, pipes, types
  modules/
    auth/                   глобальный FirebaseAuthGuard (firebase-admin), @Public() для открытых роутов
    users/                  профиль пользователя (id = Firebase UID)
    leads/                  CRUD лидов + статистика (raw SQL)
test/                       e2e
```

Модуль: `controllers → use-cases → repositories`, общая логика — `services/`, DTO — zod-схемы.

## API

Все роуты требуют `Authorization: Bearer <Firebase ID token>` (на клиенте — `await user.getIdToken()`).

Сервисный аккаунт Firebase (`FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`) необязателен: без него токены проверяются по публичным ключам Google, с ним — дополнительно проверяется отзыв токена (`revokeRefreshTokens`) и доступен Admin API через `@Inject(FIREBASE_AUTH)`.

| Метод | Путь | |
| --- | --- | --- |
| GET | `/users/me` | профиль (создаётся при первом запросе) |
| PATCH | `/users/me` | обновить профиль |
| POST | `/leads` | создать лид |
| GET | `/leads?status=&search=&page=&limit=` | список с пагинацией |
| GET | `/leads/stats` | количество по статусам |
| GET | `/leads/:id` | лид |
| PATCH | `/leads/:id` | обновить |
| DELETE | `/leads/:id` | удалить |
