---
id: TASK-24
title: Ниши → query keys и города → центры
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Каталог из docs/research/industry-place-types.json в коде; центры 49 городов онбординга из OpenStreetMap.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Каждая активная ниша даёт 1+ query key
- [x] #2 Каждый город из онбординга имеет центр
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
scripts/catalog-gen.mjs (npm run catalog:gen) генерирует industries.generated.ts из docs/research/industry-place-types.json и cities.generated.ts (49 городов, центры из Nominatim). search-catalog.ts: resolveNiches (merged → цель, drop → unsupported), resolveAreas (круг radiusKm вокруг центра). 6 тестов.
<!-- SECTION:FINAL_SUMMARY:END -->
