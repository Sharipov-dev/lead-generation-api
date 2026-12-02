---
id: TASK-31
title: Каркас микросервиса ИИ-оценки со служебным токеном
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - scoring
milestone: m-3
dependencies: []
priority: high
ordinal: 31000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Отдельное NestJS-приложение services/scoring: проверяет служебный JWT от основного API (HS256, iss/aud/exp), POST /score оценивает пачку мест под профиль. Модель за интерфейсом; Gemini подключается после TASK-13. Dockerfile.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Без валидного токена 401
- [x] #2 POST /score валидирует вход Zod и возвращает оценки
- [x] #3 Реальная модель за флагом, тесты на моке
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
services/scoring — отдельное Nest-приложение (порт 3100): GET /health, POST /score. Служебный JWT HS256 (iss lead-api, aud lead-scoring, срок ≤ 300 с), без токена 401. Модель fake по умолчанию, gemini за SCORING_MODEL=gemini. Ответ проверяется на выдуманные факты. 51 юнит + 14 e2e. Dockerfile ещё не собирался (Docker Hub не отвечал).
<!-- SECTION:FINAL_SUMMARY:END -->
