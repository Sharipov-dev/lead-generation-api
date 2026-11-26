# lead-generation

API для лидогенерации: NestJS 12 · Prisma 7 · Postgres · Firebase Auth (только вход) · Zod · Swagger · Vitest.

## Быстрый старт

```bash
cp .env.example .env        # локальные значения уже подходят; FIREBASE_WEB_API_KEY — для npm run token
npm install                 # postinstall сгенерирует Prisma Client в src/generated/prisma
npm run db:up               # Postgres в Docker на localhost:5433
npm run db:deploy           # применить миграции (или db:migrate в dev)
npm run start:dev           # API: http://localhost:3000, Swagger: http://localhost:3000/docs
```

## Как клиент обращается к API

1. Фронт логинит пользователя через Firebase Auth (Google или email/пароль), проект `lead-generation-app-c448a`.
2. Перед каждым запросом берёт свежий ID token: `await auth.currentUser.getIdToken()`.
3. Шлёт его в заголовке `Authorization: Bearer <idToken>`.
4. Сервер (`FirebaseAuthGuard`) проверяет подпись Google, `aud`/`iss` = наш проект и срок жизни, затем берёт `uid` из токена.
5. По `uid` находит нашего пользователя (`users.firebase_uid`), при первом входе создаёт его. Дальше работает только с нашим `users.id` (UUID).
6. Все данные пользователя (профиль, лиды) хранятся в нашем Postgres и ссылаются на `users.id`. Firebase используется только для входа.

## Swagger

`http://localhost:3000/docs` (не включается при `NODE_ENV=production`). Нажмите **Authorize** и вставьте ID token.

Токен для тестов из терминала (email/пароль, нужен `FIREBASE_WEB_API_KEY` в `.env`):

```bash
npm run token -- you@example.com password            # вход
npm run token -- you@example.com password --signup   # создать пользователя и войти
```

Для Google-аккаунтов токен берётся с фронта.

## Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run start:dev` | dev-сервер с watch |
| `npm run build` | `prisma generate` + сборка в `dist/` |
| `npm test` / `npm run test:e2e` | unit / e2e тесты (Vitest) |
| `npm run lint` | oxlint |
| `npm run db:up` / `db:down` | поднять / остановить Postgres в Docker |
| `npm run db:migrate` | `prisma migrate dev` — новая миграция |
| `npm run db:deploy` | `prisma migrate deploy` |
| `npm run db:studio` | Prisma Studio — просмотр таблиц |
| `npm run token` | получить Firebase ID token для Swagger/curl |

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
    users/                  профиль пользователя (id — наш UUID, firebase_uid — связь с Firebase)
    leads/                  CRUD лидов + статистика (raw SQL)
    search-profile/         ответы онбординга (что продаёт, кто клиенты, где, сигналы, размер, каналы) + skip list
test/                       e2e
```

Модуль: `controllers → use-cases → repositories`, общая логика — `services/`, DTO — zod-схемы (`@Body({ schema })` + глобальный `StandardSchemaValidationPipe`; эти же схемы генерируют Swagger).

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
| GET | `/search-profile` | ответы онбординга (404, если не начат) |
| PATCH | `/search-profile` | сохранить шаг: `{ step: 1..7, data }`, двигает `currentStep` |
| POST | `/search-profile/complete` | завершить онбординг (после шагов 1–6) |
| DELETE | `/search-profile` | сбросить онбординг вместе со skip list |
| GET | `/search-profile/exclusions` | skip list |
| POST | `/search-profile/exclusions` | добавить `{ source, items: [{ name \| domain \| mapsUrl }] }` |
| POST | `/search-profile/exclusions/import` | импорт `{ source, text }`: по одному бизнесу в строке / CSV |
| DELETE | `/search-profile/exclusions/:id` | удалить из skip list |

### Поля онбординга (`search_profiles`)

| Шаг | Поля |
| --- | --- |
| 1. Что продаёте | `website`, `filledFromSite`, `services[]`, `otherService`, `offer`, `price` |
| 2. Идеальные клиенты | `industries[]`, `pastClients[]` (до 3), `avoid[]` |
| 3. Где искать | `anywhere`, `areas[]` (`{ city, region, radiusKm }`), `languages[]`, `languageOther` |
| 4. Сигналы | `signals` (`{ site: 'must' \| 'nice' \| 'ignore', ... }`) |
| 5. Размер | `sizes[]` (solo/small/medium), `noChains` |
| 6. Каналы | `channels[]` (email/phone/dm) |
| 7. Skip list | `skipListFile` + таблица `exclusions` |

Каждый шаг присылает все поля своего экрана: необязательное поле, которое не прислали, очищается.
