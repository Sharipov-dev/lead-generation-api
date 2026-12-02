---
id: TASK-25
title: Покупка данных только для новых мест, лениво
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
priority: high
ordinal: 25000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Для мест с data_tier=ids: если в ячейке 2+ новых, перезапрашиваем ячейку с полной маской, если 1 — Place Details. Покупаем порциями, пока кандидатов не хватит на заказ × запас.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Уже купленные места не покупаются повторно
- [x] #2 Стоимость запуска считается в search_runs.cost_usd
- [x] #3 Тесты на выбор Text Search vs Details
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
EnrichmentService: покупаются только места с data_tier=ids; на клетку выбирается дешевле — перезапрос клетки с маской Enterprise (страницы × $0.035) или Details (× $0.02); шаги по убыванию мест на доллар; конвейер покупает пачками по 5 шагов, пока кандидатов < requested × 3. Стоимость — search_runs.cost_usd. Живые прогоны — только с PLACES_PAID_ENABLED=false (остановка paid_disabled, $0). 5 тестов.
<!-- SECTION:FINAL_SUMMARY:END -->
