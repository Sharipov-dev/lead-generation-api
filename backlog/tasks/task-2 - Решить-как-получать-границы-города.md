---
id: TASK-2
title: Решить, как получать границы города
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T07:26:00Z'
labels:
  - decision
milestone: m-0
dependencies: []
references:
  - docs/ROADMAP.md
priority: high
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Сетка поиска строится от прямоугольника области, а в онбординге пользователь выбирает город. Нужно понять, откуда брать границы: своя таблица канадских городов или Geocoding API (платный, но с кэшем).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Сравнены оба варианта: цена, точность границ, поддержка пригородов (Миссиссога, Брамптон)
- [x] #2 Решение записано в docs/ROADMAP.md
- [x] #3 Для городов эксперимента (Торонто, Миссиссога, Оттава) есть прямоугольники границ
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Границы из OSM Nominatim (административные bbox): Торонто 42×31 км, Миссиссога 22×29, Брамптон 21×27, Оттава 87×64 — внесены в scripts/places-grid.mjs. Предложение (своя таблица из OSM, не Geocoding API) записано в ROADMAP — ждёт решения владельца.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Решено: своя таблица канадских городов из OpenStreetMap (бесплатно, административные полигоны, ODbL с атрибуцией), не Geocoding API (платный, координаты нельзя хранить дольше 30 дней). Полигоны позволят не обходить ячейки вне города. Прямоугольники городов эксперимента — в scripts/places-grid.mjs.
<!-- SECTION:FINAL_SUMMARY:END -->
