---
id: TASK-27
title: 'Выдача: rank, запись показанного и списание лимита в одной транзакции'
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
priority: high
ordinal: 27000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
rank = score − штраф × times_shown. Показ бизнеса = одна единица лимита; owner_places для всех карточек бизнеса; times_shown++. Если мест не хватило — run exhausted, списываем только выданное.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Одна транзакция на выдачу
- [x] #2 Лимит не уходит в минус при параллельных запусках
- [x] #3 API: запуск, статус, результаты, лимит
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
DeliveryQueries.deliver: одна транзакция, строка place_quotas под FOR UPDATE, owner_places на все карточки бизнеса, times_shown++, used++. Живая проверка: 4 параллельные выдачи по 10 при остатке 6 → ровно 6, лимит 10/10. API: POST /search-runs (202; 400 онбординг, 402 лимит, 409 уже идёт), GET /search-runs, GET /search-runs/quota, GET /search-runs/:id, GET /search-runs/:id/places. Документация в search-runs.docs.ts (добавлен accepted → 202 в defineApiDocs).
<!-- SECTION:FINAL_SUMMARY:END -->
