---
id: TASK-21
title: Redis и очередь запусков поиска (BullMQ)
status: Done
assignee: []
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T10:06:00Z'
labels:
  - backend
milestone: m-1
dependencies: []
priority: high
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Redis в docker-compose, @nestjs/bullmq, очередь search-runs: HTTP только ставит задачу, воркер выполняет, прогресс пишется в search_runs.progress.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Redis поднимается npm run db:up
- [x] #2 POST создаёт run и ставит задачу; воркер выполняет pipeline
- [x] #3 Ошибка задачи переводит run в failed с текстом
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Redis 7.4 в docker-compose (порт 6380, AOF, noeviction). @nestjs/bullmq: очередь search-runs, SearchRunProcessor (concurrency 2) вызывает SearchPipelineService. POST /search-runs создаёт run и ставит задачу с jobId = run.id. Ошибки: RunInputError → run failed с понятным текстом; прочие → failed с текстом ошибки и повтор в BullMQ не нужен (конвейер сам ставит статус).
<!-- SECTION:FINAL_SUMMARY:END -->
