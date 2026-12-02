---
id: TASK-11
title: Проверить, хватит ли простого скачивания HTML для анализа сайтов
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T07:20:00Z'
labels:
  - research
milestone: m-0
dependencies:
  - TASK-4
references:
  - docs/ROADMAP.md
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Анализ сайтов (этап 3) ищет почты, виджеты записи, пиксели. Если многие сайты собраны на JS (Wix и подобные), простое скачивание HTML ничего не покажет и нужен браузер, а это совсем другая цена и инфраструктура.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Проверено около 50 сайтов из эксперимента
- [x] #2 Записана доля сайтов, где без браузера нужные данные не видны
- [x] #3 Записан средний размер очищенного текста страницы (нужен для расчёта токенов ИИ)
- [x] #4 Вывод (HTML или браузер) внесён в docs/ROADMAP.md
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Проверено 50 сайтов из одобренной выборки (20 Enterprise-запросов). Данные: tmp/places-sample/sites.json, отчёт: docs/research/places-sample.md.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Простого скачивания HTML хватает: 43 из 46 открывшихся сайтов (93%) отдают текст без JS, в том числе 9 из 10 на Wix. 4 из 50 не открылись (таймаут, TLS, отказ, 429). Очищенный текст главной — медиана ~930 токенов, p90 ~3100. Браузер — только запасной вариант, когда текста меньше порога. Вывод внесён в ROADMAP.
<!-- SECTION:FINAL_SUMMARY:END -->
