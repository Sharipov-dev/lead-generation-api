---
id: TASK-32
title: Клиент микросервиса оценки в основном API
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-3
dependencies: []
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Основной API подписывает служебный JWT и вызывает /score для топ-K кандидатов, если задан SCORING_SERVICE_URL; иначе пайплайн обходится без ИИ.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Без SCORING_SERVICE_URL поиск работает
- [x] #2 Оценки ИИ попадают в score
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
src/modules/scoring: ScoringClient (свежий токен на каждый вызов, 1 повтор на 5xx, сбой → null). В поиске — LeadScorer/RemoteLeadScorer: топ requested × 2, только нечёткие сигналы (projects, mentions, multisite, growing, claimed, new), must=no → no_fit, итог = 0.4 × код + 0.6 × ИИ. Живая проверка с fake-моделью: aiScored 20, поиск без SCORING_SERVICE_URL работает.
<!-- SECTION:FINAL_SUMMARY:END -->
