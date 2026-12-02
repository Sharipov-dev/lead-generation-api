---
id: TASK-17
title: 'Онбординг: заменить вопрос о размере бизнеса на «популярность»'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T07:35:00Z'
updated_date: '2026-12-02T07:45:00Z'
labels:
  - dev
dependencies: []
references:
  - docs/ROADMAP.md
  - docs/research/places-sample.md
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Решение владельца (2026-12-02, TASK-8): в Places нет размера бизнеса, а число отзывов показывает популярность, а не штат. Медиана отзывов зависит от ниши (стоматологи 43, кровельщики 18), поэтому уровни считаются по перцентилю внутри ниши и города. Сейчас вопрос — шаг 5 «размер» (фронт: StepSize и схема; бэкенд: `sizes BusinessSize[]` в search_profiles).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 В онбординге вопрос о размере заменён на «популярность» с понятными пользователю уровнями (например, мало / средне / много отзывов)
- [x] #2 Бэкенд хранит выбранные уровни популярности вместо `sizes`; миграция переносит или сбрасывает старые значения
- [x] #3 Уровень места определяется по перцентилю числа отзывов среди мест той же ниши и города, а границы перцентилей записаны в одном месте
- [x] #4 Тесты бэкенда покрывают сохранение шага и расчёт уровня
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Вопрос о размере заменён на popularity (low/medium/high) во фронте и бэкенде. Бэкенд: enum PopularityLevel (popularity_level), поле popularity по умолчанию все три уровня, popularityLevel()/popularityCutoffs() в src/modules/search-profile/services/popularity-level.ts, перцентили 33/66 в одной константе. Фронт: StepPopularity вместо StepSize. Миграция prisma/migrations/20261202074151_onboarding_area_popularity (общая с TASK-16) сгенерирована, но нигде не применена. Тесты 53/53, tsc и lint чистые в обоих репо. Ничего не закоммичено.
<!-- SECTION:FINAL_SUMMARY:END -->
