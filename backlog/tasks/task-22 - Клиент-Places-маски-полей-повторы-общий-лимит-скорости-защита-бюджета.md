---
id: TASK-22
title: 'Клиент Places: маски полей, повторы, общий лимит скорости, защита бюджета'
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
priority: high
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Text Search IDs-only и Enterprise, Place Details. Повторы 429/5xx с backoff, общий лимит запросов в минуту через Redis, дневной потолок запросов, платные вызовы выключены флагом PLACES_PAID_ENABLED и ограничены суммой на запуск.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 IDs-only обход не требует флага
- [x] #2 Платный вызов без PLACES_PAID_ENABLED=true бросает ошибку и не уходит в Google
- [x] #3 Лимит на запуск в USD соблюдается
- [x] #4 Юнит-тесты на маски, повторы и бюджет
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
src/modules/places/api: PlacesClient (searchIds — бесплатно, searchEnterprise, details), повторы 429/5xx до 8 раз, общий лимит скорости в Redis (500/мин, 2500/день по тихоокеанскому времени), PlacesBudget: без PLACES_PAID_ENABLED=true платный вызов бросает PaidCallsDisabledError до запроса; PLACES_MAX_USD_PER_RUN. 5 тестов.
<!-- SECTION:FINAL_SUMMARY:END -->
