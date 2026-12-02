---
id: TASK-23
title: Обход quadtree по глобальной сетке тайлов с обновлением листьев
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
priority: high
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Перенос логики scripts/places-grid.mjs: тайлы quadkey, правило 5 км, пустые большие не делим, ID со всех уровней, листья старше 30 дней обходим заново, аренда ячейки на время обхода. Область = круг radiusKm вокруг центра города.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Повторный запуск по свежей области не делает запросов в Google
- [x] #2 Два запуска не обходят одну ячейку одновременно
- [x] #3 Тесты на разбиение, пересечение с кругом и правила деления
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
CoverageService: глобальная сетка Web Mercator (quadkey, старт zoom 9), деление при 60+ результатах или клетке >5 км с местами, мин. клетка 200 м (dense), обновление листьев через 30 дней, аренда клетки на 2 мин в Postgres (INSERT … ON CONFLICT … WHERE lease expired). Живая проверка: Торонто 12 км, дантисты — 164 клетки, 149 бесплатных запросов, 2202 места за ~10 с; повторный запуск — 0 запросов. 8 тестов.
<!-- SECTION:FINAL_SUMMARY:END -->
