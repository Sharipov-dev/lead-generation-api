---
id: TASK-16
title: 'Онбординг: убрать «вся Канада» (anywhere), только конкретная зона'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T07:35:00Z'
updated_date: '2026-12-02T08:47:00Z'
labels:
  - dev
dependencies: []
references:
  - docs/ROADMAP.md
  - docs/research/places-grid-experiment.md
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Решение владельца (2026-12-02, TASK-7): поиск по всей Канаде убираем. Обход страны сеткой до 5 км — это сотни тысяч ячеек, а пользователь всё равно работает в конкретных городах. Сейчас флаг есть во фронте (/Users/sharipov/projects/lead-generation, src/modules/searchProfile: StepArea, schema, types, onboardingDraft, describeProfile) и в бэкенде (поле `anywhere` в search_profiles, DTO шага области).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 В онбординге нельзя выбрать «вся Канада»; шаг области требует хотя бы одну конкретную зону
- [x] #2 Бэкенд не принимает `anywhere` (DTO и схема Prisma), миграция удаляет поле
- [x] #3 Профили, где `anywhere` был включён, получают понятный путь: пользователя просят выбрать зону
- [x] #4 Тесты бэкенда на шаг области обновлены
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Сделано: «Anywhere in Canada» убран из StepArea, шаг области требует хотя бы одну зону; бэкенд не принимает anywhere, миграция удаляет колонку (20261202074151_onboarding_area_popularity, не применена). Незаконченные профили без зоны открываются на шаге 3. Не сделано (AC3): профиль, уже завершённый с anywhere, всё равно попадает в дашборд — нужна правка редиректа, в том числе в src/app/api/auth/session/route.ts, где есть незакоммиченные правки владельца. Ещё бэкенд-эндпоинт завершения онбординга не проверяет, что зона выбрана.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Вся Канада убрана из онбординга во фронте и бэкенде. Профиль без зоны больше не считается завершённым: во фронте mapSearchProfile сбрасывает completedAt и возвращает на шаг 3 (route.ts владельца не тронут), completeOnboardingAction и бэкенд-эндпоинт завершения отвечают ошибкой без зоны, миграция возвращает такие профили в Postgres на шаг 3 до удаления колонки. Тесты 54/54, tsc и lint чистые в обоих репо.
<!-- SECTION:FINAL_SUMMARY:END -->
