---
id: TASK-3
title: Обход quadtree в скрипте places-search
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T06:31:00Z'
labels:
  - dev
milestone: m-0
dependencies: []
references:
  - docs/ROADMAP.md
  - scripts/places-search.mjs
priority: high
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Text Search отдаёт не больше 60 мест на запрос, поэтому в плотных районах простой поиск теряет бизнесы. По дизайну этапа 2 область режется на 4 части, пока каждая ячейка не вернёт меньше 60. Прежде чем строить таблицы `search_cells`/`cell_places`, нужно проверить эту схему в скрипте на реальных данных. Обход идёт только по ID, поэтому он бесплатный.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Скрипт принимает запрос (тип или текст) и прямоугольник области
- [x] #2 Ячейка, вернувшая 60 мест, делится на 4; меньше 60 — считается листом; при минимальном размере (около 200 м) помечается dense
- [x] #3 Запросы идут только с маской `places.id,nextPageToken` (бесплатный SKU)
- [x] #4 Итог: уникальных мест, запросов, листьев, ячеек с 60, dense-ячеек, глубина дерева, оценка стоимости Enterprise-данных двумя способами (Text Search и Place Details)
- [x] #5 Найденные ID и дерево ячеек сохраняются в JSON-файл для следующих задач
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Отдельный скрипт scripts/places-grid.mjs (npm run places:grid), чтобы не усложнять places-search.mjs.
2. Очередь ячеек с параллелизмом: ячейка → до 3 страниц IDs only; 60 → делим на 4 (quadkey 0..3); меньше 60 → лист; на минимальном размере → dense.
3. Ограничитель --max-requests (дневная квота Text Search 1000).
4. Итог в консоль и JSON (ячейки, ID, статистика, оценка стоимости Enterprise двумя способами) в tmp/places-grid/.
5. Проверка на маленьком прямоугольнике в центре Торонто.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Проверено: центр Торонто 3×3 км, dentist — 172 места, 18 запросов, 2 деления, глубина 2; dense проверен через --min-size 5000. Находка: лист (<60) не гарантирует полноту — 4 стоматологии вернул родитель, но ни один из его листьев (стабильно, при любой формулировке запроса). Скрипт считает это в onlyInSplitCells и объединяет ID со всех уровней.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Добавлен scripts/places-grid.mjs (npm run places:grid): адаптивный quadtree обход Text Search только по ID, ограничитель запросов, повторы при 429/5xx, итог в консоль и JSON (tmp/places-grid/, в .gitignore). Отдельный скрипт вместо расширения places-search.mjs. Риск: листья неполные — масштаб измерит эксперимент (TASK-4).
<!-- SECTION:FINAL_SUMMARY:END -->
