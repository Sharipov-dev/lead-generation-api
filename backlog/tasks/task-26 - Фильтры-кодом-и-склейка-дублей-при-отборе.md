---
id: TASK-26
title: Фильтры кодом и склейка дублей при отборе
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies:
  - TASK-15
priority: high
ordinal: 26000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Skip list, avoid, закрытые, вне области, нет канала связи, сети, обязательные сигналы rating/reviews/site, популярность. Склейка карточек одного бизнеса (TASK-15).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Причина отсева пишется в run_candidates.reject_reason
- [x] #2 Бизнес, который пользователь уже видел, не показывается снова ни одной карточкой
- [x] #3 Тесты на каждый фильтр
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
selection.ts: no_data, outside_area, closed, already_seen, already_seen_business, skip_list, avoided_industry, chain (домен на 3+ адресах или бренд из списка), no_channel, popularity (по срезам пула), signal_* (must), ai_no_fit. Неизвестное значение не отсеивает. grouping.ts: карточки одного бизнеса склеиваются; бизнес, виденный хоть одной карточкой, не показывается. 25 тестов.
<!-- SECTION:FINAL_SUMMARY:END -->
