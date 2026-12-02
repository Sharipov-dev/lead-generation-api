---
id: TASK-30
title: Анализ сайтов в пайплайне поиска
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-2
dependencies: []
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
После фильтров Places анализируем сайты топ-K кандидатов параллельно; сигналы site, booking, ads и канал email учитываются в фильтрах и score.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Сайты анализируются только для топ-K
- [x] #2 Канал email требует найденную почту
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Конвейер анализирует сайты только у топ requested × 3 бизнесов (SiteAnalysisService.analyzeMany, кэш 30 дней), затем отбор повторяется с данными сайта: email-канал требует найденную почту, must-сигналы site/booking/ads проверяются. Анализ хранится по домену, в отборе — по place id.
<!-- SECTION:FINAL_SUMMARY:END -->
