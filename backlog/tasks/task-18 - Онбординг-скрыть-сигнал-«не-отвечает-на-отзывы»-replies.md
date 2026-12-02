---
id: TASK-18
title: 'Онбординг: скрыть сигнал «не отвечает на отзывы» (replies)'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T08:47:00Z'
updated_date: '2026-12-02T08:47:00Z'
labels:
  - onboarding
milestone: m-0
dependencies:
  - TASK-10
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-10 показал, что получить ответы владельца на отзывы нельзя: ни Places API, ни Gemini Maps Grounding их не отдают. Сигнал нужно убрать из онбординга, не ломая сохранённые профили.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Вариант replies не показывается на шаге сигналов и в описании профиля
- [x] #2 replies убран из пресетов услуг seo и rep
- [x] #3 Сохранённые профили с replies по-прежнему читаются (фронт и бэкенд)
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
replies убран из SIGNAL_OPTIONS (шаг сигналов и describeProfile строятся по нему) и из пресетов seo/rep во фронте. Id replies оставлен в SIGNAL_IDS фронта и бэкенда с комментарием, чтобы сохранённые профили читались. tsc и lint чистые.
<!-- SECTION:FINAL_SUMMARY:END -->
